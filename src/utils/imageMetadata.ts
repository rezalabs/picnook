/**
 * Reads and removes the hidden data in JPEG, PNG, and WebP files.
 *
 * Every function works on the container: it walks the file's own segments or
 * chunks, so a finding means the data is really there, and removing it leaves
 * the compressed pixels byte for byte as they were.
 */

type FindingKind =
    | 'location' | 'person' | 'device' | 'time' | 'software' | 'thumbnail'
    | 'xmp' | 'iptc' | 'text' | 'credentials' | 'trailing' | 'exif' | 'other';

export interface Finding {
    kind: FindingKind;
    label: string;
    value: string;
}

export interface MetadataReport {
    findings: Finding[];
    /** EXIF orientation, 1 to 8. Anything but 1 means viewers turn the image. */
    orientation: number;
    /** Decimal degrees, when the file holds a GPS position. */
    position?: { latitude: number; longitude: number };
}

interface Exif {
    findings: Finding[];
    orientation: number;
    position?: MetadataReport['position'];
}

interface Block {
    /** Start and end of the whole block, header included. */
    start: number;
    end: number;
    /** Start and end of what the block carries. */
    bodyStart: number;
    bodyEnd: number;
    name: string;
}

const text = (bytes: Uint8Array, start: number, end: number) => {
    let out = '';
    for (let i = start; i < end && i < bytes.length; i += 1) out += String.fromCharCode(bytes[i]);
    return out;
};
const viewOf = (bytes: Uint8Array) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
const readable = (value: string) => value.replace(/[\0-\x1f\x7f]+/g, ' ').trim();
const shorten = (value: string) => (value.length > 120 ? `${value.slice(0, 117)}…` : value);

/* ─── EXIF ─────────────────────────────────────────────────────────────── */

function parseTiff(bytes: Uint8Array): Exif {
    const result: Exif = { findings: [], orientation: 1 };
    const view = viewOf(bytes);
    const order = text(bytes, 0, 2);
    if (order !== 'II' && order !== 'MM') return result;
    const little = order === 'II';
    const SIZES = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8];

    type Entry = { type: number; count: number; at: number };
    const readDirectory = (offset: number) => {
        const entries = new Map<number, Entry>();
        if (offset < 8 || offset + 2 > bytes.length) return { entries, next: 0 };
        const count = view.getUint16(offset, little);
        let at = offset + 2;
        for (let i = 0; i < count && at + 12 <= bytes.length; i += 1, at += 12) {
            const type = view.getUint16(at + 2, little);
            const amount = view.getUint32(at + 4, little);
            const size = (SIZES[type] ?? 0) * amount;
            const valueAt = size > 4 ? view.getUint32(at + 8, little) : at + 8;
            if (size > 0 && valueAt + size <= bytes.length) {
                entries.set(view.getUint16(at, little), { type, count: amount, at: valueAt });
            }
        }
        return { entries, next: at + 4 <= bytes.length ? view.getUint32(at, little) : 0 };
    };
    const string = (entry?: Entry) => (entry ? readable(text(bytes, entry.at, entry.at + entry.count)) : '');
    const number = (entry?: Entry) => {
        if (!entry) return 0;
        return entry.type === 3 ? view.getUint16(entry.at, little) : view.getUint32(entry.at, little);
    };
    const add = (kind: FindingKind, label: string, value: string) => {
        if (value) result.findings.push({ kind, label, value: shorten(value) });
    };

    const main = readDirectory(view.getUint32(4, little));
    const camera = readDirectory(number(main.entries.get(0x8769))).entries;
    const gps = readDirectory(number(main.entries.get(0x8825))).entries;

    const orientation = number(main.entries.get(0x0112));
    if (orientation >= 1 && orientation <= 8) result.orientation = orientation;

    const degrees = (value?: Entry, reference?: Entry) => {
        if (!value || value.count < 3 || value.type !== 5) return NaN;
        const part = (i: number) => {
            const denominator = view.getUint32(value.at + i * 8 + 4, little);
            return denominator ? view.getUint32(value.at + i * 8, little) / denominator : 0;
        };
        const total = part(0) + part(1) / 60 + part(2) / 3600;
        return /[SW]/i.test(string(reference)) ? -total : total;
    };
    const latitude = degrees(gps.get(2), gps.get(1));
    const longitude = degrees(gps.get(4), gps.get(3));
    if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
        result.position = { latitude, longitude };
        add('location', 'Location', `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`);
    } else if (gps.size > 0) {
        add('location', 'Location data', 'GPS fields without a full position');
    }

    add('person', 'Artist', string(main.entries.get(0x013b)));
    add('person', 'Copyright', string(main.entries.get(0x8298)));
    add('person', 'Camera owner', string(camera.get(0xa430)));
    add('device', 'Camera', [string(main.entries.get(0x010f)), string(main.entries.get(0x0110))].filter(Boolean).join(' '));
    add('device', 'Lens', string(camera.get(0xa434)));
    add('device', 'Serial number', string(camera.get(0xa431)));
    add('time', 'Taken', (string(camera.get(0x9003)) || string(main.entries.get(0x0132))).replace(/^(\d{4}):(\d\d):/, '$1-$2-'));
    add('software', 'Software', string(main.entries.get(0x0131)));
    add('text', 'Description', string(main.entries.get(0x010e)));
    if (main.next && readDirectory(main.next).entries.has(0x0201)) {
        add('thumbnail', 'Embedded thumbnail', 'A small copy that can show the picture before it was cropped');
    }
    // An orientation on its own identifies nobody, so it is not reported.
    const onlyOrientation = [...main.entries.keys()].every((tag) => tag === 0x0112);
    if (result.findings.length === 0 && !onlyOrientation) {
        add('exif', 'Camera data', 'EXIF fields with technical settings');
    }
    return result;
}

/** The smallest EXIF block there is: one entry that says which way is up. */
function orientationTiff(orientation: number): Uint8Array {
    const bytes = new Uint8Array(26);
    const view = viewOf(bytes);
    bytes.set([0x49, 0x49, 0x2a, 0x00]);
    view.setUint32(4, 8, true);
    view.setUint16(8, 1, true);
    view.setUint16(10, 0x0112, true);
    view.setUint16(12, 3, true);
    view.setUint32(14, 1, true);
    view.setUint16(18, orientation, true);
    return bytes;
}

/* ─── Containers ───────────────────────────────────────────────────────── */

const damaged = () => new Error('This file is damaged, so its hidden data cannot be read reliably.');

/** Splits a JPEG into marker segments. A scan's compressed data belongs to its SOS block. */
function jpegBlocks(bytes: Uint8Array): Block[] {
    const view = viewOf(bytes);
    const blocks: Block[] = [{ start: 0, end: 2, bodyStart: 2, bodyEnd: 2, name: 'SOI' }];
    let at = 2;
    while (at < bytes.length) {
        if (bytes[at] !== 0xff) throw damaged();
        const start = at;
        while (bytes[at + 1] === 0xff) at += 1; // fill bytes
        const marker = bytes[at + 1];
        if (marker === undefined) throw damaged();
        if (marker === 0xd9) {
            blocks.push({ start, end: at + 2, bodyStart: at + 2, bodyEnd: at + 2, name: 'EOI' });
            if (at + 2 < bytes.length) {
                blocks.push({ start: at + 2, end: bytes.length, bodyStart: at + 2, bodyEnd: bytes.length, name: 'trailing' });
            }
            return blocks;
        }
        if (at + 4 > bytes.length) throw damaged();
        const bodyStart = at + 4;
        const bodyEnd = at + 2 + view.getUint16(at + 2);
        if (bodyEnd > bytes.length || bodyEnd < bodyStart) throw damaged();
        let end = bodyEnd;
        if (marker === 0xda) {
            // Inside a scan, FF is data when 00 or a restart marker follows it.
            while (end < bytes.length
                && !(bytes[end] === 0xff && bytes[end + 1] !== 0 && !(bytes[end + 1] >= 0xd0 && bytes[end + 1] <= 0xd7))) {
                end += 1;
            }
        }
        const name = marker >= 0xe0 && marker <= 0xef ? `APP${marker - 0xe0}`
            : marker === 0xfe ? 'COM' : marker === 0xda ? 'SOS' : `M${marker.toString(16)}`;
        blocks.push({ start, end, bodyStart, bodyEnd, name });
        at = end;
    }
    return blocks; // the end marker is missing, which decoders accept
}

function pngBlocks(bytes: Uint8Array): Block[] {
    const view = viewOf(bytes);
    const blocks: Block[] = [{ start: 0, end: 8, bodyStart: 8, bodyEnd: 8, name: 'signature' }];
    let at = 8;
    while (at + 12 <= bytes.length) {
        const length = view.getUint32(at);
        const end = at + 12 + length;
        if (end > bytes.length) throw damaged();
        const name = text(bytes, at + 4, at + 8);
        blocks.push({ start: at, end, bodyStart: at + 8, bodyEnd: end - 4, name });
        at = end;
        if (name === 'IEND') break;
    }
    if (at < bytes.length) blocks.push({ start: at, end: bytes.length, bodyStart: at, bodyEnd: bytes.length, name: 'trailing' });
    return blocks;
}

function webpBlocks(bytes: Uint8Array): Block[] {
    const view = viewOf(bytes);
    const blocks: Block[] = [{ start: 0, end: 12, bodyStart: 12, bodyEnd: 12, name: 'RIFF' }];
    const limit = Math.min(bytes.length, view.getUint32(4, true) + 8);
    let at = 12;
    while (at + 8 <= limit) {
        const length = view.getUint32(at + 4, true);
        const bodyEnd = at + 8 + length;
        if (bodyEnd > bytes.length) throw damaged();
        const end = Math.min(bodyEnd + (length % 2), bytes.length);
        blocks.push({ start: at, end, bodyStart: at + 8, bodyEnd, name: text(bytes, at, at + 4) });
        at = end;
    }
    if (at < bytes.length) blocks.push({ start: at, end: bytes.length, bodyStart: at, bodyEnd: bytes.length, name: 'trailing' });
    return blocks;
}

const EXIF_PREFIX = 'Exif\0\0';
const hasExifPrefix = (bytes: Uint8Array, at: number) => text(bytes, at, at + 6) === EXIF_PREFIX;

/** What a block means, or null when the image needs it to look right. */
function classify(bytes: Uint8Array, type: string, block: Block): Finding | 'exif' | null {
    const found = (kind: FindingKind, label: string, value: string): Finding => ({ kind, label, value });
    const size = `${(block.end - block.start).toLocaleString('en-US')} bytes`;
    const { name, bodyStart, bodyEnd } = block;

    if (name === 'trailing') {
        return found('trailing', 'Data after the image', `${size}, which can be a video clip or another file`);
    }
    if (type === 'image/jpeg') {
        const start = text(bytes, bodyStart, Math.min(bodyEnd, bodyStart + 32));
        if (name === 'COM') return found('text', 'Comment', shorten(readable(text(bytes, bodyStart, bodyEnd))) || size);
        if (!name.startsWith('APP')) return null;
        if (name === 'APP0' || name === 'APP14') return null; // JFIF and Adobe describe the colours
        if (name === 'APP2' && start.startsWith('ICC_PROFILE')) return null;
        if (name === 'APP1' && start.startsWith(EXIF_PREFIX)) return 'exif';
        if (name === 'APP1' && start.startsWith('http://ns.adobe.com/')) return found('xmp', 'Editing history', `XMP, ${size}`);
        if (name === 'APP13') return found('iptc', 'Caption and credit fields', `IPTC, ${size}`);
        if (name === 'APP11') return found('credentials', 'Content credentials', `Where the image came from, ${size}`);
        return found('other', 'Maker data', `${name}, ${size}`);
    }
    if (type === 'image/png') {
        if (name === 'eXIf') return 'exif';
        if (name === 'tIME') return found('time', 'Last modified', 'A timestamp');
        if (name === 'caBX') return found('credentials', 'Content credentials', `Where the image came from, ${size}`);
        if (['tEXt', 'zTXt', 'iTXt'].includes(name)) {
            const body = text(bytes, bodyStart, bodyEnd);
            const split = body.indexOf('\0');
            const key = readable(body.slice(0, split));
            if (key === 'XML:com.adobe.xmp') return found('xmp', 'Editing history', `XMP, ${size}`);
            const value = name === 'tEXt' ? shorten(readable(body.slice(split + 1))) : size;
            return found(/author|artist|creator/i.test(key) ? 'person' : 'text', key || 'Text', value || size);
        }
        const needed = ['signature', 'IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'cHRM', 'sRGB', 'iCCP', 'cICP',
            'mDCV', 'cLLI', 'sBIT', 'bKGD', 'hIST', 'sPLT', 'pHYs', 'acTL', 'fcTL', 'fdAT'];
        return needed.includes(name) ? null : found('other', 'Private data', `${readable(name)}, ${size}`);
    }
    if (name === 'EXIF') return 'exif';
    if (name === 'XMP ') return found('xmp', 'Editing history', `XMP, ${size}`);
    return ['RIFF', 'VP8X', 'VP8 ', 'VP8L', 'ALPH', 'ANIM', 'ANMF', 'ICCP'].includes(name)
        ? null : found('other', 'Private data', `${readable(name)}, ${size}`);
}

const BLOCKS: Record<string, (bytes: Uint8Array) => Block[]> = {
    'image/jpeg': jpegBlocks,
    'image/png': pngBlocks,
    'image/webp': webpBlocks,
};

/** True when hidden data can be removed without touching the pixels. */
export const canStrip = (type: string) => type in BLOCKS;

export function inspectMetadata(bytes: Uint8Array, type: string): MetadataReport {
    const report: MetadataReport = { findings: [], orientation: 1 };
    for (const block of BLOCKS[type](bytes)) {
        const finding = classify(bytes, type, block);
        if (finding === 'exif') {
            const at = block.bodyStart + (hasExifPrefix(bytes, block.bodyStart) ? 6 : 0);
            const exif = parseTiff(bytes.subarray(at, block.bodyEnd));
            report.findings.push(...exif.findings);
            report.orientation = exif.orientation;
            report.position ??= exif.position;
        } else if (finding) {
            report.findings.push(finding);
        }
    }
    const order: FindingKind[] = ['location', 'person', 'device', 'time', 'thumbnail', 'trailing'];
    const rank = (kind: FindingKind) => (order.includes(kind) ? order.indexOf(kind) : order.length);
    report.findings.sort((a, b) => rank(a.kind) - rank(b.kind));
    return report;
}

function pngChunk(name: string, body: Uint8Array, crc32: (bytes: Uint8Array) => number): Uint8Array {
    const chunk = new Uint8Array(12 + body.length);
    const view = viewOf(chunk);
    view.setUint32(0, body.length);
    for (let i = 0; i < 4; i += 1) chunk[4 + i] = name.charCodeAt(i);
    chunk.set(body, 8);
    view.setUint32(8 + body.length, crc32(chunk.subarray(4, 8 + body.length)));
    return chunk;
}

/**
 * Returns the file without its hidden data. The pixels are copied, not
 * re-encoded. A photo that relies on its orientation tag keeps that one tag,
 * because without it the picture would come out sideways.
 */
export function stripMetadata(bytes: Uint8Array, type: string, crc32: (bytes: Uint8Array) => number): Uint8Array<ArrayBuffer> {
    const { orientation } = inspectMetadata(bytes, type);
    const turned = orientation !== 1;
    const parts: Uint8Array[] = [];

    for (const block of BLOCKS[type](bytes)) {
        if (classify(bytes, type, block) === null) {
            const part = bytes.slice(block.start, block.end);
            // The WebP header announces which optional chunks follow.
            if (block.name === 'VP8X') part[8] = (part[8] & ~0x0c) | (turned ? 0x08 : 0);
            parts.push(part);
        }
        const tiff = turned ? orientationTiff(orientation) : null;
        if (tiff && block.name === 'SOI') {
            const segment = new Uint8Array(10 + tiff.length);
            viewOf(segment).setUint32(0, 0xffe10000 + 8 + tiff.length);
            for (let i = 0; i < 6; i += 1) segment[4 + i] = EXIF_PREFIX.charCodeAt(i);
            segment.set(tiff, 10);
            parts.push(segment);
        }
        if (tiff && block.name === 'IHDR') parts.push(pngChunk('eXIf', tiff, crc32));
    }
    if (turned && type === 'image/webp') {
        const tiff = orientationTiff(orientation);
        const chunk = new Uint8Array(8 + tiff.length);
        chunk.set([0x45, 0x58, 0x49, 0x46]);
        viewOf(chunk).setUint32(4, tiff.length, true);
        chunk.set(tiff, 8);
        parts.push(chunk);
    }

    const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
    let at = 0;
    for (const part of parts) {
        out.set(part, at);
        at += part.length;
    }
    if (type === 'image/webp') viewOf(out).setUint32(4, out.length - 8, true);
    return out;
}
