'use client';

import { useEffect, useState, type RefObject } from 'react';
import { Download } from 'lucide-react';

/** On narrow screens, keeps saving within reach until the real button scrolls into view. */
export default function SaveBar({ anchor, summary, disabled, onSave }: {
    anchor: RefObject<HTMLButtonElement | null>;
    summary: string;
    disabled: boolean;
    onSave: () => void;
}) {
    const [below, setBelow] = useState(false);
    useEffect(() => {
        if (!anchor.current || typeof IntersectionObserver === 'undefined') return;
        // The tall top margin makes "not intersecting" mean one thing: still further down.
        const observer = new IntersectionObserver(([entry]) => setBelow(!entry.isIntersecting), { rootMargin: '100000px 0px 0px 0px' });
        observer.observe(anchor.current);
        return () => observer.disconnect();
    }, [anchor]);

    if (!below) return null;
    return (
        <div data-savebar className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t border-rule bg-field px-4 py-3 lg:hidden">
            <p className="min-w-0 flex-1 text-sm font-semibold">{summary}</p>
            <button type="button" className="btn-primary shrink-0" disabled={disabled} onClick={onSave}>
                <Download size={18} aria-hidden="true" /> Save
            </button>
        </div>
    );
}
