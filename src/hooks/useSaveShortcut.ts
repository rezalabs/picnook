'use client';

import { useEffect } from 'react';

/** Ctrl+S or Cmd+S saves the result, not a copy of the web page. */
export function useSaveShortcut(save: (() => void) | null) {
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== 's') return;
            event.preventDefault();
            if (!event.repeat) save?.();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [save]);
}
