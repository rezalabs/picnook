'use client';

import { useState, type CSSProperties, type ReactNode } from 'react';
import type { WorkItem } from '../../types/image';
import { useObjectUrl } from '../../hooks/useObjectUrl';
import { Corners } from '../Logo';

/** Sizes a frame to fit the stage at the picture's own proportions, without blowing up tiny ones. */
export function frameStyle(width: number, height: number, actual = false): CSSProperties {
    if (actual) return { width: `calc(${width}px / var(--dpr, 1))`, aspectRatio: `${width} / ${height}`, margin: 'auto' };
    return {
        aspectRatio: `${width} / ${height}`,
        width: `min(100%, calc(var(--stage-h) * ${width / height}), ${Math.max(width, 240)}px)`,
    };
}

export function Stage({ busy, actual, tools, children }: { busy?: boolean; actual?: boolean; tools?: ReactNode; children: ReactNode }) {
    return (
        <section aria-label="Preview" aria-busy={busy} className="relative">
            <div className="stage" data-actual={actual} data-tools={Boolean(tools)}>{children}</div>
            {busy && <div className="busy-bar" role="progressbar" aria-label="Working" />}
            {tools && <div className="absolute right-2 top-2 flex gap-1">{tools}</div>}
        </section>
    );
}

export const stageButton = 'inline-flex min-h-[2.25rem] items-center gap-1.5 rounded-control bg-black/60 px-3 text-xs font-semibold text-white hover:bg-black/80';

/** The original and the result in one frame, with a divider to drag between them. */
export function Compare({ item, result, busy }: { item: WorkItem; result?: Blob; busy: boolean }) {
    const [position, setPosition] = useState(50);
    const [actual, setActual] = useState(false);
    const after = useObjectUrl(result);
    const same = result === item.file;
    const style = {
        ...frameStyle(item.width, item.height, actual),
        '--dpr': typeof window === 'undefined' ? 1 : window.devicePixelRatio,
    } as CSSProperties;

    return (
        <Stage
            busy={busy}
            actual={actual}
            tools={item.width > 500 && (
                <button type="button" className={stageButton} aria-pressed={actual} onClick={() => setActual(!actual)}>
                    {actual ? 'Fit to view' : 'Actual size'}
                </button>
            )}
        >
            <div className={`frame has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-4 has-[:focus-visible]:outline-corner ${actual ? '' : 'corners'}`} style={style}>
                <div className="checker relative h-full w-full overflow-hidden">
                    <img
                        src={item.url}
                        alt={`Original: ${item.file.name}`}
                        style={after && !same ? { clipPath: `inset(0 ${100 - position}% 0 0)` } : undefined}
                    />
                    {after && !same && (
                        <>
                            <img src={after} alt="Result" className="absolute inset-0" style={{ clipPath: `inset(0 0 0 ${position}%)` }} />
                            <div className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-corner" style={{ left: `${position}%` }}>
                                <span className="absolute left-1/2 top-1/2 h-11 w-4 -translate-x-1/2 -translate-y-1/2 rounded-[5px] border-2 border-[#300e1a] bg-corner" />
                            </div>
                            <span className="pointer-events-none absolute bottom-3 left-5 rounded-[4px] bg-black/65 px-2 py-0.5 text-xs font-semibold text-white">Before</span>
                            <span className="pointer-events-none absolute bottom-3 right-5 rounded-[4px] bg-black/65 px-2 py-0.5 text-xs font-semibold text-white">After</span>
                            <input
                                type="range"
                                min={0}
                                max={100}
                                value={position}
                                onChange={(event) => setPosition(Number(event.target.value))}
                                aria-label="Compare before and after"
                                aria-valuetext={`${position}% original`}
                                className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
                                style={{ touchAction: 'pan-y' }}
                            />
                        </>
                    )}
                </div>
                {!actual && <Corners />}
            </div>
        </Stage>
    );
}

/** The picture on its own. */
export function Picture({ item, busy }: { item: WorkItem; busy?: boolean }) {
    return (
        <Stage busy={busy}>
            <div className="frame corners" style={frameStyle(item.width, item.height)}>
                <img src={item.url} alt={item.file.name} className="checker" />
                <Corners />
            </div>
        </Stage>
    );
}
