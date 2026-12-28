import type { EncodeOperation, FaviconOperation, IconFile, WorkItem } from '../types/image';
import { labelFor, outputName } from './fileType';
import { FULL, MAX_EDGE, rotatedSize } from './geometry';
import { canStrip, stripMetadata } from './imageMetadata';
import { runInWorker } from './imageWorker';
import { cleanSvg, minifySvg, rasterizeSvg } from './svg';
import { crc32 } from './zip';

/** A finished file, ready to preview and save. */
export interface Output {
    blob: Blob;
    name: string;
    width: number;
    height: number;
    /** Plain-language facts about the result that the person did not ask for. */
    notes: string[];
}

const isSvg = (item: WorkItem) => item.type === 'image/svg+xml';

/** Workers get pixels, so an SVG is drawn first, at least as large as the result needs. */
async function source(item: WorkItem, wanted: { width: number; height: number }): Promise<Blob> {
    if (!isSvg(item)) return item.file;
    const scale = Math.min(
        Math.max(1, wanted.width / item.width, wanted.height / item.height),
        MAX_EDGE / Math.max(item.width, item.height),
    );
    return rasterizeSvg(item.file, Math.round(item.width * scale), Math.round(item.height * scale));
}

export async function encodeItem(
    item: WorkItem,
    operation: EncodeOperation,
    { suffix = '', keepSmaller = false }: { suffix?: string; keepSmaller?: boolean },
    signal: AbortSignal,
): Promise<Output> {
    const format = `image/${operation.format}`;
    const limit = operation.maxBytes;
    const unchanged = (note: string): Output => ({
        blob: item.file, name: item.file.name, width: item.width, height: item.height, notes: [note],
    });
    const sameFormat = item.type === format;
    if (keepSmaller && sameFormat && limit && item.file.size <= limit) {
        return unchanged('Already under the limit, so the original is kept as it is.');
    }

    const crop = operation.crop ?? FULL;
    const wanted = rotatedSize({
        width: (operation.width ?? 0) / crop.width,
        height: (operation.height ?? 0) / crop.height,
    }, operation.rotate);
    const result = await runInWorker(await source(item, wanted), operation, signal);
    if (result.kind !== 'encode') throw new Error('Unexpected answer from the image worker.');
    const { output } = result;
    if (keepSmaller && sameFormat && !limit && output.blob.size >= item.file.size) {
        return unchanged('Already smaller than anything these settings produce, so the original is kept as it is.');
    }

    const notes: string[] = [];
    if (limit && output.quality !== undefined) notes.push(`Saved at ${Math.round(output.quality * 100)}% quality.`);
    if (limit && output.colors) notes.push(`Reduced to ${output.colors} colours.`);
    if (output.scaledDown) notes.push(`Scaled down to ${output.width} × ${output.height} px to meet the limit.`);
    if (item.animated) notes.push('Only the first frame of the animation is kept.');
    return { ...output, name: outputName(item.file.name, output.blob.type, suffix), notes };
}

export async function minifyItem(item: WorkItem): Promise<Output> {
    const blob = new Blob([minifySvg(await item.file.text())], { type: 'image/svg+xml' });
    if (blob.size >= item.file.size) {
        return { blob: item.file, name: item.file.name, width: item.width, height: item.height, notes: ['Already minified, so the original is kept as it is.'] };
    }
    return { blob, name: outputName(item.file.name, blob.type, '-small'), width: item.width, height: item.height, notes: [] };
}

/** Removes hidden data. Pixels are only re-encoded for formats that leave no other way. */
export async function cleanItem(item: WorkItem, signal: AbortSignal): Promise<Output> {
    const base = { width: item.width, height: item.height };
    if (isSvg(item)) {
        const blob = new Blob([cleanSvg(await item.file.text())], { type: 'image/svg+xml' });
        return { ...base, blob, name: outputName(item.file.name, blob.type, '-clean'), notes: [] };
    }
    if (canStrip(item.type)) {
        const bytes = stripMetadata(new Uint8Array(await item.file.arrayBuffer()), item.type, crc32);
        const blob = new Blob([bytes], { type: item.type });
        return { ...base, blob, name: outputName(item.file.name, item.type, '-clean'), notes: ['Picture quality is untouched: only the hidden data was cut out.'] };
    }
    const output = await encodeItem(item, { kind: 'encode', format: 'png', quality: 1 }, { suffix: '-clean' }, signal);
    return { ...output, notes: [`${labelFor(item.type)} files cannot be edited in place, so the picture was saved again as PNG.`, ...output.notes] };
}

export async function makeIcons(item: WorkItem, operation: FaviconOperation, signal: AbortSignal): Promise<IconFile[]> {
    const result = await runInWorker(await source(item, { width: 1024, height: 1024 }), operation, signal);
    if (result.kind !== 'favicon') throw new Error('Unexpected answer from the image worker.');
    return result.icons;
}
