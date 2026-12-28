import type { DetectedType, RasterFormat } from '../types/image';

const ascii = (bytes: Uint8Array, start: number, length: number) =>
    String.fromCharCode(...bytes.subarray(start, start + length));

/** Reads the real type of an image from its bytes. Returns null when nothing matches. */
export function detectType(bytes: Uint8Array): DetectedType | null {
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
    if (bytes[0] === 0x89 && ascii(bytes, 1, 3) === 'PNG') return 'image/png';
    // RIFF also wraps audio and video, so the code at offset 8 decides.
    if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') return 'image/webp';
    if (ascii(bytes, 0, 4) === 'GIF8') return 'image/gif';
    if (ascii(bytes, 0, 2) === 'BM') return 'image/bmp';
    if (bytes[0] === 0 && bytes[1] === 0 && bytes[2] === 1 && bytes[3] === 0) return 'image/x-icon';
    if (ascii(bytes, 0, 4) === 'II*\0' || ascii(bytes, 0, 4) === 'MM\0*') return 'image/tiff';
    if (ascii(bytes, 4, 4) === 'ftyp') {
        // The major brand can be generic (mif1), so compatible brands count too.
        const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        const boxEnd = Math.min(view.getUint32(0), bytes.length, 128);
        const brands = ascii(bytes, 8, Math.max(0, boxEnd - 8));
        if (/avif|avis/.test(brands)) return 'image/avif';
        if (/heic|heix|hevc|heim|heis|mif1|msf1/.test(brands)) return 'image/heic';
    }
    const head = new TextDecoder().decode(bytes.subarray(0, 4096)).replace(/^\uFEFF/, '').trimStart();
    if (/^(?:<\?xml|<!DOCTYPE svg|<!--|<svg)/i.test(head) && /<svg[\s>]/i.test(head)) return 'image/svg+xml';
    return null;
}

/** True for GIF, WebP, and PNG files that hold more than one frame. */
export function isAnimated(bytes: Uint8Array, type: string): boolean {
    if (type === 'image/gif') {
        // Each frame carries a graphic control extension: 21 F9 04 … 00.
        let frames = 0;
        for (let i = 0; i + 7 < bytes.length; i += 1) {
            if (bytes[i] === 0x21 && bytes[i + 1] === 0xf9 && bytes[i + 2] === 4 && bytes[i + 7] === 0) {
                frames += 1;
                if (frames > 1) return true;
            }
        }
        return false;
    }
    if (type === 'image/webp') return ascii(bytes, 12, 4) === 'VP8X' && (bytes[20] & 0x02) !== 0;
    // The animation chunk of a PNG has to come before its pixel data.
    if (type === 'image/png') {
        const head = ascii(bytes, 0, Math.min(bytes.length, 4096));
        const animation = head.indexOf('acTL');
        const pixels = head.indexOf('IDAT');
        return animation > 0 && (pixels < 0 || animation < pixels);
    }
    return false;
}

const EXTENSION: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/avif': 'avif',
    'image/gif': 'gif',
    'image/bmp': 'bmp',
    'image/heic': 'heic',
    'image/tiff': 'tiff',
    'image/svg+xml': 'svg',
    'image/x-icon': 'ico',
};

export const extensionFor = (type: string) => EXTENSION[type] ?? 'img';

const LABEL: Record<string, string> = {
    'image/jpeg': 'JPEG',
    'image/webp': 'WebP',
    'image/svg+xml': 'SVG',
    'image/x-icon': 'ICO',
};

export const labelFor = (type: string) =>
    LABEL[type] ?? (EXTENSION[type] ? EXTENSION[type].toUpperCase() : 'Unknown');

export const FORMAT_LABEL: Record<RasterFormat, string> = { jpeg: 'JPEG', png: 'PNG', webp: 'WebP', avif: 'AVIF' };

/**
 * The format an edited image is saved in when no other was asked for: its own
 * where this browser can write it, otherwise one that keeps transparency.
 */
export function ownFormat(type: string, canWrite: (format: RasterFormat) => boolean): RasterFormat {
    if (type === 'image/jpeg') return 'jpeg';
    if (type === 'image/webp') return canWrite('webp') ? 'webp' : 'png';
    if (type === 'image/avif') return canWrite('avif') ? 'avif' : canWrite('webp') ? 'webp' : 'png';
    return 'png';
}

/** Swaps the extension for the one that matches the bytes, with an optional suffix. */
export function outputName(name: string, type: string, suffix = ''): string {
    const dot = name.lastIndexOf('.');
    const stem = dot > 0 ? name.slice(0, dot) : name;
    return `${stem}${suffix}.${extensionFor(type)}`;
}

/** Makes every name in a list distinct, so files from two folders can share a ZIP. */
export function uniqueNames(names: string[]): string[] {
    const used = new Set<string>();
    return names.map((name) => {
        const dot = name.lastIndexOf('.');
        const stem = dot > 0 ? name.slice(0, dot) : name;
        const extension = dot > 0 ? name.slice(dot) : '';
        let candidate = name;
        for (let n = 2; used.has(candidate.toLowerCase()); n += 1) candidate = `${stem}-${n}${extension}`;
        used.add(candidate.toLowerCase());
        return candidate;
    });
}
