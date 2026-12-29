'use client';

import { useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Copy, Download, Share2 } from 'lucide-react';
import type { JobState } from '../../hooks/useJobs';
import { useSaveShortcut } from '../../hooks/useSaveShortcut';
import { useWorkspace } from '../../hooks/useWorkspace';
import { canShare, copyImage, downloadBlob } from '../../utils/download';
import { uniqueNames } from '../../utils/fileType';
import { formatBytes, formatChange } from '../../utils/formatters';
import type { Output } from '../../utils/operations';
import { createZip } from '../../utils/zip';
import { useToast } from '../UI/Toast';
import { tools } from '../UI/navigation';
import SaveBar from './SaveBar';

/** What came out, and everything that can be done with it. */
export default function SavePanel({ stateOf, idle, zipName, showSize = true }: {
    stateOf: (id: string) => JobState<Output> | undefined;
    /** Shown in place of the result while the settings would change nothing. */
    idle?: string | null;
    zipName: string;
    showSize?: boolean;
}) {
    const { items, selected, replaceAll } = useWorkspace();
    const { toast } = useToast();
    const router = useRouter();
    const pathname = usePathname();
    const [zipping, setZipping] = useState(false);
    const button = useRef<HTMLButtonElement>(null);
    const saveRef = useRef<() => void>(() => {});
    const [shortcut] = useState(() => () => saveRef.current());
    useSaveShortcut(shortcut);
    // Filled in below once there is something to save.
    saveRef.current = () => {};

    if (!selected) return null;
    if (idle) return <div className="border-t border-rule p-5"><p className="hint">{idle}</p></div>;

    const states = items.map((item) => ({ item, state: stateOf(item.id) }));
    const done = states.flatMap(({ item, state }) => (state?.status === 'done' && state.result ? [{ item, output: state.result }] : []));
    const failed = states.filter(({ state }) => state?.status === 'failed').length;
    const pending = items.length - done.length - failed;
    const current = stateOf(selected.id);
    const output = current?.status === 'done' ? current.result : undefined;
    const before = done.reduce((sum, { item }) => sum + item.file.size, 0);
    const after = done.reduce((sum, { output: result }) => sum + result.blob.size, 0);
    const change = formatChange(before, after);
    const many = items.length > 1;
    const ready = done.length > 0 && pending === 0;
    const selectedDone = done.find(({ item }) => item.id === selected.id);
    const nextTools = tools.filter(({ to }) => to !== '/compare' && to !== pathname.replace(/\/$/, ''));

    const save = async () => {
        if (done.length === 0 || pending > 0 || zipping) return;
        if (done.length === 1) {
            downloadBlob(done[0].output.blob, done[0].output.name);
            return;
        }
        setZipping(true);
        try {
            const names = uniqueNames(done.map(({ output: result }) => result.name));
            downloadBlob(await createZip(done.map(({ output: result }, i) => ({ name: names[i], blob: result.blob }))), zipName);
        } catch {
            toast('The ZIP could not be made, probably because the images are too large together. Save them one by one from the list.');
        } finally {
            setZipping(false);
        }
    };
    saveRef.current = save;
    const saveSelected = () => {
        if (selectedDone) downloadBlob(selectedDone.output.blob, selectedDone.output.name);
    };
    const files = done.length > 0 && pending === 0
        ? done.map(({ output: result }) => new File([result.blob], result.name, { type: result.blob.type })) : [];
    const share = async () => {
        try {
            await navigator.share({ files });
        } catch (error) {
            if ((error as Error).name !== 'AbortError') toast('This browser could not share these. Save them instead.');
        }
    };
    const copy = async () => {
        if (!output) return;
        try {
            await copyImage(output.blob);
            toast('Image copied', 'done');
        } catch {
            toast('This browser did not allow copying the image. Save it instead.');
        }
    };
    const carryOn = async (to: string) => {
        try {
            await replaceAll(new Map(done.map(({ item, output: result }) => [
                item.id, new File([result.blob], result.name, { type: result.blob.type }),
            ])));
            router.push(to);
        } catch (error) {
            toast((error as Error).message);
        }
    };

    return (
        <div className="border-t border-rule p-5">
            <div aria-live="polite" className={showSize ? 'min-h-[4.25rem]' : undefined}>
                {current?.status === 'failed' && !many ? (
                    <p className="text-sm font-semibold text-bad">{current.error}</p>
                ) : showSize && done.length > 0 && pending === 0 ? (
                    <>
                        <p className={`text-3xl font-extrabold ${change.grew ? 'text-warn' : ''}`}>{formatBytes(after)}</p>
                        <p className="hint">{change.sentence} {formatBytes(before)}{many ? ' in total' : ''}</p>
                    </>
                ) : pending > 0 ? (
                    <p className="hint">{many ? `${done.length} of ${items.length} ready` : 'Working…'}</p>
                ) : null}
                {failed > 0 && many && (
                    <p className="mt-1 text-sm font-semibold text-bad">{failed === 1 ? 'One image' : `${failed} images`} could not be processed. {current?.status === 'failed' ? current.error : 'Select it to see why.'}</p>
                )}
                {output && output.notes.length > 0 && (
                    <ul className="mt-2 space-y-1">
                        {output.notes.map((note) => <li key={note} className="hint">{note}</li>)}
                    </ul>
                )}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
                <button ref={button} type="button" className={`btn-primary min-w-0 ${many ? 'flex-auto px-3 text-sm' : 'w-full text-base'}`} disabled={done.length === 0 || pending > 0 || zipping} onClick={save}>
                    <Download size={18} aria-hidden="true" />
                    {zipping ? 'Packing the ZIP…' : many ? `Save all ${done.length || items.length} as ZIP` : 'Save image'}
                </button>
                {many && (
                    <button type="button" className="btn min-w-0 flex-auto px-3 text-sm" disabled={!selectedDone || zipping} onClick={saveSelected}>
                        Save selected
                    </button>
                )}
            </div>
            {canShare(files) && (
                <button type="button" className="btn mt-2 w-full" onClick={share}><Share2 size={16} aria-hidden="true" /> Share or send</button>
            )}
            {!many && output && (
                <button type="button" className="btn mt-2 w-full" onClick={copy}><Copy size={16} aria-hidden="true" /> Copy image</button>
            )}
            {ready && (
                <div className="mt-4 space-y-3">
                    <div role="group" aria-label="Use edited image">
                        <p className="text-sm font-semibold">Use edited image</p>
                        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5">
                            {nextTools.map(({ to, label }) => (
                                <button key={to} type="button" onClick={() => carryOn(to)} className="text-link min-h-[2rem] text-sm">{label}</button>
                            ))}
                        </div>
                    </div>
                    <div role="group" aria-label="Use original">
                        <p className="text-sm font-semibold">Use original</p>
                        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5">
                            {nextTools.map(({ to, label }) => (
                                <button key={to} type="button" onClick={() => router.push(to)} className="text-link min-h-[2rem] text-sm">{label}</button>
                            ))}
                        </div>
                    </div>
                </div>
            )}
            <SaveBar
                anchor={button}
                label={zipping ? 'Packing the ZIP…' : many ? `Save all ${done.length || items.length} as ZIP` : 'Save image'}
                secondary={many ? { label: 'Save selected', disabled: !selectedDone || zipping, onSave: saveSelected } : undefined}
                summary={pending > 0 ? (many ? `${done.length} of ${items.length} ready` : 'Working…') : done.length === 0 ? 'Nothing to save' : showSize ? `${formatBytes(after)}, was ${formatBytes(before)}` : many ? `${done.length} images ready` : 'Ready'}
                disabled={done.length === 0 || pending > 0 || zipping}
                onSave={save}
            >
                {ready && (
                    <div role="group" aria-label="Use edited image" className="flex flex-wrap items-baseline gap-x-3 gap-y-0">
                        <p className="text-xs font-semibold">Use edited image</p>
                        {nextTools.map(({ to, label }) => (
                            <button key={to} type="button" onClick={() => carryOn(to)} className="text-link min-h-[1.75rem] text-xs">{label}</button>
                        ))}
                    </div>
                )}
            </SaveBar>
        </div>
    );
}
