/** Reads the files in a drop, including everything inside dropped folders. */
export async function collectFiles(transfer: DataTransfer): Promise<File[]> {
    const plain = [...transfer.files];
    // Entries have to be taken before the first await; the browser empties the list after the event.
    const entries = [...transfer.items].map((item) => item.webkitGetAsEntry?.()).filter((entry) => !!entry);
    if (!entries.some((entry) => entry.isDirectory)) return plain;

    const files: File[] = [];
    const visit = async (entry: FileSystemEntry): Promise<void> => {
        if (entry.isFile) {
            const file = await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject));
            // Folders hold other things too. Those are skipped quietly, since nobody chose them one by one.
            if (file.type.startsWith('image/') || /\.(avif|heic|heif|webp|svg)$/i.test(file.name)) files.push(file);
            return;
        }
        const reader = (entry as FileSystemDirectoryEntry).createReader();
        for (;;) {
            const batch = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
            if (batch.length === 0) return;
            for (const child of batch) await visit(child);
        }
    };
    for (const entry of entries) await visit(entry);
    return files;
}
