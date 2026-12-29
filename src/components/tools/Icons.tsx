'use client';

import { useRef } from 'react';
import { Copy, Download } from 'lucide-react';
import type { FaviconOperation, IconFile } from '../../types/image';
import { useJobs, type Job } from '../../hooks/useJobs';
import { useObjectUrl } from '../../hooks/useObjectUrl';
import { useSaveShortcut } from '../../hooks/useSaveShortcut';
import { useSetting } from '../../hooks/useSetting';
import { useWorkspace } from '../../hooks/useWorkspace';
import { downloadBlob } from '../../utils/download';
import { ICON_HTML, iconManifest } from '../../utils/iconCode';
import { makeIcons } from '../../utils/operations';
import { createZip } from '../../utils/zip';
import { useToast } from '../UI/Toast';
import Bench from '../workspace/Bench';
import SaveBar from '../workspace/SaveBar';
import { Stage } from '../workspace/Stage';
import Tray from '../workspace/Tray';
import { Choices, ColorField, Slider } from '../workspace/fields';

const PURPOSE: Record<string, string> = {
    'favicon.ico': 'Older browsers, 16, 32, and 48 px in one',
    'favicon-16x16.png': 'Browser tab',
    'favicon-32x32.png': 'Browser tab on sharp screens',
    'apple-touch-icon.png': 'iPhone and iPad home screen',
    'icon-192x192.png': 'Android home screen',
    'icon-512x512.png': 'Installed app and splash screen',
};

function IconImage({ icon, size, className = '' }: { icon?: IconFile; size: number; className?: string }) {
    const url = useObjectUrl(icon?.blob);
    if (!url) return <span className={`inline-block shrink-0 ${className}`} style={{ width: size, height: size }} />;
    return <img src={url} alt="" width={size} height={size} className={`shrink-0 ${className}`} style={{ width: size, height: size }} />;
}

/** The icon where people will meet it: in a light tab, in a dark tab, and on a phone. */
function InPlace({ icons, name, busy }: { icons?: IconFile[]; name: string; busy: boolean }) {
    const find = (file: string) => icons?.find((icon) => icon.fileName === file);
    return (
        <Stage busy={busy}>
            <div className="grid w-full max-w-2xl gap-8 sm:grid-cols-[1fr_auto] sm:items-center">
                <div className="space-y-4">
                    {[{ bar: '#d9dddc', tab: '#ffffff', ink: '#1b1f1e' }, { bar: '#17191a', tab: '#36393a', ink: '#f0f2f1' }].map(({ bar, tab, ink }) => (
                        <div key={bar} className="rounded-t-[10px] px-3 pt-2.5" style={{ background: bar }}>
                            <div className="flex w-52 max-w-full items-center gap-2 rounded-t-[8px] px-3 py-2 text-xs" style={{ background: tab, color: ink }}>
                                <IconImage icon={find('favicon-32x32.png')} size={16} />
                                <span className="truncate">{name}</span>
                            </div>
                            <div className="-mx-3 h-7" style={{ background: tab }} />
                        </div>
                    ))}
                </div>
                <div className="mx-auto w-40 rounded-[22px] bg-gradient-to-b from-[#6d8f9c] to-[#93a98f] px-6 pb-6 pt-8 text-center text-white">
                    <IconImage icon={find('apple-touch-icon.png')} size={72} className="mx-auto rounded-[16px]" />
                    <p className="mt-2 truncate text-xs font-medium">{name}</p>
                </div>
            </div>
        </Stage>
    );
}

export default function Icons() {
    const { items, selected } = useWorkspace();
    const { toast } = useToast();
    const [fit, setFit] = useSetting<'contain' | 'cover'>('icons.fit', 'contain');
    const [padding, setPadding] = useSetting('icons.padding', 0);
    const [filled, setFilled] = useSetting('icons.filled', false);
    const [background, setBackground] = useSetting('icons.background', '#ffffff');
    const [siteName, setSiteName] = useSetting('icons.siteName', '');
    const button = useRef<HTMLButtonElement>(null);
    const operation: FaviconOperation = { kind: 'favicon', fit, padding: padding / 100, background: filled ? background : null };
    const { get } = useJobs<IconFile[]>(items.filter((item) => item.id === selected?.id), selected?.id ?? null, (item): Job<IconFile[]> => ({
        key: JSON.stringify(operation),
        run: (signal) => makeIcons(item, operation, signal),
    }));
    const state = selected && get(selected.id);
    const icons = state?.status === 'done' ? state.result : undefined;
    const name = siteName.trim() || 'My site';
    const small = selected && selected.type !== 'image/svg+xml' && Math.min(selected.width, selected.height) < 512;
    const square = selected && Math.abs(selected.width / selected.height - 1) < 0.02;

    const saveAll = async () => {
        if (!icons) return;
        const manifest = new Blob([iconManifest(name, filled ? background : '#ffffff')], { type: 'application/manifest+json' });
        const code = new Blob([`${ICON_HTML}\n`], { type: 'text/plain' });
        downloadBlob(await createZip([
            ...icons.map((icon) => ({ name: icon.fileName, blob: icon.blob })),
            { name: 'site.webmanifest', blob: manifest },
            { name: 'paste-into-head.txt', blob: code },
        ]), 'favicons.zip');
    };
    useSaveShortcut(saveAll);
    const copyCode = () => navigator.clipboard.writeText(ICON_HTML).then(
        () => toast('Code copied', 'done'),
        () => toast('This browser did not allow copying. Select the code and copy it by hand.'),
    );

    return (
        <Bench
            scope="icons"
            title="Icons"
            prompt="Open a logo to make website icons"
            accepts="Best with a square SVG, or a PNG of at least 512 pixels."
            stage={selected && <InPlace icons={icons ?? state?.result} name={name} busy={!icons && state?.status !== 'failed'} />}
            tray={(
                <>
                    <Tray />
                    {items.length > 1 && <p className="hint mt-2">Icons are made from the image you select.</p>}
                    <section aria-labelledby="files-title" className="mt-8">
                        <h2 id="files-title" className="text-lg font-bold">Files in the set</h2>
                        <ul className="mt-2 divide-y divide-rule border-y border-rule">
                            {Object.entries(PURPOSE).map(([file, purpose]) => {
                                const icon = icons?.find((entry) => entry.fileName === file);
                                return (
                                    <li key={file} className="flex items-center gap-3 py-2">
                                        <span className="checker grid h-12 w-12 shrink-0 place-items-center"><IconImage icon={icon} size={Math.min(icon?.size ?? 40, 40)} /></span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block text-sm font-semibold">{file}</span>
                                            <span className="hint block">{purpose}</span>
                                        </span>
                                        <button type="button" className="icon-btn" disabled={!icon} aria-label={`Save ${file}`} title="Save this one" onClick={() => icon && downloadBlob(icon.blob, file)}><Download size={17} /></button>
                                    </li>
                                );
                            })}
                        </ul>
                    </section>
                    <section aria-labelledby="code-title" className="mt-8">
                        <div className="flex items-center justify-between gap-3">
                            <h2 id="code-title" className="text-lg font-bold">Paste into your page&apos;s head</h2>
                            <button type="button" className="btn btn-sm" onClick={copyCode}><Copy size={15} aria-hidden="true" /> Copy code</button>
                        </div>
                        <pre tabIndex={0} className="mt-2 overflow-x-auto rounded-control bg-well p-4 text-xs"><code>{ICON_HTML}</code></pre>
                    </section>
                </>
            )}
            controls={(
                <>
                    {!square && (
                        <Choices
                            label="This image is not square"
                            value={fit}
                            onChange={setFit}
                            options={[{ value: 'contain', label: 'Show all of it' }, { value: 'cover', label: 'Fill the icon' }]}
                        />
                    )}
                    <Slider label="Space around it" value={padding} min={0} max={30} onChange={setPadding} />
                    <Choices
                        label="Background"
                        value={filled ? 'color' : 'none'}
                        onChange={(value) => setFilled(value === 'color')}
                        options={[{ value: 'none', label: 'Transparent' }, { value: 'color', label: 'Colour' }]}
                        hint={filled ? undefined : 'The iPhone icon gets white, because iOS turns transparent areas black.'}
                    />
                    {filled && <ColorField label="Background colour" value={background} onChange={setBackground} />}
                    <div>
                        <label htmlFor="site-name" className="field-label mb-1 block">Site name</label>
                        <input id="site-name" type="text" value={siteName} placeholder="My site" onChange={(event) => setSiteName(event.target.value)} />
                    </div>
                    {small && <p className="rounded-control bg-accent-subtle p-3 text-sm">This image is {selected.width} × {selected.height} px. The largest icons will look soft; use one of at least 512 px if you can.</p>}
                </>
            )}
            save={(
                <div className="border-t border-rule p-5">
                    {state?.status === 'failed' && <p className="mb-3 text-sm font-semibold text-bad" role="alert">{state.error}</p>}
                    <button ref={button} type="button" className="btn-primary w-full text-base" disabled={!icons} onClick={saveAll}><Download size={18} aria-hidden="true" /> Save the set as ZIP</button>
                    <p className="hint mt-2">Six icons, the web manifest, and the code.</p>
                    {selected && <SaveBar anchor={button} summary={icons ? 'Six icons ready' : 'Working…'} label="Save the set as ZIP" disabled={!icons} onSave={saveAll} />}
                </div>
            )}
            facts={[
                { term: 'Where the files go', detail: 'Unpack the ZIP into the top folder of your site, next to index.html, and paste the code into the head.' },
                { term: 'Never squashed', detail: 'A wide or tall logo keeps its proportions. You choose between showing all of it and filling the square.' },
                { term: 'Check it small', detail: 'Fine detail disappears at 16 pixels. If the tab preview is unclear, try a simpler version of the logo.' },
            ]}
        />
    );
}
