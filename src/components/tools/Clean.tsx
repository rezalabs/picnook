'use client';

import { useState } from 'react';
import type { WorkItem } from '../../types/image';
import { useJobs, type Job } from '../../hooks/useJobs';
import { useWorkspace } from '../../hooks/useWorkspace';
import { extensionFor, labelFor } from '../../utils/fileType';
import { canStrip, inspectMetadata, type Finding } from '../../utils/imageMetadata';
import { cleanItem, type Output } from '../../utils/operations';
import { inspectSvg } from '../../utils/svg';
import Bench from '../workspace/Bench';
import SavePanel from '../workspace/SavePanel';
import { Picture } from '../workspace/Stage';
import Tray from '../workspace/Tray';

interface Report extends Output {
    findings: Finding[];
    /** False when the format cannot be read for hidden data, so "none found" would be a guess. */
    checked: boolean;
}

async function inspect(item: WorkItem): Promise<Pick<Report, 'findings' | 'checked'>> {
    if (item.type === 'image/svg+xml') {
        const found = inspectSvg(await item.file.text());
        const rows: [boolean, Finding][] = [
            [found.scripts, { kind: 'other', label: 'Scripts', value: 'Code that can run when the file is opened' }],
            [found.remoteLinks, { kind: 'other', label: 'Links to other servers', value: 'Can reveal when and where the file is opened' }],
            [found.metadata, { kind: 'xmp', label: 'Metadata', value: 'Title, author, or licence fields' }],
            [found.editorData, { kind: 'software', label: 'Editor data', value: 'Left behind by the drawing program' }],
            [found.comments, { kind: 'text', label: 'Comments', value: 'Notes in the source' }],
        ];
        return { findings: rows.filter(([present]) => present).map(([, finding]) => finding), checked: true };
    }
    if (!canStrip(item.type)) return { findings: [], checked: false };
    return { findings: inspectMetadata(new Uint8Array(await item.file.arrayBuffer()), item.type).findings, checked: true };
}

/** The extension the file claims, when its contents say otherwise. */
function wrongExtension(item: WorkItem): string | null {
    const claimed = /\.([a-z0-9]+)$/i.exec(item.file.name)?.[1].toLowerCase();
    if (!claimed) return null;
    const aliases: Record<string, string> = { jpeg: 'jpg', jpe: 'jpg', jfif: 'jpg', heif: 'heic', tif: 'tiff' };
    return (aliases[claimed] ?? claimed) === extensionFor(item.type) ? null : claimed;
}

export default function Clean() {
    const [showAll, setShowAll] = useState(false);
    const { items, selected } = useWorkspace();
    const { get } = useJobs<Report>(items, selected?.id ?? null, (item): Job<Report> => ({
        key: 'clean',
        run: async (signal) => {
            const seen = await inspect(item);
            const output = await cleanItem(item, signal);
            // Nothing was cut out, so there is nothing to say about how.
            return { ...output, ...seen, notes: seen.checked && seen.findings.length === 0 ? [] : output.notes };
        },
    }));
    const state = selected && get(selected.id);
    const report = state?.status === 'done' ? state.result : undefined;
    const location = report?.findings.some((finding) => finding.kind === 'location');
    const wrong = selected && wrongExtension(selected);
    const shown = report ? (showAll ? report.findings : report.findings.slice(0, 7)) : [];

    return (
        <Bench
            scope="clean"
            title="Clean"
            prompt="Open images to see what they give away"
            accepts="Photos can carry where they were taken, on which device, and by whom."
            stage={selected && <Picture item={selected} busy={!report && state?.status !== 'failed'} />}
            tray={(
                <Tray
                    stateOf={get}
                    detail={(output) => {
                        const { findings, checked } = output as Report;
                        if (!checked) return 'Saved again';
                        if (findings.some((finding) => finding.kind === 'location')) return 'Has location';
                        return findings.length === 0 ? 'No known metadata' : findings.length === 1 ? '1 item' : `${findings.length} items`;
                    }}
                />
            )}
            controls={(
                <div aria-live="polite">
                    {!report && state?.status !== 'failed' && <p className="hint">Reading the file…</p>}
                    {report && (
                        <>
                            <h2 className={`text-lg font-bold ${location ? 'text-bad' : ''}`}>
                                {!report.checked ? `${labelFor(selected!.type)} files are saved again`
                                    : location ? 'This shows where it was taken'
                                        : report.findings.length > 0 ? 'This file holds hidden data' : 'No known metadata or comments found'}
                            </h2>
                            <p className="hint mt-1">
                                {!report.checked ? 'Picnook cannot list what this format holds, but saving the picture again leaves all of it behind.'
                                    : report.findings.length > 0 ? 'Anyone who gets the file can read this. The saved copy leaves it out.'
                                        : selected!.type === 'image/svg+xml' ? 'The file was read for metadata, comments, scripts, and links.'
                                            : 'The whole file was read for metadata and comments.'}
                            </p>
                            {selected!.type === 'image/svg+xml' && report.checked && (
                                <p className="mt-3 rounded-control bg-accent-subtle p-3 text-sm">
                                    Invisible SVG text, such as text with opacity 0, stays in the source and can still be read.
                                </p>
                            )}
                            {report.findings.length > 0 && (
                                <dl className="mt-4 divide-y divide-rule border-y border-rule">
                                    {shown.map((finding, i) => (
                                        <div key={`${finding.label}-${i}`} className="py-2">
                                            <dt className={`text-sm font-semibold ${finding.kind === 'location' ? 'text-bad' : ''}`}>{finding.label}</dt>
                                            <dd className="hint break-words">{finding.value}</dd>
                                        </div>
                                    ))}
                                </dl>
                            )}
                            {shown.length < report.findings.length && (
                                <button type="button" className="text-link mt-2 text-sm" onClick={() => setShowAll(true)}>Show all {report.findings.length}</button>
                            )}
                            {wrong && (
                                <p className="mt-4 rounded-control bg-accent-subtle p-3 text-sm">
                                    Named .{wrong}, but it is really {labelFor(selected!.type)}. The saved copy gets the right ending.
                                </p>
                            )}
                        </>
                    )}
                </div>
            )}
            save={<SavePanel stateOf={get} zipName="picnook-clean.zip" showSize={false} />}
            facts={[
                { term: 'No loss of quality', detail: 'For JPEG, PNG, and WebP the hidden parts are cut out of the file and the picture itself is copied unchanged.' },
                { term: 'What stays', detail: 'The colour profile, and the tag that says which way up a photo goes. Neither says anything about you.' },
                { term: 'What it cannot see', detail: 'Faces, street signs, and reflections are part of the picture. So are watermarks hidden in the pixels and invisible text in an SVG.' },
            ]}
        />
    );
}
