/** Packs PNG images into one .ico file, which lets the reader pick the sharpest size. */
export async function createIco(images: { size: number; blob: Blob }[]): Promise<Blob> {
    const header = new Uint8Array(6 + images.length * 16);
    const view = new DataView(header.buffer);
    view.setUint16(2, 1, true); // icon
    view.setUint16(4, images.length, true);
    let offset = header.length;
    images.forEach(({ size, blob }, i) => {
        const at = 6 + i * 16;
        header[at] = size >= 256 ? 0 : size;
        header[at + 1] = size >= 256 ? 0 : size;
        view.setUint16(at + 4, 1, true); // planes
        view.setUint16(at + 6, 32, true); // bits per pixel
        view.setUint32(at + 8, blob.size, true);
        view.setUint32(at + 12, offset, true);
        offset += blob.size;
    });
    return new Blob([header, ...images.map((image) => image.blob)], { type: 'image/x-icon' });
}
