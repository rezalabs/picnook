'use client';

import { useEffect, useState, type ReactNode, type RefObject } from 'react';
import { Download } from 'lucide-react';

/** On narrow screens, keeps saving within reach until the real button scrolls into view. */
export default function SaveBar({ anchor, summary, label = 'Save', secondary, disabled, onSave, children }: {
    anchor: RefObject<HTMLButtonElement | null>;
    summary: string;
    label?: string;
    secondary?: { label: string; disabled: boolean; onSave: () => void };
    disabled: boolean;
    onSave: () => void;
    /** Sits above the actions while saving is out of reach, such as the edited-image links. */
    children?: ReactNode;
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
        <div data-savebar className="fixed inset-x-0 bottom-0 z-40 flex flex-col gap-2 border-t border-rule bg-field px-4 py-3 lg:hidden">
            {children}
            <div className="flex items-center gap-2">
                <p className={secondary ? 'hidden min-w-0 flex-1 text-sm font-semibold sm:block' : 'min-w-0 flex-1 text-sm font-semibold'}>{summary}</p>
                <button
                    type="button"
                    className={`btn-primary min-w-0 ${secondary ? 'flex-1 px-2 sm:flex-none sm:px-3' : 'shrink-0'}`}
                    disabled={disabled}
                    onClick={onSave}
                >
                    {!secondary && <Download size={18} aria-hidden="true" />}
                    {label}
                </button>
                {secondary && (
                    <button
                        type="button"
                        className="btn min-w-0 flex-1 px-2 sm:flex-none sm:px-3"
                        disabled={secondary.disabled}
                        onClick={secondary.onSave}
                    >
                        {secondary.label}
                    </button>
                )}
            </div>
        </div>
    );
}
