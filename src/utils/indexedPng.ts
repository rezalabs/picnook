import { crc32 } from './zip';

/**
 * Writes PNG files with a limited palette.
 *
 * A browser's own PNG encoder always stores four bytes per pixel, so running a
 * PNG through it often makes the file larger. Storing one palette index per
 * pixel instead is what makes screenshots and logos much smaller.
 */

interface Box { colors: number[]; counts: number }

type Histogram = Map<number, number>;

function histogram(pixels: Uint32Array): Histogram {
    const counts: Histogram = new Map();
    const mask = 0xf8f8f8f8;
    for (let i = 0; i < pixels.length; i += 1) {
        const coarse = (pixels[i] & mask) >>> 0;
        // Refill the low bits from the high ones, so 255 stays 255 and opaque stays opaque.
        const key = (coarse | ((coarse >>> 5) & 0x07070707)) >>> 0;
        counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
}

const channel = (color: number, index: number) => (color >>> (index * 8)) & 0xff;

/** Median cut: keep splitting the most varied group of colours in two. */
function buildPalette(counts: Histogram, size: number): number[] {
    const range = (box: Box) => {
        let best = { spread: -1, index: 0 };
        for (let index = 0; index < 4; index += 1) {
            let low = 255;
            let high = 0;
            for (const color of box.colors) {
                const value = channel(color, index);
                if (value < low) low = value;
                if (value > high) high = value;
            }
            if (high - low > best.spread) best = { spread: high - low, index };
        }
        return best;
    };
    const total = (colors: number[]) => colors.reduce((sum, color) => sum + counts.get(color)!, 0);
    const all = [...counts.keys()];
    const boxes: (Box & ReturnType<typeof range>)[] = [];
    const push = (colors: number[]) => {
        const box = { colors, counts: total(colors) };
        boxes.push({ ...box, ...range(box) });
    };
    push(all);
    while (boxes.length < size) {
        let pick = -1;
        let score = 0;
        boxes.forEach((box, i) => {
            const value = box.colors.length > 1 ? box.spread * Math.sqrt(box.counts) : 0;
            if (value > score) { score = value; pick = i; }
        });
        if (pick < 0) break;
        const [box] = boxes.splice(pick, 1);
        box.colors.sort((a, b) => channel(a, box.index) - channel(b, box.index));
        let seen = 0;
        let cut = 0;
        while (cut < box.colors.length - 1 && seen < box.counts / 2) {
            seen += counts.get(box.colors[cut])!;
            cut += 1;
        }
        push(box.colors.slice(0, Math.max(1, cut)));
        push(box.colors.slice(Math.max(1, cut)));
    }
    return boxes.map((box) => {
        const sums = [0, 0, 0, 0];
        for (const color of box.colors) {
            const weight = counts.get(color)!;
            for (let i = 0; i < 4; i += 1) sums[i] += channel(color, i) * weight;
        }
        const mean = sums.map((sum) => Math.round(sum / box.counts));
        return ((mean[3] << 24) | (mean[2] << 16) | (mean[1] << 8) | mean[0]) >>> 0;
    });
}

/** Finds the nearest palette entry for each pixel, spreading the error so gradients stay smooth. */
function mapPixels(data: Uint8ClampedArray, width: number, height: number, palette: number[]): Uint8Array {
    const indexes = new Uint8Array(width * height);
    const size = palette.length;
    const table = new Int16Array(size * 4);
    palette.forEach((color, i) => { for (let c = 0; c < 4; c += 1) table[i * 4 + c] = channel(color, c); });
    const cache = new Int16Array(1 << 20).fill(-1); // five bits for each channel
    const nearest = (r: number, g: number, b: number, a: number) => {
        const key = ((r >> 3) << 15) | ((g >> 3) << 10) | ((b >> 3) << 5) | (a >> 3);
        if (cache[key] >= 0) return cache[key];
        let best = 0;
        let bestDistance = Infinity;
        for (let i = 0; i < size; i += 1) {
            const dr = r - table[i * 4];
            const dg = g - table[i * 4 + 1];
            const db = b - table[i * 4 + 2];
            const da = a - table[i * 4 + 3];
            const distance = 2 * dr * dr + 4 * dg * dg + 3 * db * db + 6 * da * da;
            if (distance < bestDistance) { bestDistance = distance; best = i; }
        }
        cache[key] = best;
        return best;
    };
    const limit = (value: number) => (value < 0 ? 0 : value > 255 ? 255 : value);

    let row = new Float32Array((width + 2) * 3);
    let below = new Float32Array((width + 2) * 3);
    for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
            const p = (y * width + x) * 4;
            const e = (x + 1) * 3;
            const a = data[p + 3];
            const r = limit(data[p] + row[e]);
            const g = limit(data[p + 1] + row[e + 1]);
            const b = limit(data[p + 2] + row[e + 2]);
            const index = nearest(r, g, b, a);
            indexes[y * width + x] = index;
            if (a === 0) continue;
            for (let c = 0; c < 3; c += 1) {
                // Three quarters of the error is passed on; all of it looks grainy.
                const error = ((c === 0 ? r : c === 1 ? g : b) - table[index * 4 + c]) * 0.75;
                row[e + 3 + c] += error * 0.4375;
                below[e - 3 + c] += error * 0.1875;
                below[e + c] += error * 0.3125;
                below[e + 3 + c] += error * 0.0625;
            }
        }
        [row, below] = [below, row];
        below.fill(0);
    }
    return indexes;
}

async function deflate(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
}

function chunk(name: string, body: Uint8Array): Uint8Array<ArrayBuffer> {
    const out = new Uint8Array(12 + body.length);
    const view = new DataView(out.buffer);
    view.setUint32(0, body.length);
    for (let i = 0; i < 4; i += 1) out[4 + i] = name.charCodeAt(i);
    out.set(body, 8);
    view.setUint32(8 + body.length, crc32(out.subarray(4, 8 + body.length)));
    return out;
}

/**
 * Encodes an image with at most `maxColors` colours. An image that already has
 * that few keeps every one of them exactly, so nothing is lost.
 */
export async function encodeIndexedPng(image: ImageData, maxColors: number): Promise<Blob> {
    const { width, height, data } = image;
    const pixels = new Uint32Array(data.buffer.slice(0));
    // Pixels that cannot be seen still carry colours; making them equal helps.
    for (let i = 0; i < pixels.length; i += 1) if (pixels[i] >>> 24 === 0) pixels[i] = 0;

    // Colours are counted exactly first, and in steps of eight when there are many.
    let palette: number[] | null = null;
    const exact = new Map<number, number>();
    for (let i = 0; i < pixels.length && exact.size <= maxColors; i += 1) {
        if (!exact.has(pixels[i])) exact.set(pixels[i], exact.size);
    }
    let indexes: Uint8Array;
    if (exact.size <= maxColors) {
        palette = [...exact.keys()];
        indexes = new Uint8Array(pixels.length);
        for (let i = 0; i < pixels.length; i += 1) indexes[i] = exact.get(pixels[i])!;
    } else {
        palette = buildPalette(histogram(pixels), maxColors);
        indexes = mapPixels(new Uint8ClampedArray(pixels.buffer), width, height, palette);
    }

    const depth = palette.length <= 2 ? 1 : palette.length <= 4 ? 2 : palette.length <= 16 ? 4 : 8;
    const stride = Math.ceil((width * depth) / 8);
    const raw = new Uint8Array((stride + 1) * height); // each row starts with filter type 0
    for (let y = 0; y < height; y += 1) {
        const start = y * (stride + 1) + 1;
        for (let x = 0; x < width; x += 1) {
            const bit = x * depth;
            raw[start + (bit >> 3)] |= indexes[y * width + x] << (8 - depth - (bit & 7));
        }
    }

    const header = new Uint8Array(13);
    const view = new DataView(header.buffer);
    view.setUint32(0, width);
    view.setUint32(4, height);
    header[8] = depth;
    header[9] = 3; // palette
    const colors = new Uint8Array(palette.flatMap((color) => [channel(color, 0), channel(color, 1), channel(color, 2)]));
    const alphas = palette.map((color) => channel(color, 3));
    return new Blob([
        new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        chunk('IHDR', header),
        chunk('PLTE', colors),
        ...(alphas.some((alpha) => alpha < 255) ? [chunk('tRNS', new Uint8Array(alphas))] : []),
        chunk('IDAT', await deflate(raw)),
        chunk('IEND', new Uint8Array(0)),
    ], { type: 'image/png' });
}
