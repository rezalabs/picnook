'use client';

import { FlipHorizontal2, RotateCcw, RotateCw } from 'lucide-react';
import type { EncodeOperation, RasterFormat, Rect, Rotation, WorkItem } from '../../types/image';
import { useJobs, type Job } from '../../hooks/useJobs';
import { useSetting } from '../../hooks/useSetting';
import { useWorkspace } from '../../hooks/useWorkspace';
import { labelFor, ownFormat } from '../../utils/fileType';
import { centredCrop, cropPixels, fitWithin, FULL, MAX_EDGE, rotatedSize, sizeProblem, type Size } from '../../utils/geometry';
import { encodeItem, type Output } from '../../utils/operations';
import Bench from '../workspace/Bench';
import CropFrame from '../workspace/CropFrame';
import SavePanel from '../workspace/SavePanel';
import { stageButton } from '../workspace/Stage';
import Tray from '../workspace/Tray';
import { Choices, NumberField, Slider } from '../workspace/fields';

type Mode = 'crop' | 'percent' | 'fit' | 'exact';
interface Edit { rotate: Rotation; flip: boolean; crop?: Rect }
const NO_EDIT: Edit = { rotate: 0, flip: false };
const NO_EDITS: Record<string, Edit> = {};
type Sides = { width: number | null; height: number | null };
const FIT_BOX: Sides = { width: 1600, height: 1600 };
const EXACT_SIZE: Sides = { width: 1080, height: 1080 };

const SHAPES = [
    { value: 'free', label: 'Free' }, { value: '1', label: '1:1' }, { value: '0.8', label: '4:5' },
    { value: `${4 / 3}`, label: '4:3' }, { value: `${3 / 2}`, label: '3:2' }, { value: `${16 / 9}`, label: '16:9' },
    { value: `${9 / 16}`, label: '9:16' },
];
const PRESETS: { label: string; width: number; height: number }[] = [
    { label: 'Square post', width: 1080, height: 1080 },
    { label: 'Portrait post', width: 1080, height: 1350 },
    { label: 'Story', width: 1080, height: 1920 },
    { label: 'Link preview', width: 1200, height: 630 },
    { label: 'Video thumbnail', width: 1280, height: 720 },
    { label: 'Full HD', width: 1920, height: 1080 },
];

export default function Resize() {
    const { items, selected, support } = useWorkspace();
    const [mode, setMode] = useSetting<Mode>('resize.mode', 'percent');
    const [shape, setShape] = useSetting('resize.shape', 'free');
    const [percent, setPercent] = useSetting('resize.percent', 50);
    const [box, setBox] = useSetting('resize.box', FIT_BOX);
    const [exact, setExact] = useSetting('resize.exact', EXACT_SIZE);
    const [stretch, setStretch] = useSetting('resize.stretch', false);
    // Crops and turns belong to the open images, so they survive a look at another tool.
    const [edits, setEdits] = useSetting('visit.edits', NO_EDITS);
    const canWrite = (format: RasterFormat) => support?.[format] ?? false;
    const ratio = mode === 'exact'
        ? (!stretch && exact.width && exact.height ? exact.width / exact.height : undefined)
        : shape === 'free' ? undefined : Number(shape);

    const editOf = (item: WorkItem) => edits[item.id] ?? NO_EDIT;
    const cropOf = (item: WorkItem): Rect => {
        const { crop, rotate } = editOf(item);
        return crop ?? (ratio ? centredCrop(rotatedSize(item, rotate), ratio) : FULL);
    };
    const edit = (item: WorkItem, change: Partial<Edit>) => setEdits((all) => ({ ...all, [item.id]: { ...(all[item.id] ?? NO_EDIT), ...change } }));
    /** Crops drawn for one shape make no sense in another. Rotations are kept. */
    const dropCrops = () => setEdits((all) => Object.fromEntries(Object.entries(all).map(([id, value]) => [id, { ...value, crop: undefined }])));

    const sizeOf = (item: WorkItem): Size | null => {
        const area = cropPixels(rotatedSize(item, editOf(item).rotate), cropOf(item));
        if (mode === 'percent') return { width: Math.max(1, Math.round((area.width * percent) / 100)), height: Math.max(1, Math.round((area.height * percent) / 100)) };
        if (mode === 'fit') return box.width || box.height ? fitWithin(area, box.width ?? Infinity, box.height ?? Infinity) : null;
        if (mode === 'exact') {
            if (exact.width && exact.height) return { width: exact.width, height: exact.height };
            // One side is enough: the other follows from the picture.
            if (exact.width) return { width: exact.width, height: Math.max(1, Math.round((exact.width * area.height) / area.width)) };
            if (exact.height) return { width: Math.max(1, Math.round((exact.height * area.width) / area.height)), height: exact.height };
            return null;
        }
        return { width: area.width, height: area.height };
    };
    const changes = (item: WorkItem) => {
        const size = sizeOf(item);
        const { rotate, flip } = editOf(item);
        const crop = cropOf(item);
        return rotate !== 0 || flip || crop.width < 1 || crop.height < 1 || size?.width !== item.width || size?.height !== item.height;
    };

    const { get } = useJobs<Output>(items, selected?.id ?? null, (item): Job<Output> | null => {
        const size = sizeOf(item);
        if (!support || !size || sizeProblem(size)) return null;
        if (!changes(item)) {
            return {
                key: 'unchanged',
                run: async () => ({ blob: item.file, name: item.file.name, width: item.width, height: item.height, notes: ['Already this size, so the original is kept as it is.'] }),
            };
        }
        const { rotate, flip } = editOf(item);
        const format = ownFormat(item.type, canWrite);
        const operation: EncodeOperation = { kind: 'encode', format, quality: 0.92, rotate, flip, crop: cropOf(item), ...size };
        return {
            key: JSON.stringify(operation),
            run: async (signal) => {
                const output = await encodeItem(item, operation, { suffix: `-${size.width}x${size.height}` }, signal);
                const area = cropPixels(rotatedSize(item, rotate), operation.crop);
                if (item.type !== 'image/svg+xml' && size.width > area.width * 1.05) output.notes.push(`Enlarged from ${area.width} × ${area.height} px, so it will look softer.`);
                if (item.type !== `image/${format}`) output.notes.push(`Saved as ${labelFor(`image/${format}`)}, because this browser cannot write ${labelFor(item.type)}.`);
                return output;
            },
        };
    });

    const size = selected && sizeOf(selected);
    const problem = size ? sizeProblem(size) : mode === 'exact' || mode === 'fit' ? 'Enter a width, a height, or both.' : null;
    const nothing = !problem && items.every((item) => !changes(item)) ? 'Nothing to change yet. Drag a corner of the picture, or pick a size.' : null;
    const turn = (by: 90 | 270) => selected && edit(selected, { rotate: ((editOf(selected).rotate + by) % 360) as Rotation, crop: undefined });
    const state = selected && get(selected.id);

    return (
        <Bench
            scope="resize"
            title="Resize"
            prompt="Open images to resize or crop them"
            accepts="JPEG, PNG, and WebP keep their format. SVG is drawn sharp at any size."
            stage={selected && (
                <CropFrame
                    item={selected}
                    rotate={editOf(selected).rotate}
                    flip={editOf(selected).flip}
                    crop={cropOf(selected)}
                    ratio={ratio}
                    onChange={(crop) => edit(selected, { crop })}
                    busy={!problem && !nothing && state?.status !== 'done' && state?.status !== 'failed'}
                    tools={(
                        <>
                            <button type="button" className={stageButton} onClick={() => turn(270)} aria-label="Turn left" title="Turn left"><RotateCcw size={16} /></button>
                            <button type="button" className={stageButton} onClick={() => turn(90)} aria-label="Turn right" title="Turn right"><RotateCw size={16} /></button>
                            <button type="button" className={stageButton} aria-pressed={editOf(selected).flip} onClick={() => edit(selected, { flip: !editOf(selected).flip, crop: undefined })} aria-label="Mirror" title="Mirror"><FlipHorizontal2 size={16} /></button>
                        </>
                    )}
                />
            )}
            tray={<Tray stateOf={get} detail={(output) => `${output.width} × ${output.height}`} />}
            controls={(
                <>
                    <Choices<Mode>
                        label="How"
                        columns={2}
                        value={mode}
                        onChange={(next) => { setMode(next); dropCrops(); }}
                        options={[{ value: 'percent', label: 'Percent' }, { value: 'exact', label: 'Exact size' }, { value: 'fit', label: 'Fit inside' }, { value: 'crop', label: 'Crop only' }]}
                    />
                    {mode === 'exact' && (
                        <div>
                            <div className="flex gap-3">
                                <NumberField label="Width, px" value={exact.width} max={MAX_EDGE} placeholder="Auto" onChange={(width) => { setExact({ ...exact, width }); dropCrops(); }} />
                                <NumberField label="Height, px" value={exact.height} max={MAX_EDGE} placeholder="Auto" onChange={(height) => { setExact({ ...exact, height }); dropCrops(); }} />
                            </div>
                            <div className="mt-3 grid grid-cols-2 gap-1.5" role="group" aria-label="Ready-made sizes">
                                {PRESETS.map((preset) => {
                                    const on = exact.width === preset.width && exact.height === preset.height;
                                    return (
                                        <button
                                            key={preset.label}
                                            type="button"
                                            aria-pressed={on}
                                            onClick={() => { setExact({ width: preset.width, height: preset.height }); dropCrops(); }}
                                            className={`rounded-control border px-2.5 py-1.5 text-left ${on ? 'border-action bg-action text-action-ink' : 'border-edge hover:bg-well'}`}
                                        >
                                            <span className="block text-sm font-semibold">{preset.label}</span>
                                            <span className="block text-xs">{preset.width} × {preset.height}</span>
                                        </button>
                                    );
                                })}
                            </div>
                            <label className="mt-3 flex items-center gap-2.5 text-sm">
                                <input type="checkbox" checked={stretch} onChange={(event) => { setStretch(event.target.checked); dropCrops(); }} />
                                Stretch to fit instead of trimming
                            </label>
                        </div>
                    )}
                    {mode === 'fit' && (
                        <div>
                            <div className="flex gap-3">
                                <NumberField label="At most this wide, px" value={box.width} max={MAX_EDGE} placeholder="Any" onChange={(width) => setBox({ ...box, width })} />
                                <NumberField label="At most this tall, px" value={box.height} max={MAX_EDGE} placeholder="Any" onChange={(height) => setBox({ ...box, height })} />
                            </div>
                            <p className="hint mt-2">Proportions stay the same, and small images are not enlarged. Good for a mixed set.</p>
                        </div>
                    )}
                    {mode === 'percent' && <Slider label="Scale" value={percent} min={5} max={200} onChange={setPercent} />}
                    {mode !== 'exact' && (
                        <Choices label="Crop shape" value={shape} options={SHAPES} onChange={(next) => { setShape(next); dropCrops(); }} />
                    )}
                    <div className="flex items-baseline justify-between gap-3">
                        <p className="text-sm">
                            {problem ? <span className="font-semibold text-bad" role="alert">{problem}</span>
                                : size && <>Saves at <strong className="">{size.width} × {size.height} px</strong></>}
                        </p>
                        {selected && editOf(selected).crop && (
                            <button type="button" className="text-link shrink-0 text-sm" onClick={() => edit(selected, { crop: undefined })}>Reset crop</button>
                        )}
                    </div>
                </>
            )}
            save={<SavePanel stateOf={get} zipName="picnook-resized.zip" idle={problem ? '' : nothing} />}
            facts={[
                { term: 'Choose what gets trimmed', detail: 'When the new shape differs from the picture, drag the frame to decide what stays in view.' },
                { term: 'Works by touch and keyboard', detail: 'Drag the corners, or focus one and use the arrow keys. Hold Shift for steps of 10 pixels.' },
                { term: 'Cut from the original', detail: 'Every change starts again from your file at full resolution, so nothing wears out as you adjust.' },
            ]}
        />
    );
}
