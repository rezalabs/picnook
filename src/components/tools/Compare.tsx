'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Download, Plus, X } from 'lucide-react';
import type { WorkItem } from '../../types/image';
import { useSaveShortcut } from '../../hooks/useSaveShortcut';
import { useSetting, useSettingsReset } from '../../hooks/useSetting';
import { useWorkspace } from '../../hooks/useWorkspace';
import { downloadBlob } from '../../utils/download';
import { labelFor } from '../../utils/fileType';
import { formatBytes } from '../../utils/formatters';
import { inspectSvg } from '../../utils/svg';
import { countShapes } from '../../utils/svgSource';
import { Corners } from '../Logo';
import { useConfirm } from '../UI/ConfirmDialog';
import { tools } from '../UI/navigation';
import { EmptyPage, FilePicker } from '../workspace/Intake';
import PasteCode from '../workspace/PasteCode';
import { Choices } from '../workspace/fields';

type Backdrop = 'checker' | 'white' | 'black';
const BACKDROP: Record<Backdrop, string> = { checker: 'checker', white: 'bg-white', black: 'bg-black' };
/** Enough to compare, few enough that large photos do not all have to be drawn at once. */
const PAGE = 8;
const FIRST_SEED = 0;

/** A repeatable shuffle: the same seed puts the same images in the same order. */
function rank(seed: number, id: string) {
    let hash = seed;
    for (const char of id) hash = Math.imul(hash ^ char.charCodeAt(0), 2654435761) >>> 0;
    return (hash ^ (hash >>> 15)) >>> 0;
}

function Facts({ item }: { item: WorkItem }) {
    const [svg, setSvg] = useState<{ shapes: number; warnings: string[] } | null>(null);
    useEffect(() => {
        if (item.type !== 'image/svg+xml') return;
        let current = true;
        void item.file.text().then((source) => {
            const found = inspectSvg(source);
            const warnings = [
                found.scripts && 'Contains scripts. They do not run here.',
                found.remoteLinks && 'Links to another server. Nothing is loaded from it here.',
                /<animate|<set\s|@keyframes/i.test(source) && 'Animated.',
            ].filter((warning): warning is string => Boolean(warning));
            if (current) setSvg({ shapes: countShapes(source), warnings });
        });
        return () => { current = false; };
    }, [item]);

    return (
        <>
            <p className="hint">
                {labelFor(item.type)}, {item.width} × {item.height}, {formatBytes(item.file.size)}
                {svg && `, ${svg.shapes === 1 ? '1 shape' : `${svg.shapes} shapes`}`}
            </p>
            {item.animated && <p className="hint">Animated.</p>}
            {svg?.warnings.map((warning) => <p key={warning} className="text-sm font-semibold text-warn">{warning}</p>)}
            {item.type === 'image/svg+xml' && item.repairs.map((repair) => <p key={repair} className="hint">{repair}</p>)}
        </>
    );
}

export default function Compare() {
    const { items, opening, select, remove, clear } = useWorkspace();
    const { confirm } = useConfirm();
    const router = useRouter();
    const [backdrop, setBackdrop] = useSetting<Backdrop>('compare.backdrop', 'checker');
    const [hidden, setHidden] = useSetting('visit.compare.hidden', false);
    const [seed, setSeed] = useSetting('visit.compare.seed', FIRST_SEED);
    const [pickedId, setPicked] = useSetting('visit.compare.pick', '');
    const [limit, setLimit] = useState(PAGE);
    const { dirty, reset } = useSettingsReset('compare');

    const ordered = seed ? [...items].sort((a, b) => rank(seed, a.id) - rank(seed, b.id)) : items;
    /** Letters appear once names have been hidden, and stay, so a choice can still be traced. */
    const letter = (index: number) => (index < 26 ? String.fromCharCode(65 + index) : String(index + 1));
    const nameOf = (item: WorkItem) => {
        const index = ordered.indexOf(item);
        if (hidden) return `Version ${letter(index)}`;
        return seed ? `${letter(index)}: ${item.file.name}` : item.file.name;
    };
    const picked = items.find((item) => item.id === pickedId);

    const save = useCallback(() => { if (picked) downloadBlob(picked.file, picked.file.name); }, [picked]);
    useSaveShortcut(save);

    const hide = (next: boolean) => {
        if (next) {
            setSeed(1 + Math.floor(Math.random() * 1e9));
            setPicked('');
        }
        setHidden(next);
    };
    const openIn = (to: string) => {
        if (!picked) return;
        select(picked.id);
        router.push(to);
    };
    const keepOnly = async () => {
        if (!picked) return;
        const others = items.filter((item) => item.id !== picked.id);
        if (await confirm({
            title: others.length === 1 ? 'Close the other image?' : `Close the other ${others.length} images?`,
            message: 'The files on your device are not touched. Pasted code that you have not saved is lost.',
            confirmLabel: 'Close',
            destructive: true,
        })) others.forEach((item) => remove(item.id));
    };
    const closeAll = async () => {
        if (items.length === 1 || await confirm({
            title: `Close ${items.length} images?`,
            message: 'The files on your device are not touched. Pasted code that you have not saved is lost.',
            confirmLabel: 'Close all',
            destructive: true,
        })) clear();
    };

    const columns = items.length === 1 ? 'max-w-md grid-cols-1'
        : items.length === 2 ? 'grid-cols-2'
            : items.length === 3 ? 'grid-cols-2 md:grid-cols-3'
                : 'grid-cols-2 md:grid-cols-3 xl:grid-cols-4';

    return (
        <div className="py-5 sm:py-7">
            <h1 className={items.length ? 'mb-4 text-2xl font-extrabold' : 'mb-5 text-3xl font-extrabold'}>Compare</h1>
            {items.length === 0 ? (
                <EmptyPage title="Open or paste versions to compare">SVG drawings from different chatbots, two logo drafts, or two exports of a photo.</EmptyPage>
            ) : (
                <>
                    <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
                        <div className="w-60">
                            <Choices<Backdrop>
                                label="Behind them"
                                value={backdrop}
                                onChange={setBackdrop}
                                options={[{ value: 'checker', label: 'Checks' }, { value: 'white', label: 'White' }, { value: 'black', label: 'Black' }]}
                            />
                        </div>
                        <label className="flex min-h-[2.5rem] items-center gap-2.5 text-sm font-semibold">
                            <input type="checkbox" checked={hidden} onChange={(event) => hide(event.target.checked)} />
                            Hide names and shuffle
                        </label>
                        <div className="ml-auto flex flex-wrap items-center gap-1">
                            <FilePicker className="btn-quiet btn-sm cursor-pointer focus-within:outline focus-within:outline-[3px] focus-within:outline-[rgb(var(--focus))]">
                                <Plus size={16} aria-hidden="true" /> Add images
                            </FilePicker>
                            <PasteCode className="btn-quiet btn-sm">Paste code</PasteCode>
                            <button type="button" className="btn-quiet btn-sm" onClick={closeAll}>Close all</button>
                            {dirty && <button type="button" className="btn-quiet btn-sm" onClick={reset}>Reset settings</button>}
                        </div>
                    </div>
                    <p className="hint mt-3" aria-live="polite">
                        {opening > 0 ? `Opening ${opening} more…` : items.length === 1 ? 'Add at least one more to compare with.' : `${items.length} versions`}
                    </p>

                    <ul className={`mt-3 grid gap-3 sm:gap-5 ${columns}`}>
                        {ordered.slice(0, limit).map((item) => {
                            const chosen = item.id === picked?.id;
                            const name = nameOf(item);
                            return (
                                <li key={item.id} className="flex min-w-0 flex-col">
                                    <div className={`relative aspect-square rounded-[4px] border border-rule ${chosen ? 'corners' : ''}`}>
                                        <div className={`absolute inset-0 overflow-hidden rounded-[4px] ${BACKDROP[backdrop]}`}>
                                            <img
                                                src={item.url}
                                                alt={name}
                                                className={item.type === 'image/svg+xml'
                                                    ? 'absolute inset-0 h-full w-full object-contain p-3'
                                                    : 'absolute inset-0 m-auto max-h-full max-w-full p-3'}
                                            />
                                        </div>
                                        {chosen && <Corners />}
                                    </div>
                                    <p className="mt-2 truncate text-sm font-bold" title={name}>{name}</p>
                                    {!hidden && <Facts item={item} />}
                                    <div className="mt-auto flex items-center gap-1 pt-2">
                                        <button type="button" className={`${chosen ? 'btn-primary' : 'btn'} flex-1`} aria-pressed={chosen} onClick={() => setPicked(chosen ? '' : item.id)}>
                                            {chosen ? 'Picked' : 'Pick'}
                                        </button>
                                        <button type="button" className="icon-btn" onClick={() => remove(item.id)} title="Close this one" aria-label={`Close ${name}`}><X size={17} /></button>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                    {ordered.length > limit && (
                        <button type="button" className="btn mt-4" onClick={() => setLimit(limit + PAGE)}>Show {Math.min(PAGE, ordered.length - limit)} more</button>
                    )}

                    {picked && (
                        <section aria-label="Your pick" className="panel sticky bottom-3 z-30 mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 p-4 shadow-[0_10px_30px_rgb(var(--shade)/0.25)]">
                            <p className="min-w-0 max-w-full truncate text-base font-bold">{nameOf(picked)}</p>
                            {hidden && <button type="button" className="text-link min-h-[2rem] text-sm" onClick={() => hide(false)}>Show names</button>}
                            <div className="flex flex-wrap items-center gap-x-4">
                                <span className="text-sm">Open in</span>
                                {tools.filter(({ to }) => to !== '/compare').map(({ to, label }) => (
                                    <button key={to} type="button" className="text-link min-h-[2rem] text-sm" onClick={() => openIn(to)}>{label}</button>
                                ))}
                            </div>
                            <div className="flex flex-wrap gap-2 sm:ml-auto">
                                {items.length > 1 && <button type="button" className="btn" onClick={keepOnly}>Keep only this</button>}
                                <button type="button" className="btn-primary" onClick={save}><Download size={18} aria-hidden="true" /> Save</button>
                            </div>
                        </section>
                    )}
                </>
            )}
            <section aria-label="About compare" className="mt-12 border-t border-rule pt-6">
                <dl className="grid gap-x-10 gap-y-5 md:grid-cols-3">
                    {[
                        { term: 'Judge without knowing', detail: 'Hide the names and the order is shuffled, and sizes and counts are put away, until you show them again.' },
                        { term: 'Straight from a chat', detail: 'Paste a reply with SVG code in it. Common copy mistakes are repaired, and you are told what changed.' },
                        { term: 'Shown as pictures only', detail: 'Scripts inside a drawing do not run, and nothing it links to is loaded.' },
                    ].map(({ term, detail }) => (
                        <div key={term}>
                            <dt className="text-sm font-bold">{term}</dt>
                            <dd className="hint mt-1">{detail}</dd>
                        </div>
                    ))}
                </dl>
            </section>
        </div>
    );
}
