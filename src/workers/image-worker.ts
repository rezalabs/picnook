/// <reference lib="webworker" />
import type {
    EncodeOperation, EncoderSupport, FaviconOperation, IconFile, OutputFile, RasterFormat, WorkerRequest, WorkerResponse,
} from '../types/image';
import { cropPixels, rotatedSize, sizeProblem } from '../utils/geometry';
import { createIco } from '../utils/ico';
import { encodeIndexedPng } from '../utils/indexedPng';
import { FORMAT_LABEL } from '../utils/fileType';

const scope = self as unknown as DedicatedWorkerGlobalScope;
const reply = (message: WorkerResponse) => scope.postMessage(message);

scope.onmessage = async (event: MessageEvent<WorkerRequest>) => {
    const request = event.data;
    if (request.type === 'probe') {
        reply({ type: 'support', support: await probe() });
        return;
    }
    const { jobId, file, operation } = request;
    let bitmap: ImageBitmap | undefined;
    try {
        bitmap = await decode(file);
        const result = operation.kind === 'favicon'
            ? { kind: 'favicon' as const, icons: await favicons(bitmap, operation) }
            : { kind: 'encode' as const, output: await encode(bitmap, operation) };
        reply({ type: 'done', jobId, result });
    } catch (error) {
        reply({ type: 'failed', jobId, message: (error as Error).message });
    } finally {
        bitmap?.close();
    }
};

/** Asks each encoder for one pixel. A browser without it hands back a PNG. */
async function probe(): Promise<EncoderSupport> {
    const support: EncoderSupport = { png: true, jpeg: true, webp: false, avif: false };
    for (const format of ['webp', 'avif'] as const) {
        const canvas = new OffscreenCanvas(1, 1);
        canvas.getContext('2d');
        support[format] = await canvas.convertToBlob({ type: `image/${format}` })
            .then((blob) => blob.type === `image/${format}`, () => false);
    }
    return support;
}

async function decode(file: Blob): Promise<ImageBitmap> {
    try {
        return await createImageBitmap(file);
    } catch {
        throw new Error('This image could not be opened. The file may be damaged, or too large for this browser.');
    }
}

function surface(width: number, height: number) {
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('This browser could not open a drawing surface.');
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    return { canvas, context };
}

function draw(bitmap: ImageBitmap, operation: EncodeOperation, scale = 1) {
    const { rotate = 0, flip = false } = operation;
    const turned = rotatedSize(bitmap, rotate);
    const crop = cropPixels(turned, operation.crop);
    const width = Math.max(1, Math.round((operation.width ?? crop.width) * scale));
    const height = Math.max(1, Math.round((operation.height ?? crop.height) * scale));
    const problem = sizeProblem({ width, height });
    if (problem) throw new Error(problem);

    const { canvas, context } = surface(width, height);
    if (operation.format === 'jpeg') {
        // JPEG has no transparency; without a fill, clear areas turn black.
        context.fillStyle = operation.background ?? '#ffffff';
        context.fillRect(0, 0, width, height);
    }
    context.scale(width / crop.width, height / crop.height);
    context.translate(-crop.x, -crop.y);
    context.translate(turned.width / 2, turned.height / 2);
    if (flip) context.scale(-1, 1);
    context.rotate((rotate * Math.PI) / 180);
    context.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
    return { canvas, context, width, height };
}

async function write(canvas: OffscreenCanvas, format: RasterFormat, quality: number): Promise<Blob> {
    const type = `image/${format}`;
    const blob = await canvas.convertToBlob({ type, quality });
    if (blob.type !== type) {
        throw new Error(`This browser cannot save ${FORMAT_LABEL[format]} files. Choose another format.`);
    }
    return blob;
}

async function encode(bitmap: ImageBitmap, operation: EncodeOperation): Promise<OutputFile> {
    if (operation.maxBytes) return encodeUnder(bitmap, operation, operation.maxBytes);
    const { canvas, context, width, height } = draw(bitmap, operation);
    if (operation.format !== 'png') {
        return { blob: await write(canvas, operation.format, operation.quality), width, height };
    }
    const full = await write(canvas, 'png', 1);
    if (!operation.colors) return { blob: full, width, height };
    const indexed = await encodeIndexedPng(context.getImageData(0, 0, width, height), operation.colors);
    return { blob: indexed.size < full.size ? indexed : full, width, height, colors: operation.colors };
}

/**
 * Finds the best-looking file under a size limit. Quality is lowered first;
 * pixels are only given up once quality alone would have to look bad.
 */
async function encodeUnder(bitmap: ImageBitmap, operation: EncodeOperation, limit: number): Promise<OutputFile> {
    for (let scale = 1, pass = 0; pass < 14; pass += 1) {
        const { canvas, context, width, height } = draw(bitmap, operation, scale);
        const scaledDown = scale < 1;
        let smallest = Infinity;

        if (operation.format === 'png') {
            const full = await write(canvas, 'png', 1);
            if (full.size <= limit) return { blob: full, width, height, scaledDown };
            const image = context.getImageData(0, 0, width, height);
            for (const colors of [256, 128, 64]) {
                const blob = await encodeIndexedPng(image, colors);
                if (blob.size <= limit) return { blob, width, height, colors, scaledDown };
                smallest = Math.min(smallest, blob.size);
            }
        } else {
            const lowest = 0.4;
            let best: { blob: Blob; quality: number } | null = null;
            const attempt = async (quality: number) => {
                const blob = await write(canvas, operation.format, quality);
                smallest = Math.min(smallest, blob.size);
                if (blob.size > limit) return false;
                best = { blob, quality };
                return true;
            };
            if (await attempt(lowest)) {
                let low = lowest;
                let high = 0.95;
                if (!(await attempt(high))) {
                    for (let step = 0; step < 6; step += 1) {
                        const middle = (low + high) / 2;
                        if (await attempt(middle)) low = middle;
                        else high = middle;
                    }
                }
                return { ...best!, width, height, scaledDown };
            }
        }
        if (width <= 16 && height <= 16) break;
        // File size follows the pixel count, so aim straight for the limit.
        scale *= Math.min(0.9, Math.max(0.3, Math.sqrt(limit / smallest)));
    }
    throw new Error('This image cannot be made that small. Try a higher limit.');
}

async function favicons(bitmap: ImageBitmap, operation: FaviconOperation): Promise<IconFile[]> {
    const render = async (size: number, background: string | null) => {
        const { canvas, context } = surface(size, size);
        if (background) {
            context.fillStyle = background;
            context.fillRect(0, 0, size, size);
        }
        const inner = size * (1 - operation.padding * 2);
        const scale = (operation.fit === 'cover' ? Math.max : Math.min)(inner / bitmap.width, inner / bitmap.height);
        const width = bitmap.width * scale;
        const height = bitmap.height * scale;
        context.beginPath();
        context.rect((size - inner) / 2, (size - inner) / 2, inner, inner);
        context.clip();
        context.drawImage(bitmap, (size - width) / 2, (size - height) / 2, width, height);
        return write(canvas, 'png', 1);
    };
    const { background } = operation;
    const small = await Promise.all([16, 32, 48].map(async (size) => ({ size, blob: await render(size, background) })));
    return [
        { fileName: 'favicon.ico', size: 48, blob: await createIco(small) },
        { fileName: 'favicon-16x16.png', size: 16, blob: small[0].blob },
        { fileName: 'favicon-32x32.png', size: 32, blob: small[1].blob },
        // iOS paints transparent areas black, so this one always has a background.
        { fileName: 'apple-touch-icon.png', size: 180, blob: await render(180, background ?? '#ffffff') },
        { fileName: 'icon-192x192.png', size: 192, blob: await render(192, background) },
        { fileName: 'icon-512x512.png', size: 512, blob: await render(512, background) },
    ];
}
