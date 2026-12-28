/**
 * Minification for SVG source.
 *
 * Path data is geometry, so every number is left exactly as authored, and
 * namespace declarations stay because dropping one breaks whatever refers to
 * it. Files whose whitespace, entities, or CDATA carry meaning are left alone
 * in those places: a smaller file that renders differently is not a saving.
 */
const XML_DECLARATION = /<\?xml[^>]*\?>\s*/i;
/** Allows for an internal subset, which Illustrator writes: <!DOCTYPE svg [ … ]>. */
const DOCTYPE = /<!DOCTYPE[^>[]*(?:\[[\s\S]*?\]\s*)?>\s*/i;
/** Regions copied through untouched. */
const VERBATIM = /<(text|style|script|foreignObject|title|desc)\b[\s\S]*?<\/\1\s*>|<!\[CDATA\[[\s\S]*?\]\]>/g;

export function minifySvg(source: string): string {
    const definesEntities = /<!ENTITY/i.test(source);
    let markup = source.replace(XML_DECLARATION, '');
    if (!definesEntities) markup = markup.replace(DOCTYPE, '');

    const kept: string[] = [];
    // Comments go first so that a commented-out tag cannot pair with a real one,
    // but a comment inside CDATA or a style block is content.
    markup = markup.replace(new RegExp(`${VERBATIM.source}|<!--[\\s\\S]*?-->`, 'g'), (match) => {
        if (match.startsWith('<!--')) return '';
        kept.push(match);
        return `\uE000${kept.length - 1}\uE001`;
    });

    return markup
        .replace(/\s+/g, ' ')
        .replace(/>\s+(?=[<\uE000])/g, '>')
        .replace(/\uE001\s+(?=[<\uE000])/g, '\uE001')
        .replace(/\senable-background="[^"]*"/g, '')
        .replace(kept.length === 0 ? /\sxml:space="[^"]*"/g : /$^/, '')
        .replace(/\uE000(\d+)\uE001/g, (_, index) => kept[Number(index)])
        .trim();
}

const EDITOR_NAMESPACE = /inkscape|sodipodi|ns\.adobe\.com|sketch|figma|purl\.org\/dc|creativecommons|rdf-syntax/i;

export interface SvgFindings {
    metadata: boolean;
    editorData: boolean;
    comments: boolean;
    scripts: boolean;
    remoteLinks: boolean;
}

function parse(source: string): Document {
    const doc = new DOMParser().parseFromString(source, 'image/svg+xml');
    if (doc.querySelector('parsererror') || doc.documentElement.localName !== 'svg') {
        throw new Error('This SVG is not valid XML, so it cannot be changed safely.');
    }
    return doc;
}

const isEditorNode = (node: Element | Attr) => EDITOR_NAMESPACE.test(node.namespaceURI ?? '');
const isRemote = (value: string) => /^\s*(?:https?:)?\/\//i.test(value);
const isHandler = (attribute: Attr) => /^on/i.test(attribute.localName);
const isLink = (attribute: Attr) => attribute.localName === 'href' || attribute.localName === 'src';
const isScriptUrl = (attribute: Attr) => isLink(attribute) && /^\s*javascript:/i.test(attribute.value);

export function inspectSvg(source: string): SvgFindings {
    const doc = parse(source);
    const elements = [doc.documentElement, ...doc.documentElement.querySelectorAll('*')];
    const attributes = elements.flatMap((element) => [...element.attributes]);
    return {
        metadata: elements.some((element) => element.localName === 'metadata'),
        editorData: elements.some(isEditorNode) || attributes.some(isEditorNode),
        comments: /<!--/.test(source),
        scripts: elements.some((element) => element.localName === 'script')
            || attributes.some((attribute) => isHandler(attribute) || isScriptUrl(attribute)),
        remoteLinks: elements.some((element) => element.localName !== 'a'
            && [...element.attributes].some((attribute) => isLink(attribute) && isRemote(attribute.value))),
    };
}

/** Removes metadata, editor data, scripts, and remote resources, then minifies. */
export function cleanSvg(source: string): string {
    const doc = parse(source);
    for (const element of [doc.documentElement, ...doc.documentElement.querySelectorAll('*')]) {
        const remote = element.localName !== 'a'
            && [...element.attributes].some((attribute) => isLink(attribute) && isRemote(attribute.value));
        if (element !== doc.documentElement
            && (['metadata', 'script'].includes(element.localName) || isEditorNode(element) || remote)) {
            element.remove();
            continue;
        }
        for (const attribute of [...element.attributes]) {
            if (isEditorNode(attribute) || isHandler(attribute) || isScriptUrl(attribute)) {
                element.removeAttributeNode(attribute);
            }
        }
    }
    return minifySvg(new XMLSerializer().serializeToString(doc));
}

/**
 * Draws an SVG to a PNG at the size it is needed, so enlarging one stays sharp.
 * This runs on the page because workers cannot decode SVG in every browser.
 */
export async function rasterizeSvg(file: Blob, width: number, height: number): Promise<Blob> {
    const doc = parse(await file.text());
    // Without a viewBox a new size would only change the canvas around the drawing, not the drawing.
    const own = (name: string) => Number(/^\s*([\d.]+)(?:px)?\s*$/.exec(doc.documentElement.getAttribute(name) ?? '')?.[1]);
    if (!doc.documentElement.hasAttribute('viewBox') && own('width') > 0 && own('height') > 0) {
        doc.documentElement.setAttribute('viewBox', `0 0 ${own('width')} ${own('height')}`);
    }
    // Without explicit dimensions Firefox draws nothing.
    doc.documentElement.setAttribute('width', String(width));
    doc.documentElement.setAttribute('height', String(height));
    const url = URL.createObjectURL(
        new Blob([new XMLSerializer().serializeToString(doc)], { type: 'image/svg+xml' }));
    try {
        const image = new Image();
        image.src = url;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('This browser could not open a drawing surface.');
        context.drawImage(image, 0, 0, width, height);
        return await new Promise((resolve, reject) => canvas.toBlob(
            (blob) => (blob ? resolve(blob) : reject(new Error('This SVG is too large to draw.'))), 'image/png'));
    } finally {
        URL.revokeObjectURL(url);
    }
}

/** The size an SVG asks for: its own dimensions, then its viewBox, then 512 square. */
export function svgSize(source: string): { width: number; height: number } {
    const root = parse(source).documentElement;
    const pixels = (name: string) => {
        const match = /^\s*([\d.]+)(px)?\s*$/.exec(root.getAttribute(name) ?? '');
        return match ? Number(match[1]) : 0;
    };
    const box = (root.getAttribute('viewBox') ?? '').trim().split(/[\s,]+/).map(Number);
    const [boxWidth, boxHeight] = box.length === 4 && box[2] > 0 && box[3] > 0 ? [box[2], box[3]] : [0, 0];
    let width = pixels('width');
    let height = pixels('height');
    if (!width && !height) [width, height] = [boxWidth || 512, boxHeight || 512];
    else if (!width) width = boxHeight ? height * (boxWidth / boxHeight) : height;
    else if (!height) height = boxWidth ? width * (boxHeight / boxWidth) : width;
    return { width: Math.max(1, Math.round(width)), height: Math.max(1, Math.round(height)) };
}
