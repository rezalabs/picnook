'use client';

import { AlertCircle, Download, Plus, RotateCcw, X } from 'lucide-react';
import type { JobState } from '../../hooks/useJobs';
import { useWorkspace } from '../../hooks/useWorkspace';
import { downloadBlob } from '../../utils/download';
import { labelFor } from '../../utils/fileType';
import { formatBytes, formatChange } from '../../utils/formatters';
import type { Output } from '../../utils/operations';
import { useConfirm } from '../UI/ConfirmDialog';
import { FilePicker } from './Intake';
import PasteCode from './PasteCode';

/** Every open image, with the result of the current tool beside it. */
export default function Tray({ stateOf, detail }: {
    stateOf?: (id: string) => JobState<Output> | undefined;
    /** Replaces the size comparison where size is not the point. */
    detail?: (output: Output) => string;
}) {
    const { items, selected, opening, select, remove, clear, restore } = useWorkspace();
    const { confirm } = useConfirm();

    const clearAll = async () => {
        if (items.length === 1 || await confirm({
            title: `Close ${items.length} images?`,
            message: 'Results you have not saved are lost. The files on your device are not touched.',
            confirmLabel: 'Close all',
            destructive: true,
        })) clear();
    };

    return (
        <section aria-label="Open images" className="mt-3">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <h2 className="mr-auto text-sm font-bold" aria-live="polite">
                    {items.length === 1 ? '1 image' : `${items.length} images`}{opening > 0 && `, opening ${opening} more`}
                </h2>
                <FilePicker className="btn-quiet btn-sm cursor-pointer focus-within:outline focus-within:outline-[3px] focus-within:outline-[rgb(var(--focus))]">
                    <Plus size={16} aria-hidden="true" /> Add images
                </FilePicker>
                <PasteCode className="btn-quiet btn-sm">Paste code</PasteCode>
                <button type="button" className="btn-quiet btn-sm" onClick={clearAll}>Close all</button>
            </div>
            <ul className="mt-1 max-h-[24rem] overflow-y-auto border-t border-rule">
                {items.map((item) => {
                    const state = stateOf?.(item.id);
                    const output = state?.status === 'done' ? state.result : undefined;
                    const change = output && formatChange(item.file.size, output.blob.size);
                    const active = item.id === selected?.id;
                    return (
                        <li key={item.id} className={`flex items-center gap-1 border-b border-rule pr-1 ${active && items.length > 1 ? 'bg-accent-subtle' : ''}`}>
                            <button
                                type="button"
                                onClick={() => select(item.id)}
                                aria-pressed={active}
                                className="flex min-w-0 flex-1 items-center gap-3 px-2 py-2 text-left focus-visible:outline-offset-[-3px]"
                            >
                                <img src={item.thumb} alt="" loading="lazy" className="checker h-11 w-11 shrink-0 object-contain" />
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate text-sm font-semibold">{item.file.name}</span>
                                    <span className="block truncate text-xs text-ink-soft">
                                        {item.width} × {item.height} {labelFor(item.type)}, {formatBytes(item.file.size)}
                                    </span>
                                </span>
                                <span className="shrink-0 text-right text-sm">
                                    {state?.status === 'failed' && (
                                        <span className="flex items-center gap-1 font-semibold text-bad"><AlertCircle size={15} aria-hidden="true" /> Failed</span>
                                    )}
                                    {(state?.status === 'waiting' || state?.status === 'running') && (
                                        <span className="text-ink-soft">{state.status === 'running' ? 'Working…' : 'Waiting'}</span>
                                    )}
                                    {output && (detail ? <span className="text-ink-soft">{detail(output)}</span> : (
                                        <>
                                            <span className="block font-semibold">{formatBytes(output.blob.size)}</span>
                                            <span className={`block text-xs ${change!.grew ? 'text-warn' : 'text-ok'}`}>{change!.label}</span>
                                        </>
                                    ))}
                                </span>
                            </button>
                            {item.original && (
                                <button type="button" className="icon-btn" onClick={() => restore(item.id)} title="Go back to the original" aria-label={`Go back to the original of ${item.file.name}`}>
                                    <RotateCcw size={17} />
                                </button>
                            )}
                            {items.length > 1 && stateOf && (
                                <button type="button" className="icon-btn" disabled={!output} onClick={() => output && downloadBlob(output.blob, output.name)} title="Save this one" aria-label={`Save ${item.file.name}`}>
                                    <Download size={17} />
                                </button>
                            )}
                            <button type="button" className="icon-btn" onClick={() => remove(item.id)} title="Close this image" aria-label={`Close ${item.file.name}`}>
                                <X size={18} />
                            </button>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
