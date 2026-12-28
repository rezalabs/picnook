'use client';

import type { RasterFormat, WorkItem } from '../../types/image';
import { useJobs, type Job } from '../../hooks/useJobs';
import { useSetting } from '../../hooks/useSetting';
import { useWorkspace } from '../../hooks/useWorkspace';
import { ownFormat } from '../../utils/fileType';
import { fitWithin } from '../../utils/geometry';
import { encodeItem, minifyItem, type Output } from '../../utils/operations';
import Bench from '../workspace/Bench';
import SavePanel from '../workspace/SavePanel';
import { Compare } from '../workspace/Stage';
import Tray from '../workspace/Tray';
import { Choices, formatOptions, missingFormats, NumberField, Slider } from '../workspace/fields';

type Goal = 'quality' | 'limit';
type Target = 'keep' | RasterFormat;

export default function Compress() {
    const { items, selected, support } = useWorkspace();
    const [goal, setGoal] = useSetting<Goal>('compress.goal', 'quality');
    const [quality, setQuality] = useSetting('compress.quality', 78);
    const [limit, setLimit] = useSetting<number | null>('compress.limit', 200);
    const [target, setTarget] = useSetting<Target>('compress.target', 'keep');
    const [colors, setColors] = useSetting('compress.colors', 256);
    const [maxSide, setMaxSide] = useSetting('compress.maxSide', 0);

    const canWrite = (format: RasterFormat) => support?.[format] ?? false;
    const formatOf = (item: WorkItem) => (target === 'keep' ? ownFormat(item.type, canWrite) : target);
    const isMinified = (item: WorkItem) => item.type === 'image/svg+xml' && target === 'keep';

    const { get } = useJobs<Output>(items, selected?.id ?? null, (item): Job<Output> | null => {
        if (!support) return null;
        if (isMinified(item)) return { key: 'minify', run: () => minifyItem(item) };
        if (goal === 'limit' && !limit) return null;
        const format = formatOf(item);
        const fitted = maxSide ? fitWithin(item, maxSide, maxSide) : null;
        const resized = fitted && (fitted.width < item.width || fitted.height < item.height) ? fitted : null;
        const operation = {
            kind: 'encode' as const,
            format,
            ...resized,
            quality: quality / 100,
            colors: format === 'png' && goal === 'quality' ? colors : undefined,
            // Counted in thousands, so the result passes sites that count either way.
            maxBytes: goal === 'limit' ? limit! * 1000 : undefined,
        };
        return {
            key: JSON.stringify(operation),
            run: async (signal) => {
                // A resized picture was asked for, so the original never stands in for it.
                const output = await encodeItem(item, operation, { suffix: '-small', keepSmaller: !resized }, signal);
                if (resized) output.notes.unshift(`Resized from ${item.width} × ${item.height} to ${output.width} × ${output.height} px.`);
                return output;
            },
        };
    });

    const rasters = items.filter((item) => !isMinified(item));
    const formats = new Set(rasters.map(formatOf));
    const state = selected && get(selected.id);
    // Photographs saved as PNG are the most common reason a file is huge.
    const photoAsPng = selected && target === 'keep' && canWrite('webp') && selected.type === 'image/png'
        && selected.width * selected.height > 100_000 && selected.file.size / (selected.width * selected.height) > 1.2;

    return (
        <Bench
            scope="compress"
            title="Compress"
            prompt="Open images to make them smaller"
            accepts="JPEG, PNG, WebP, SVG, GIF, and AVIF. One, or a hundred at once."
            stage={selected && <Compare key={selected.id} item={selected} result={state?.result?.blob} busy={state?.status !== 'done' && state?.status !== 'failed'} />}
            tray={<Tray stateOf={get} />}
            controls={rasters.length === 0 ? (
                <>
                    <p className="hint">SVG files are minified: comments, spacing, and editor leftovers go, and the drawing stays exactly the same.</p>
                    <Choices label="Save as" value={target} onChange={setTarget} options={[{ value: 'keep' as Target, label: 'SVG' }, ...formatOptions(['jpeg', 'png', 'webp'], support)]} />
                </>
            ) : (
                <>
                    <Choices<Goal>
                        label="Aim for"
                        value={goal}
                        onChange={setGoal}
                        options={[{ value: 'quality', label: 'A quality' }, { value: 'limit', label: 'A file size' }]}
                    />
                    {goal === 'limit' && (
                        <div>
                            <NumberField label="Largest file size, in KB" value={limit} max={100_000} onChange={setLimit} />
                            <div className="choices mt-2" role="group" aria-label="Common limits">
                                {[100, 200, 500, 1000, 2000].map((kb) => (
                                    <button key={kb} type="button" aria-pressed={limit === kb} onClick={() => setLimit(kb)}>
                                        {kb < 1000 ? `${kb} KB` : `${kb / 1000} MB`}
                                    </button>
                                ))}
                            </div>
                            <p className="hint mt-2">{items.length > 1 ? 'Each image stays' : 'The image stays'} under this, at the best quality that fits.</p>
                        </div>
                    )}
                    {goal === 'quality' && [...formats].some((format) => format !== 'png') && (
                        <Slider label="Quality" value={quality} min={10} max={100} onChange={setQuality} hint="Most photos look the same down to about 70%." />
                    )}
                    {goal === 'quality' && formats.has('png') && (
                        <Choices
                            label="Colours in PNG files"
                            value={colors}
                            onChange={setColors}
                            options={[{ value: 0, label: 'All' }, { value: 256, label: '256' }, { value: 128, label: '128' }, { value: 64, label: '64' }, { value: 16, label: '16' }]}
                            hint={colors ? 'Fewer colours make a PNG much smaller. Screenshots and logos rarely show it.' : 'Lossless. Files often cannot get smaller this way.'}
                        />
                    )}
                    <Choices
                        label="Longest side, at most"
                        value={maxSide}
                        onChange={setMaxSide}
                        options={[{ value: 0, label: 'As it is' }, { value: 3840, label: '3840' }, { value: 2048, label: '2048' }, { value: 1600, label: '1600' }, { value: 1080, label: '1080' }]}
                        hint={maxSide ? `Larger pictures are scaled to ${maxSide} px. Smaller ones are not enlarged.` : 'Phone photos are often 4000 px wide. 2048 is plenty for email and the web.'}
                    />
                    <Choices<Target>
                        label="Save as"
                        columns={2}
                        value={target}
                        onChange={setTarget}
                        options={[{ value: 'keep', label: 'Same format' }, ...formatOptions(['jpeg', 'webp', 'avif'], support)]}
                        hint={missingFormats(['webp', 'avif'], support)}
                    />
                    {photoAsPng && (
                        <div className="rounded-control bg-accent-subtle p-3">
                            <p className="text-sm">This looks like a photo saved as PNG. WebP keeps transparency and is usually far smaller.</p>
                            <button type="button" className="text-link mt-1 min-h-[2rem] text-sm" onClick={() => setTarget('webp')}>Switch to WebP</button>
                        </div>
                    )}
                </>
            )}
            save={<SavePanel stateOf={get} zipName="picnook-compressed.zip" idle={goal === 'limit' && !limit && rasters.length > 0 ? 'Enter a file size to aim for.' : null} />}
            facts={[
                { term: 'Your files are never made larger', detail: 'If the original is already smaller than the result, in the same format and size, you get the original back.' },
                { term: 'Meeting a limit', detail: 'Quality is lowered first. If it would have to drop below 40%, the picture is scaled down instead, and you are told.' },
                { term: 'PNG', detail: 'Reducing the palette is what shrinks a PNG. An image that already has few colours keeps every one of them.' },
            ]}
        />
    );
}
