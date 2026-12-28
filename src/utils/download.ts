/** Saves a blob through the browser's own download flow. */
export function downloadBlob(blob: Blob, fileName: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    // Some browsers read the URL after the click returns, so revoking it
    // straight away can leave an empty or failed download.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** True on touch devices that can hand these files to another app, such as Photos or Mail. */
export function canShare(files: File[]): boolean {
    return files.length > 0 && typeof navigator.canShare === 'function'
        && window.matchMedia('(pointer: coarse)').matches && navigator.canShare({ files });
}

/** Copies an image to the clipboard as PNG, the one type every browser accepts there. */
export async function copyImage(blob: Blob): Promise<void> {
    const asPng = async () => {
        if (blob.type === 'image/png') return blob;
        const url = URL.createObjectURL(blob);
        try {
            const image = new Image();
            image.src = url;
            await image.decode();
            const canvas = document.createElement('canvas');
            canvas.width = image.naturalWidth;
            canvas.height = image.naturalHeight;
            canvas.getContext('2d')!.drawImage(image, 0, 0);
            return await new Promise<Blob>((resolve, reject) =>
                canvas.toBlob((png) => (png ? resolve(png) : reject(new Error('Copy failed'))), 'image/png'));
        } finally {
            URL.revokeObjectURL(url);
        }
    };
    // Safari needs the promise itself, created inside the click.
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': asPng() })]);
}
