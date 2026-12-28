export type RasterFormat = 'jpeg' | 'png' | 'webp' | 'avif';

/** A crop or a point on an image, in fractions of its width and height (0 to 1). */
export interface Rect {
    x: number;
    y: number;
    width: number;
    height: number;
}

export type Rotation = 0 | 90 | 180 | 270;

/** What the leading bytes of a file say it is, whatever its name claims. */
export type DetectedType =
    | 'image/jpeg' | 'image/png' | 'image/webp' | 'image/avif' | 'image/gif'
    | 'image/bmp' | 'image/heic' | 'image/svg+xml' | 'image/x-icon' | 'image/tiff';

/** One image on the bench. The file itself is never changed. */
export interface WorkItem {
    id: string;
    file: File;
    /** Type read from the bytes, falling back to the declared type. */
    type: string;
    /** Object URL of the file, owned by the workspace and revoked on removal. */
    url: string;
    /** A small copy for lists, so many large photos do not fill the memory. */
    thumb: string;
    width: number;
    height: number;
    /** True when the file holds several frames; only the first one can be processed. */
    animated: boolean;
    /** The file this item started as, when a result has replaced it. */
    original?: File;
    /** Identifies the file as it was given, so adding it again is noticed. */
    key: string;
    /** What had to be fixed before an SVG would draw properly. */
    repairs: string[];
}

export interface EncodeOperation {
    kind: 'encode';
    format: RasterFormat;
    /** 0 to 1. Ignored for PNG. */
    quality: number;
    /** Palette size for PNG; 0 keeps every colour. */
    colors?: number;
    /** Upper limit for the finished file. Quality, then size, is lowered to meet it. */
    maxBytes?: number;
    /** Colour behind transparent pixels when the format has no transparency. */
    background?: string;
    rotate?: Rotation;
    flip?: boolean;
    /** Applied after the rotation, in fractions of the rotated image. */
    crop?: Rect;
    /** Final pixel size. Omitted means the size of the crop. */
    width?: number;
    height?: number;
}

export interface FaviconOperation {
    kind: 'favicon';
    fit: 'contain' | 'cover';
    /** Fraction of the icon left empty on each side. */
    padding: number;
    /** Hex colour, or null for a transparent icon. */
    background: string | null;
}

export type WorkerOperation = EncodeOperation | FaviconOperation;

export interface OutputFile {
    blob: Blob;
    width: number;
    height: number;
    /** What the encoder had to do to reach the requested size limit. */
    quality?: number;
    colors?: number;
    scaledDown?: boolean;
}

export interface IconFile {
    blob: Blob;
    size: number;
    fileName: string;
}

export type WorkerResult =
    | { kind: 'encode'; output: OutputFile }
    | { kind: 'favicon'; icons: IconFile[] };

export type EncoderSupport = Record<RasterFormat, boolean>;

export type WorkerRequest =
    | { type: 'run'; jobId: number; file: Blob; operation: WorkerOperation }
    | { type: 'probe' };

export type WorkerResponse =
    | { type: 'done'; jobId: number; result: WorkerResult }
    | { type: 'failed'; jobId: number; message: string }
    | { type: 'support'; support: EncoderSupport };
