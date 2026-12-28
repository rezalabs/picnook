/**
 * Finding SVG code in pasted text, and repairing code that will not draw.
 *
 * Code copied out of a chat often arrives wrapped in prose and fences, with a
 * missing namespace, a bare ampersand, or cut off halfway. A healthy file is
 * returned exactly as it was.
 */
const SVG_NS = 'http://www.w3.org/2000/svg';
const XLINK_NS = 'http://www.w3.org/1999/xlink';

/** Comments and CDATA are matched so that tags written inside them are passed over. */
const TOKEN = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<svg(?=[\s/>])(?:[^<>"']|"[^"]*"|'[^']*')*>|<\/svg\s*>/gi;

/** Every outermost <svg> element in a piece of text. One that never closes comes back as far as it goes. */
export function extractSvgs(text: string): string[] {
    const open: number[] = [];
    let found: { start: number; end: number }[] = [];
    for (const match of text.matchAll(TOKEN)) {
        const tag = match[0];
        const start = match.index;
        const end = start + tag.length;
        if (tag.startsWith('<!')) continue;
        if (tag.startsWith('</')) {
            const from = open.pop();
            // A pair swallows any pairs nested inside it.
            if (from !== undefined) found = [...found.filter((pair) => pair.start < from), { start: from, end }];
        } else if (tag.endsWith('/>')) {
            if (open.length === 0) found.push({ start, end });
        } else {
            open.push(start);
        }
    }
    const results = found.map(({ start, end }) => text.slice(start, end));
    // An opening tag with no end is either a mention in the prose ("use the <svg> tag"),
    // which comes before the real code, or code that was cut off, which comes after it.
    const after = found.length > 0 ? found[found.length - 1].end : 0;
    const cut = open.find((start) => start >= after && /^<svg\s+[\w:-]+\s*=/i.test(text.slice(start)));
    if (cut !== undefined) results.push(text.slice(cut).replace(/\s*```[\s\S]*$/, ''));
    return results;
}

function read(source: string): Element | null {
    const doc = new DOMParser().parseFromString(source, 'image/svg+xml');
    const root = doc.documentElement;
    return doc.querySelector('parsererror') || root.localName !== 'svg' ? null : root;
}

/** Sets attributes on the opening tag of the root element. */
const addToRoot = (source: string, attributes: string) => source.replace(/<svg(?=[\s/>])/i, `<svg ${attributes}`);
const rootTag = (source: string) => /<svg(?=[\s/>])(?:[^<>"']|"[^"]*"|'[^']*')*>/i.exec(source)?.[0] ?? '';

/** The browser's forgiving reading of inline SVG, written back out as strict XML. */
function rebuild(source: string): string | null {
    const svg = new DOMParser().parseFromString(source, 'text/html').querySelector('svg');
    if (!svg) return null;
    for (const element of [svg, ...svg.querySelectorAll('*')]) {
        for (const attribute of [...element.attributes]) {
            // A prefix nobody declared, such as an editor's own, would make the XML invalid again.
            if (!attribute.namespaceURI && attribute.name.includes(':')) element.removeAttributeNode(attribute);
        }
    }
    const result = new XMLSerializer().serializeToString(svg);
    return read(result) ? result : null;
}

export interface Repaired {
    source: string;
    /** What was changed, in words for the person. Empty when nothing was. */
    fixes: string[];
}

export function repairSvg(text: string, { addViewBox = false } = {}): Repaired {
    const fixes: string[] = [];
    let source = text.replace(/^\uFEFF/, '');

    if (!read(source)) {
        // Surrounding prose or code fences go first. A real XML prologue is left alone.
        const [first] = extractSvgs(source);
        if (!first) throw new Error('No SVG code was found.');
        if (/^\s*```/.test(source) || !/^\s*<[?!s]/i.test(source)) {
            source = first;
            fixes.push('Removed the text around the code.');
        }
    }

    const tag = rootTag(source);
    if (tag && !/\sxmlns\s*=/.test(tag)) {
        source = addToRoot(source, `xmlns="${SVG_NS}"`);
        fixes.push('Added the missing SVG namespace.');
    }
    if (/\sxlink:\w+\s*=/.test(source) && !source.includes('xmlns:xlink')) {
        source = addToRoot(source, `xmlns:xlink="${XLINK_NS}"`);
        fixes.push('Added the missing link namespace.');
    }

    if (!read(source)) {
        const escaped = source
            .replace(/&nbsp;/g, '&#160;')
            .replace(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[\da-f]+);)/gi, '&amp;');
        if (read(escaped)) {
            source = escaped;
            fixes.push('Fixed a character that XML does not allow as written.');
        } else {
            const cut = !/<\/svg\s*>\s*$/i.test(source.trim()) && !/\/>\s*$/.test(rootTag(source));
            const rebuilt = rebuild(source);
            if (!rebuilt) throw new Error('The SVG code is too broken to draw.');
            source = rebuilt;
            fixes.push(cut
                ? 'The code was cut off, so part of the drawing may be missing.'
                : 'Rebuilt code that had errors. Check that it looks as intended.');
        }
    }

    const root = read(source)!;
    if (addViewBox && !root.hasAttribute('viewBox')) {
        const size = (name: string) => Number(/^\s*([\d.]+)(?:px)?\s*$/.exec(root.getAttribute(name) ?? '')?.[1]);
        const width = size('width');
        const height = size('height');
        if (width > 0 && height > 0) {
            source = addToRoot(source, `viewBox="0 0 ${width} ${height}"`);
            fixes.push('Added a viewBox, so it scales properly.');
        }
    }
    return { source, fixes };
}

/** What a drawing is made of, for comparing one with another. */
export function countShapes(source: string): number {
    const root = read(source);
    return root ? root.querySelectorAll('path, rect, circle, ellipse, line, polyline, polygon, text, use').length : 0;
}

const pasted = new WeakSet<File>();
let drawings = 0;

/** Turns pasted text into files, one for each drawing in it. */
export function svgFiles(text: string, name = ''): File[] {
    const stem = name.trim().replace(/\.svg$/i, '').replace(/[\\/:*?"<>|]+/g, '-');
    const found = extractSvgs(text);
    return found.map((code, i) => {
        const label = stem ? (found.length > 1 ? `${stem}-${i + 1}` : stem) : `drawing-${drawings += 1}`;
        const file = new File([code], `${label}.svg`, { type: 'image/svg+xml' });
        pasted.add(file);
        return file;
    });
}

export const wasPasted = (file: File) => pasted.has(file);
