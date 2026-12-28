'use client';

import { createContext, startTransition, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { EncoderSupport, WorkItem } from '../types/image';
import { useToast } from '../components/UI/Toast';
import { detectType, isAnimated, labelFor } from '../utils/fileType';
import { encoderSupport } from '../utils/imageWorker';
import { svgSize } from '../utils/svg';
import { repairSvg, wasPasted } from '../utils/svgSource';

interface Workspace {
    items: WorkItem[];
    selected: WorkItem | null;
    /** How many files are still being opened. */
    opening: number;
    support: EncoderSupport | null;
    select: (id: string) => void;
    add: (files: File[]) => void;
    remove: (id: string) => void;
    clear: () => void;
    /** Puts results in place of their sources, so another tool can carry on from them. */
    replaceAll: (files: Map<string, File>) => Promise<void>;
    restore: (id: string) => void;
}

const WorkspaceContext = createContext<Workspace | null>(null);

export function useWorkspace(): Workspace {
    const value = useContext(WorkspaceContext);
    if (!value) throw new Error('useWorkspace must be used within a WorkspaceProvider');
    return value;
}

let counter = 0;

async function measure(url: string) {
    const image = new Image();
    image.src = url;
    await image.decode();
    return { width: image.naturalWidth, height: image.naturalHeight };
}

const THUMB = 112;

/** Reads the size and makes the small copy from one decode, which is freed straight after. */
async function study(file: File, url: string) {
    let bitmap: ImageBitmap | undefined;
    try {
        bitmap = await createImageBitmap(file);
        const { width, height } = bitmap;
        const scale = Math.min(1, THUMB / Math.max(width, height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const small = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
        return { width, height, thumb: small ? URL.createObjectURL(small) : url };
    } catch {
        // Some formats open in an image element only.
        return { ...await measure(url), thumb: url };
    } finally {
        bitmap?.close();
    }
}

function release(item: WorkItem) {
    URL.revokeObjectURL(item.url);
    if (item.thumb !== item.url) URL.revokeObjectURL(item.thumb);
}

/** Tells a file that is already open from a new one. */
const identity = (file: File) => `${file.name}\n${file.size}\n${file.lastModified}`;

async function open(file: File): Promise<WorkItem> {
    if (file.size === 0) throw new Error(`"${file.name}" is empty.`);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const detected = detectType(bytes);
    const type = detected ?? file.type;
    if (!type.startsWith('image/')) throw new Error(`"${file.name}" is not an image.`);
    // Typed from the bytes, so a wrong or missing extension does not stop it from opening.
    let typed = file.type === type ? file : new File([file], file.name, { type, lastModified: file.lastModified });
    let repairs: string[] = [];
    if (type === 'image/svg+xml') {
        try {
            const repaired = repairSvg(await file.text(), { addViewBox: wasPasted(file) });
            repairs = repaired.fixes;
            if (repairs.length > 0) typed = new File([repaired.source], file.name, { type, lastModified: file.lastModified });
        } catch (error) {
            throw new Error(`"${file.name}" could not be opened. ${(error as Error).message}`);
        }
    }
    const url = URL.createObjectURL(typed);
    try {
        let size;
        if (type === 'image/svg+xml') {
            await measure(url);
            size = { ...svgSize(await typed.text()), thumb: url };
        } else {
            size = await study(typed, url);
        }
        if (!size.width || !size.height) throw new Error('no size');
        counter += 1;
        return { id: `item-${counter}`, file: typed, type, url, ...size, animated: isAnimated(bytes, type), key: identity(file), repairs };
    } catch {
        URL.revokeObjectURL(url);
        if (type === 'image/heic') {
            throw new Error(`"${file.name}" is an iPhone HEIC photo. Only Safari can open those. Open this page in Safari, or export the photo as JPEG first.`);
        }
        if (type === 'image/tiff') throw new Error(`"${file.name}" is a TIFF, which this browser cannot open.`);
        throw new Error(`"${file.name}" could not be opened. The ${detected ? `${labelFor(type)} ` : ''}file may be damaged, or this browser may not support it.`);
    }
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
    const { toast } = useToast();
    const [items, setItems] = useState<WorkItem[]>([]);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [opening, setOpening] = useState(0);
    const [support, setSupport] = useState<EncoderSupport | null>(null);
    const session = useRef(0);
    const openItems = useRef(items);
    useEffect(() => { openItems.current = items; }, [items]);

    useEffect(() => {
        // Deferred, so the answer cannot arrive in the middle of hydration.
        void encoderSupport().then((value) => startTransition(() => setSupport(value)));
    }, []);

    const add = useCallback(async (files: File[]) => {
        if (files.length === 0) return;
        const started = session.current;
        startTransition(() => setOpening((count) => count + files.length));
        const problems: string[] = [];
        let first = true;
        const known = new Set(openItems.current.map((item) => item.key));
        let repeats = 0;
        const repaired: WorkItem[] = [];
        for (const file of files) {
            if (known.has(identity(file))) {
                repeats += 1;
                startTransition(() => setOpening((count) => count - 1));
                continue;
            }
            known.add(identity(file));
            try {
                const item = await open(file);
                if (started !== session.current) {
                    release(item); // the bench was cleared meanwhile
                } else {
                    const select = first;
                    if (item.repairs.length > 0) repaired.push(item);
                    first = false;
                    startTransition(() => {
                        setItems((previous) => [...previous, item]);
                        if (select) setSelectedId(item.id);
                    });
                }
            } catch (error) {
                problems.push((error as Error).message);
            }
            startTransition(() => setOpening((count) => count - 1));
        }
        if (repeats > 0) toast(repeats === 1 ? 'That image is already open.' : `${repeats} images were already open.`, 'done');
        if (repaired.length === 1) toast(`Repaired "${repaired[0].file.name}". ${repaired[0].repairs.join(' ')}`, 'done');
        else if (repaired.length > 1) toast(`Repaired ${repaired.length} SVG files. Compare shows what changed in each.`, 'done');
        problems.slice(0, 2).forEach((problem) => toast(problem));
        if (problems.length > 2) toast(`${problems.length - 2} more files could not be opened.`);
    }, [toast]);

    const remove = useCallback((id: string) => {
        setItems((previous) => {
            const gone = previous.find((item) => item.id === id);
            if (gone) release(gone);
            return previous.filter((item) => item.id !== id);
        });
    }, []);

    const clear = useCallback(() => {
        session.current += 1;
        setItems((previous) => {
            previous.forEach(release);
            return [];
        });
    }, []);

    const replaceAll = useCallback(async (files: Map<string, File>) => {
        const opened = new Map<string, WorkItem>();
        for (const [id, file] of files) opened.set(id, await open(file));
        setItems((previous) => previous.map((item) => {
            const next = opened.get(item.id);
            if (!next) return item;
            release(item);
            return { ...next, key: item.key, repairs: item.repairs, original: item.original ?? item.file };
        }));
        setSelectedId((current) => (current && opened.get(current)?.id) || current);
    }, []);

    const restore = useCallback((id: string) => {
        const item = items.find((entry) => entry.id === id);
        if (!item?.original) return;
        open(item.original).then((next) => {
            setItems((previous) => previous.map((entry) => {
                if (entry.id !== id) return entry;
                release(entry);
                return { ...next, key: entry.key, repairs: entry.repairs };
            }));
            setSelectedId(next.id);
        }).catch((error: Error) => toast(error.message));
    }, [items, toast]);

    // A removed selection falls back to the first image, so there is always one on the stage.
    const selected = items.find((item) => item.id === selectedId) ?? items[0] ?? null;
    const value = useMemo(
        () => ({ items, selected, opening, support, select: setSelectedId, add, remove, clear, replaceAll, restore }),
        [items, selected, opening, support, add, remove, clear, replaceAll, restore]);
    return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}
