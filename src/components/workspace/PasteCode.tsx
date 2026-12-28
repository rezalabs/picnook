'use client';

import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useWorkspace } from '../../hooks/useWorkspace';
import { svgFiles } from '../../utils/svgSource';

/** A place to put SVG code. Phones have no window-wide paste, so this is their way in. */
export default function PasteCode({ children, className }: { children: ReactNode; className: string }) {
    const { add } = useWorkspace();
    const id = useId();
    const dialog = useRef<HTMLDialogElement>(null);
    const [code, setCode] = useState('');
    const [name, setName] = useState('');
    const [problem, setProblem] = useState('');

    const submit = (event: FormEvent) => {
        event.preventDefault();
        const files = svgFiles(code, name);
        if (files.length === 0) {
            setProblem('No SVG code found. It starts with <svg and ends with </svg>.');
            return;
        }
        setCode('');
        setName('');
        dialog.current?.close();
        add(files);
    };

    return (
        <>
            <button type="button" className={className} onClick={() => { setProblem(''); dialog.current?.showModal(); }}>{children}</button>
            <dialog ref={dialog} aria-labelledby={`${id}-title`} className="m-auto w-[min(92vw,36rem)] rounded-panel border border-rule bg-panel text-left text-ink backdrop:bg-black/55">
                <form onSubmit={submit} className="space-y-4 p-5">
                    <h2 id={`${id}-title`} className="text-lg font-bold">Paste SVG code</h2>
                    <div>
                        <label htmlFor={`${id}-code`} className="field-label mb-1 block">Code</label>
                        <textarea
                            id={`${id}-code`}
                            rows={9}
                            value={code}
                            spellCheck={false}
                            autoCapitalize="off"
                            autoComplete="off"
                            aria-describedby={`${id}-hint`}
                            aria-invalid={Boolean(problem)}
                            onChange={(event) => { setCode(event.target.value); setProblem(''); }}
                            className="w-full rounded-control border border-edge bg-panel p-3 font-mono text-base text-ink sm:text-xs"
                        />
                        <p id={`${id}-hint`} className="hint mt-1">A whole chat reply is fine. Each drawing in it is opened separately.</p>
                        {problem && <p role="alert" className="mt-1 text-sm font-semibold text-bad">{problem}</p>}
                    </div>
                    <div>
                        <label htmlFor={`${id}-name`} className="field-label mb-1 block">Name (optional)</label>
                        <input id={`${id}-name`} type="text" value={name} placeholder="Such as who drew it" onChange={(event) => setName(event.target.value)} />
                    </div>
                    <div className="flex justify-end gap-2">
                        <button type="button" className="btn" onClick={() => dialog.current?.close()}>Cancel</button>
                        <button type="submit" className="btn-primary" disabled={!code.trim()}>Open</button>
                    </div>
                </form>
            </dialog>
        </>
    );
}
