const TABLE = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n += 1) {
        let c = n;
        for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        table[n] = c >>> 0;
    }
    return table;
})();

export function crc32(bytes: Uint8Array): number {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i += 1) crc = TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Builds a ZIP file. Entries are stored rather than deflated, because image
 * formats are already compressed and a second pass would only cost time.
 */
export async function createZip(files: { name: string; blob: Blob }[], now = new Date()): Promise<Blob> {
    const parts: BlobPart[] = [];
    const directory: Uint8Array<ArrayBuffer>[] = [];
    const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    let offset = 0;

    for (const { name, blob } of files) {
        const path = new TextEncoder().encode(name);
        const crc = crc32(new Uint8Array(await blob.arrayBuffer()));

        // The fields the local and the central header share, in the same order.
        const shared = (view: DataView, at: number) => {
            view.setUint16(at, 20, true);
            view.setUint16(at + 2, 0x0800, true); // names are UTF-8
            view.setUint16(at + 4, 0, true); // stored
            view.setUint16(at + 6, time, true);
            view.setUint16(at + 8, date, true);
            view.setUint32(at + 10, crc, true);
            view.setUint32(at + 14, blob.size, true);
            view.setUint32(at + 18, blob.size, true);
            view.setUint16(at + 22, path.length, true);
        };

        const local = new Uint8Array(30 + path.length);
        const localView = new DataView(local.buffer);
        localView.setUint32(0, 0x04034b50, true);
        shared(localView, 4);
        local.set(path, 30);
        parts.push(local, blob);

        const central = new Uint8Array(46 + path.length);
        const centralView = new DataView(central.buffer);
        centralView.setUint32(0, 0x02014b50, true);
        centralView.setUint16(4, 20, true);
        shared(centralView, 6);
        centralView.setUint32(42, offset, true);
        central.set(path, 46);
        directory.push(central);

        offset += local.length + blob.size;
    }

    const directorySize = directory.reduce((sum, entry) => sum + entry.length, 0);
    const end = new Uint8Array(22);
    const view = new DataView(end.buffer);
    view.setUint32(0, 0x06054b50, true);
    view.setUint16(8, files.length, true);
    view.setUint16(10, files.length, true);
    view.setUint32(12, directorySize, true);
    view.setUint32(16, offset, true);
    return new Blob([...parts, ...directory, end], { type: 'application/zip' });
}
