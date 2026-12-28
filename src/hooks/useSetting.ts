'use client';

import { useCallback, useSyncExternalStore } from 'react';

const PREFIX = 'picnook:';
/** Kept for this visit only: things that belong to open images, such as crops. */
const VISIT = 'visit.';

const values = new Map<string, unknown>();
const defaults = new Map<string, unknown>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
}

/** Rejects a stored value of the wrong kind, so an old or edited entry cannot break a tool. */
const fits = (value: unknown, fallback: unknown) => value === null || typeof value === typeof fallback;

function read<T>(key: string, fallback: T): T {
    if (!defaults.has(key)) defaults.set(key, fallback);
    if (!values.has(key)) {
        let value: unknown = fallback;
        if (!key.startsWith(VISIT)) {
            try {
                const stored = localStorage.getItem(PREFIX + key);
                const parsed: unknown = stored === null ? undefined : JSON.parse(stored);
                if (parsed !== undefined && fits(parsed, fallback)) value = parsed;
            } catch { /* storage is blocked or the entry is unreadable: use the default */ }
        }
        values.set(key, value);
    }
    return values.get(key) as T;
}

function write(key: string, value: unknown) {
    values.set(key, value);
    if (!key.startsWith(VISIT)) {
        try {
            if (value === defaults.get(key)) localStorage.removeItem(PREFIX + key);
            else localStorage.setItem(PREFIX + key, JSON.stringify(value));
        } catch { /* the setting still holds until the page is closed */ }
    }
    listeners.forEach((listener) => listener());
}

/**
 * A setting that outlives the tool it belongs to: switching tools or coming
 * back another day finds it as it was left. `fallback` must be a constant.
 */
export function useSetting<T>(key: string, fallback: T) {
    const value = useSyncExternalStore(subscribe, () => read(key, fallback), () => fallback);
    const set = useCallback((next: T | ((previous: T) => T)) => {
        write(key, typeof next === 'function' ? (next as (previous: T) => T)(read(key, fallback)) : next);
    }, [key, fallback]);
    return [value, set] as const;
}

/** Whether any setting of one tool differs from how it started, and a way back. */
export function useSettingsReset(scope: string) {
    const changed = () => [...defaults.keys()].filter((key) => key.startsWith(`${scope}.`)
        && JSON.stringify(values.get(key)) !== JSON.stringify(defaults.get(key)));
    const dirty = useSyncExternalStore(subscribe, () => changed().length > 0, () => false);
    return { dirty, reset: () => changed().forEach((key) => write(key, defaults.get(key))) };
}
