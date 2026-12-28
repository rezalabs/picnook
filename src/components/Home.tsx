'use client';

import Link from 'next/link';
import { useWorkspace } from '../hooks/useWorkspace';
import { useConfirm } from './UI/ConfirmDialog';
import { Corners } from './Logo';
import { tools } from './UI/navigation';
import { EmptyPage, FilePicker } from './workspace/Intake';
import PasteCode from './workspace/PasteCode';

/** The album page once pictures are on it. */
function OpenPage() {
    const { items, opening, clear } = useWorkspace();
    const { confirm } = useConfirm();
    const clearAll = async () => {
        if (items.length === 1 || await confirm({
            title: `Close ${items.length} images?`,
            message: 'Results you have not saved are lost. The files on your device are not touched.',
            confirmLabel: 'Close all',
            destructive: true,
        })) clear();
    };
    const shown = items.slice(0, 5);
    return (
        <section aria-label="Open images" className="rounded-[4px] bg-page px-6 py-8 text-page-ink sm:px-10">
            <div className="flex flex-wrap items-center gap-x-9 gap-y-7">
                {shown.map((item) => (
                    <div key={item.id} className="corners relative [--corner-size:18px]">
                        <img src={item.url} alt={item.file.name} decoding="async" className="checker h-24 w-auto max-w-[11rem] object-contain sm:h-28" />
                        <Corners />
                    </div>
                ))}
                {items.length > shown.length && <p className="text-lg font-bold">and {items.length - shown.length} more</p>}
            </div>
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                <p className="mr-auto leading-8" aria-live="polite">{opening > 0 ? `Opening ${opening} more…` : 'Ready. Pick what to do below.'}</p>
                <FilePicker className="cursor-pointer font-semibold leading-8 underline underline-offset-4 focus-within:outline focus-within:outline-[3px] focus-within:outline-corner">Add images</FilePicker>
                <PasteCode className="font-semibold leading-8 underline underline-offset-4 focus-visible:outline-corner">Paste SVG code</PasteCode>
                <button type="button" onClick={clearAll} className="font-semibold leading-8 underline underline-offset-4 focus-visible:outline-corner">Close all</button>
            </div>
        </section>
    );
}

export default function Home() {
    const { items } = useWorkspace();
    const open = items.length > 0;
    return (
        <div className="py-5 sm:py-7">
            {open ? (
                <>
                    <h1 className="sr-only">Picnook</h1>
                    <OpenPage />
                </>
            ) : (
                <>
                    <h1 className="sr-only">Fix images without uploading them</h1>
                    <EmptyPage title="Fix images without uploading them">
                        They are opened, changed, and saved on this device. There is no server to send them to.
                    </EmptyPage>
                </>
            )}
            <section aria-labelledby="jobs" className="mt-10">
                <h2 id="jobs" className="text-xl font-extrabold">
                    {!open ? 'What it does' : items.length === 1 ? 'What does this image need?' : `What do these ${items.length} images need?`}
                </h2>
                <ul className="mt-3 border-t border-ink">
                    {tools.map(({ to, label, need, detail }) => (
                        <li key={to} className="border-b border-rule">
                            <Link href={to} className="group grid gap-x-6 gap-y-0.5 px-1 py-4 transition-colors duration-100 hover:bg-well sm:grid-cols-[minmax(0,20rem)_minmax(0,1fr)_6rem] sm:items-baseline sm:px-3">
                                <span className="text-lg font-bold">{need}</span>
                                <span className="hint">{detail}</span>
                                <span className="text-sm font-semibold text-accent-ink group-hover:underline group-hover:underline-offset-4 sm:text-right">{label}</span>
                            </Link>
                        </li>
                    ))}
                </ul>
            </section>
        </div>
    );
}
