'use client';

import type { RasterFormat, WorkItem } from '../../types/image';
import { useJobs, type Job } from '../../hooks/useJobs';
import { useSetting } from '../../hooks/useSetting';
import { useWorkspace } from '../../hooks/useWorkspace';
import { labelFor, outputName } from '../../utils/fileType';
import { canStrip } from '../../utils/imageMetadata';
import { cleanItem, encodeItem, type Output } from '../../utils/operations';
import Bench from '../workspace/Bench';
import SavePanel from '../workspace/SavePanel';
import { Compare } from '../workspace/Stage';
import Tray from '../workspace/Tray';
import { Choices, ColorField, formatOptions, missingFormats, Slider } from '../workspace/fields';

const HINTS: Record<RasterFormat, string> = {
    jpeg: 'Opens everywhere. Best for photos.',
    png: 'Exact, with transparency. Best for screenshots and logos, large for photos.',
    webp: 'Smaller than JPEG, with transparency. Opens in every current browser.',
    avif: 'The smallest for photos. Some older apps cannot open it.',
};
const FORMATS: RasterFormat[] = ['jpeg', 'png', 'webp', 'avif'];

export default function Convert() {
    const { items, selected, support } = useWorkspace();
    const [format, setFormat] = useSetting<RasterFormat>('convert.format', 'jpeg');
    const [quality, setQuality] = useSetting('convert.quality', 88);
    const [background, setBackground] = useSetting('convert.background', '#ffffff');
    // Re-compressing a file that is already in the wanted format only loses quality.
    const alreadyThere = (item: WorkItem) => item.type === `image/${format}` && canStrip(item.type);

    const { get } = useJobs<Output>(items, selected?.id ?? null, (item): Job<Output> => {
        if (alreadyThere(item)) {
            return {
                key: `copy-${format}`,
                run: async (signal) => ({
                    ...await cleanItem(item, signal),
                    name: outputName(item.file.name, item.type, ''),
                    notes: [`Already ${labelFor(item.type)}, so it was copied without compressing it again. Hidden data is still removed.`],
                }),
            };
        }
        const operation = { kind: 'encode' as const, format, quality: quality / 100, background: format === 'jpeg' ? background : undefined };
        return { key: JSON.stringify(operation), run: (signal) => encodeItem(item, operation, {}, signal) };
    });
    const state = selected && get(selected.id);
    const mayBeClear = items.some((item) => !['image/jpeg', 'image/bmp'].includes(item.type));

    return (
        <Bench
            scope="convert"
            title="Convert"
            prompt="Open images to change their format"
            accepts="Anything this browser can show: JPEG, PNG, WebP, AVIF, GIF, BMP, ICO, and SVG."
            stage={selected && <Compare key={selected.id} item={selected} result={state?.result?.blob} busy={state?.status !== 'done' && state?.status !== 'failed'} />}
            tray={<Tray stateOf={get} />}
            controls={(
                <>
                    <Choices
                        label="Save as"
                        value={format}
                        onChange={setFormat}
                        options={formatOptions(FORMATS, support)}
                        hint={<>{HINTS[format]} {missingFormats(FORMATS, support)}</>}
                    />
                    {format !== 'png' && !items.every(alreadyThere) && <Slider label="Quality" value={quality} min={10} max={100} onChange={setQuality} />}
                    {format === 'jpeg' && mayBeClear && <ColorField label="Behind transparent areas" value={background} onChange={setBackground} />}
                </>
            )}
            save={<SavePanel stateOf={get} zipName="picnook-converted.zip" />}
            facts={[
                { term: 'JPEG has no transparency', detail: 'Clear areas are filled with the colour you choose, white unless you change it.' },
                { term: 'iPhone photos', detail: 'HEIC files open in Safari only. Other browsers have no decoder for them.' },
                { term: 'Hidden data is dropped', detail: 'Converting redraws the picture, so location and camera details do not carry over.' },
            ]}
        />
    );
}
