'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { WorkItem } from '../types/image';
import { CancelledError } from '../utils/imageWorker';

export interface Job<T> {
    /** Identifies the settings, so a result is only ever shown for the ones that made it. */
    key: string;
    run: (signal: AbortSignal) => Promise<T>;
}

export interface JobState<T> {
    key: string;
    status: 'waiting' | 'running' | 'done' | 'failed';
    result?: T;
    error?: string;
}

const DEBOUNCE_MS = 160;

/**
 * Keeps one up-to-date result per image.
 *
 * Whenever a setting or the list of images changes, results that no longer
 * match are made again, starting with the image on screen. Work that has been
 * overtaken is cancelled rather than waited for.
 */
export function useJobs<T>(items: WorkItem[], selectedId: string | null, plan: (item: WorkItem) => Job<T> | null) {
    const [states, setStates] = useState<Map<string, JobState<T>>>(new Map());
    const statesRef = useRef(states);
    const wanted = useRef(new Map<string, Job<T>>());
    const running = useRef<{ id: string; key: string; controller: AbortController } | null>(null);
    const selected = useRef(selectedId);

    const jobs = new Map<string, Job<T>>();
    for (const item of items) {
        const job = plan(item);
        if (job) jobs.set(item.id, job);
    }
    const signature = JSON.stringify([...jobs].map(([id, job]) => [id, job.key]));
    const latest = useRef(jobs);

    const write = useCallback((next: Map<string, JobState<T>>) => {
        statesRef.current = next;
        setStates(next);
    }, []);

    const pump = useCallback(() => {
        if (running.current) return;
        const open = [...wanted.current].filter(([id]) => statesRef.current.get(id)?.status === 'waiting');
        const next = open.find(([id]) => id === selected.current) ?? open[0];
        if (!next) return;
        const [id, job] = next;
        const controller = new AbortController();
        const ticket = { id, key: job.key, controller };
        running.current = ticket;
        const update = (state: Partial<JobState<T>>) => {
            const previous = statesRef.current.get(id);
            if (previous?.key === job.key) write(new Map(statesRef.current).set(id, { ...previous, ...state }));
        };
        update({ status: 'running' });
        job.run(controller.signal).then(
            (result) => { if (!controller.signal.aborted) update({ status: 'done', result, error: undefined }); },
            (error: Error) => {
                if (!(error instanceof CancelledError) && !controller.signal.aborted) {
                    update({ status: 'failed', result: undefined, error: error.message });
                }
            },
        ).finally(() => {
            if (running.current === ticket) running.current = null;
            pump();
        });
    }, [write]);

    useEffect(() => {
        latest.current = jobs;
        selected.current = selectedId;
    });

    useEffect(() => {
        const timer = setTimeout(() => {
            wanted.current = latest.current;
            const next = new Map<string, JobState<T>>();
            for (const [id, job] of wanted.current) {
                const previous = statesRef.current.get(id);
                next.set(id, previous?.key === job.key ? previous
                    : { key: job.key, status: 'waiting', result: previous?.result });
            }
            write(next);
            const active = running.current;
            if (active && wanted.current.get(active.id)?.key !== active.key) active.controller.abort();
            pump();
        }, DEBOUNCE_MS);
        return () => clearTimeout(timer);
    }, [signature, pump, write]);

    useEffect(() => () => {
        wanted.current = new Map();
        running.current?.controller.abort();
    }, []);

    /** The state for an image. Until settings have settled, an old result counts as waiting. */
    const get = (id: string): JobState<T> | undefined => {
        const state = states.get(id);
        const job = jobs.get(id);
        if (!state || !job) return state && { ...state, status: 'waiting' };
        return state.key === job.key ? state : { ...state, status: 'waiting' };
    };
    return { get };
}
