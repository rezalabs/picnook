/** Formats a byte count for reading, for example 1536 as "1.5 KB". */
export function formatBytes(bytes: number, decimals = 2): string {
    if (!Number.isFinite(bytes) || bytes < 1) return '0 Bytes';
    const units = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    let index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    let value = Number((bytes / 1024 ** index).toFixed(Math.max(0, decimals)));
    // Rounding can reach the next unit: 1,048,575 bytes is 1 MB, not 1024 KB.
    if (value >= 1024 && index < units.length - 1) {
        value = Number((value / 1024).toFixed(Math.max(0, decimals)));
        index += 1;
    }
    return `${value} ${units[index]}`;
}

/** Describes how a size changed, as a short label and as the start of a sentence. */
export function formatChange(before: number, after: number) {
    const percent = before > 0 ? ((after - before) / before) * 100 : 0;
    const size = Math.abs(percent) >= 10 ? Math.abs(percent).toFixed(0) : Math.abs(percent).toFixed(1);
    if (Number(size) === 0) return { grew: false, label: 'Same size', sentence: 'Same size as before,' };
    return percent > 0
        ? { grew: true, label: `+${size}%`, sentence: `${size}% larger than` }
        : { grew: false, label: `−${size}%`, sentence: `${size}% smaller than` };
}
