import type { Rect, Rotation } from '../types/image';

export interface Size { width: number; height: number }

/** Browsers stop drawing past these limits, some by returning an empty image. */
export const MAX_EDGE = 16384;
const MAX_PIXELS = 100_000_000;

export const FULL: Rect = { x: 0, y: 0, width: 1, height: 1 };
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export const rotatedSize = ({ width, height }: Size, rotate: Rotation = 0): Size =>
    (rotate % 180 === 0 ? { width, height } : { width: height, height: width });

/** The largest centred crop with the given proportions. */
export function centredCrop(image: Size, ratio: number): Rect {
    const own = image.width / image.height;
    const width = ratio >= own ? 1 : ratio / own;
    const height = ratio >= own ? own / ratio : 1;
    return { x: (1 - width) / 2, y: (1 - height) / 2, width, height };
}

/** Turns a fractional crop into whole pixels that lie inside the image. */
export function cropPixels(image: Size, crop: Rect = FULL): Rect {
    const x = clamp(Math.round(crop.x * image.width), 0, image.width - 1);
    const y = clamp(Math.round(crop.y * image.height), 0, image.height - 1);
    return {
        x,
        y,
        width: clamp(Math.round(crop.width * image.width), 1, image.width - x),
        height: clamp(Math.round(crop.height * image.height), 1, image.height - y),
    };
}

export function moveCrop(crop: Rect, dx: number, dy: number): Rect {
    return { ...crop, x: clamp(crop.x + dx, 0, 1 - crop.width), y: clamp(crop.y + dy, 0, 1 - crop.height) };
}

export type Corner = 'nw' | 'ne' | 'sw' | 'se';

/**
 * Drags one corner to a point while the opposite one stays put. A ratio, given
 * in pixels, keeps the proportions; `image` converts it to fractions.
 */
export function dragCorner(crop: Rect, corner: Corner, x: number, y: number, image: Size, ratio?: number): Rect {
    const left = corner.endsWith('w');
    const top = corner.startsWith('n');
    const anchorX = left ? crop.x + crop.width : crop.x;
    const anchorY = top ? crop.y + crop.height : crop.y;
    const roomX = left ? anchorX : 1 - anchorX;
    const roomY = top ? anchorY : 1 - anchorY;
    const minWidth = Math.min(roomX, Math.max(8 / image.width, 0.01));
    const minHeight = Math.min(roomY, Math.max(8 / image.height, 0.01));

    let width = clamp(left ? anchorX - x : x - anchorX, minWidth, roomX);
    let height = clamp(top ? anchorY - y : y - anchorY, minHeight, roomY);
    if (ratio) {
        const fraction = ratio * (image.height / image.width); // width for each unit of height
        width = Math.min(Math.max(width, height * fraction), roomX, roomY * fraction);
        height = width / fraction;
    }
    return { x: left ? anchorX - width : anchorX, y: top ? anchorY - height : anchorY, width, height };
}

/** Scales a size down to fit a box. An image that already fits is left alone. */
export function fitWithin(size: Size, maxWidth: number, maxHeight: number): Size {
    const scale = Math.min(1, maxWidth / size.width, maxHeight / size.height);
    return { width: Math.max(1, Math.round(size.width * scale)), height: Math.max(1, Math.round(size.height * scale)) };
}

/** Says what is wrong with an output size, or returns null when it can be made. */
export function sizeProblem({ width, height }: Size): string | null {
    if (!(width >= 1 && height >= 1)) return 'Enter a width and height of at least 1 px.';
    if (width > MAX_EDGE || height > MAX_EDGE) return `Browsers cannot draw images wider or taller than ${MAX_EDGE.toLocaleString('en-US')} px.`;
    if (width * height > MAX_PIXELS) return 'That is over 100 megapixels, more than a browser can draw reliably.';
    return null;
}
