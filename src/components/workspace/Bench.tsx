'use client';

import type { ReactNode } from 'react';
import { useSettingsReset } from '../../hooks/useSetting';
import { useWorkspace } from '../../hooks/useWorkspace';
import { EmptyPage } from './Intake';

/** The layout every tool shares: picture and files on the left, settings and saving on the right. */
export default function Bench({ scope, title, prompt, accepts, stage, tray, controls, save, facts }: {
    /** Prefix of this tool's saved settings. */
    scope: string;
    title: string;
    prompt: string;
    accepts: string;
    stage: ReactNode;
    tray: ReactNode;
    controls: ReactNode;
    save: ReactNode;
    /** Short facts about how the tool works, shown under everything else. */
    facts: { term: string; detail: string }[];
}) {
    const { selected } = useWorkspace();
    const { dirty, reset } = useSettingsReset(scope);
    return (
        <div className="py-5 sm:py-7">
            <h1 className={selected ? 'mb-3 text-2xl font-extrabold lg:sr-only' : 'mb-5 text-3xl font-extrabold'}>{title}</h1>
            {selected ? (
                // On a phone the settings come before the list of files, however long it is.
                <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-5 lg:gap-y-0">
                    <div className="min-w-0 lg:col-start-1 lg:row-start-1">{stage}</div>
                    <aside aria-label="Settings" className="panel lg:sticky lg:top-[5.25rem] lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:flex lg:max-h-[calc(100vh-6.25rem)] lg:flex-col lg:overflow-y-auto">
                        {/* Settings scroll on short screens; the result and the save button stay in view. */}
                        <div className="lg:min-h-[14rem] lg:flex-1 lg:overflow-y-auto">
                            <p aria-hidden="true" className="hidden px-5 pt-5 text-2xl font-extrabold lg:block">{title}</p>
                            <div className="space-y-6 p-5">
                                {controls}
                                {dirty && <button type="button" className="text-link text-sm" onClick={reset}>Reset settings</button>}
                            </div>
                        </div>
                        <div className="shrink-0">{save}</div>
                    </aside>
                    <div className="min-w-0 lg:col-start-1 lg:row-start-2">{tray}</div>
                </div>
            ) : <EmptyPage title={prompt}>{accepts}</EmptyPage>}
            <section aria-label={`About ${title.toLowerCase()}`} className="mt-12 border-t border-rule pt-6">
                <dl className="grid gap-x-10 gap-y-5 md:grid-cols-3">
                    {facts.map(({ term, detail }) => (
                        <div key={term}>
                            <dt className="text-sm font-bold">{term}</dt>
                            <dd className="hint mt-1">{detail}</dd>
                        </div>
                    ))}
                </dl>
            </section>
        </div>
    );
}
