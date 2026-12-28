'use client';

import { useEffect, useState } from 'react';

/** An object URL for a blob, revoked when the blob changes or the component goes away. */
export function useObjectUrl(blob: Blob | undefined): string | null {
    const [entry, setEntry] = useState<{ blob: Blob; url: string } | null>(null);
    useEffect(() => {
        if (!blob) {
            setEntry(null);
            return;
        }
        const url = URL.createObjectURL(blob);
        setEntry({ blob, url });
        return () => URL.revokeObjectURL(url);
    }, [blob]);
    return entry && entry.blob === blob ? entry.url : null;
}
