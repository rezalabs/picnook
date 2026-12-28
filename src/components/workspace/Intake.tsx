'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useWorkspace } from '../../hooks/useWorkspace';
import { useToast } from '../UI/Toast';
import { tools } from '../UI/navigation';
import { Corners } from '../Logo';
import { svgFiles } from '../../utils/svgSource';
import { collectFiles } from './collectFiles';
import PasteCode from './PasteCode';

/** Accepts drops and pastes anywhere in the window, on every page. */
export function WindowIntake() {
    const { add } = useWorkspace();
    const { toast } = useToast();
    const [dragging, setDragging] = useState(false);
    const depth = useRef(0);
    const router = useRouter();
    const pathname = usePathname();

    useEffect(() => {
        const accept = (files: File[]) => {
            if (files.length === 0) return;
            add(files);
            const path = pathname.replace(/\/$/, '') || '/';
            if (path !== '/' && !tools.some((tool) => tool.to === path)) router.push('/');
        };
        const holdsFiles = (event: DragEvent) => event.dataTransfer?.types.includes('Files') ?? false;
        const onEnter = (event: DragEvent) => {
            if (!holdsFiles(event)) return;
            event.preventDefault();
            depth.current += 1;
            setDragging(true);
        };
        const onOver = (event: DragEvent) => { if (holdsFiles(event)) event.preventDefault(); };
        const onLeave = (event: DragEvent) => {
            if (!holdsFiles(event)) return;
            depth.current = Math.max(0, depth.current - 1);
            if (depth.current === 0) setDragging(false);
        };
        const onDrop = async (event: DragEvent) => {
            if (!holdsFiles(event) || !event.dataTransfer) return;
            event.preventDefault();
            depth.current = 0;
            setDragging(false);
            const files = await collectFiles(event.dataTransfer).catch(() => null);
            if (!files) toast('That folder could not be read. Try choosing the files instead.');
            else if (files.length === 0) toast('There are no images in that folder.');
            else accept(files);
        };
        const onPaste = (event: ClipboardEvent) => {
            const files = [...(event.clipboardData?.files ?? [])].filter((file) => file.type.startsWith('image/'));
            if (files.length === 0) {
                // Text pasted into a field belongs to the field.
                if (event.target instanceof Element && event.target.closest('input, textarea, [contenteditable="true"]')) return;
                const drawings = svgFiles(event.clipboardData?.getData('text/plain') ?? '');
                if (drawings.length === 0) return;
                event.preventDefault();
                accept(drawings);
                return;
            }
            event.preventDefault();
            // Screenshots all arrive as "image.png"; a time tells them apart.
            const stamp = new Date().toTimeString().slice(0, 8).replace(/:/g, '');
            accept(files.map((file) => (/^image\.\w+$/.test(file.name)
                ? new File([file], file.name.replace('image', `pasted-${stamp}`), { type: file.type }) : file)));
        };
        window.addEventListener('dragenter', onEnter);
        window.addEventListener('dragover', onOver);
        window.addEventListener('dragleave', onLeave);
        window.addEventListener('drop', onDrop);
        window.addEventListener('paste', onPaste);
        return () => {
            window.removeEventListener('dragenter', onEnter);
            window.removeEventListener('dragover', onOver);
            window.removeEventListener('dragleave', onLeave);
            window.removeEventListener('drop', onDrop);
            window.removeEventListener('paste', onPaste);
        };
    }, [add, pathname, router, toast]);

    if (!dragging) return null;
    return (
        <div className="pointer-events-none fixed inset-0 z-[120] bg-page p-8 text-page-ink">
            <div className="corners relative grid h-full place-items-center [--corner-size:72px]">
                <p className="text-3xl font-extrabold">Drop to open</p>
                <Corners />
            </div>
        </div>
    );
}

/** A file picker drawn as whatever is passed in. */
export function FilePicker({ children, className }: { children: ReactNode; className: string }) {
    const { add } = useWorkspace();
    return (
        <label className={className}>
            <input
                type="file"
                multiple
                className="sr-only"
                accept="image/*,.svg,.avif,.heic"
                onChange={(event) => {
                    add([...(event.target.files ?? [])]);
                    // Without this, choosing the same file again does nothing.
                    event.target.value = '';
                }}
            />
            {children}
        </label>
    );
}

/** The empty album page: four corners waiting for a picture. */
export function EmptyPage({ title, children }: { title: string; children?: ReactNode }) {
    const { opening } = useWorkspace();
    return (
        <div>
            <FilePicker className="album corners block px-6 py-14 [--corner-size:44px] sm:px-14 sm:py-24 sm:[--corner-size:64px]">
                <span className="block max-w-2xl text-2xl font-extrabold sm:text-3xl">{opening ? 'Opening…' : title}</span>
                <span className="mt-3 block max-w-xl text-base">{children}</span>
                <span className="mt-7 inline-flex min-h-[3rem] items-center rounded-control bg-corner px-6 text-base font-bold text-[#300e1a]">Choose images</span>
                <span className="mt-4 block text-sm">Or drop files or a folder anywhere, or paste a screenshot or SVG code.</span>
                <Corners />
            </FilePicker>
            <div className="mt-4"><PasteCode className="text-link min-h-[2rem] text-sm">Paste SVG code</PasteCode></div>
        </div>
    );
}
