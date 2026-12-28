'use client';

import { useRef, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import type { Rect, Rotation, WorkItem } from '../../types/image';
import { dragCorner, moveCrop, rotatedSize, type Corner } from '../../utils/geometry';
import { frameStyle, Stage } from './Stage';

const CORNERS: { id: Corner; label: string; className: string; turn: number }[] = [
    { id: 'nw', label: 'Top left corner', className: 'left-0 top-0 cursor-nwse-resize', turn: 0 },
    { id: 'ne', label: 'Top right corner', className: 'right-0 top-0 cursor-nesw-resize', turn: 90 },
    { id: 'se', label: 'Bottom right corner', className: 'bottom-0 right-0 cursor-nwse-resize', turn: 180 },
    { id: 'sw', label: 'Bottom left corner', className: 'bottom-0 left-0 cursor-nesw-resize', turn: 270 },
];

/**
 * The crop area, held by the same paper corners as every other picture. They
 * work with a mouse, a finger, a pen, and the arrow keys.
 */
export default function CropFrame({ item, rotate, flip, crop, ratio, onChange, tools, busy }: {
    item: WorkItem;
    rotate: Rotation;
    flip: boolean;
    crop: Rect;
    ratio?: number;
    onChange: (crop: Rect) => void;
    tools?: ReactNode;
    busy?: boolean;
}) {
    const frame = useRef<HTMLDivElement>(null);
    const drag = useRef<{ x: number; y: number; crop: Rect; corner?: Corner } | null>(null);
    const size = rotatedSize(item, rotate);
    const aspect = size.width / size.height;

    const start = (corner?: Corner) => (event: PointerEvent<HTMLElement>) => {
        if (event.button !== 0) return;
        event.preventDefault();
        event.stopPropagation();
        event.currentTarget.focus();
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { x: event.clientX, y: event.clientY, crop, corner };
    };
    const move = (event: PointerEvent<HTMLElement>) => {
        const from = drag.current;
        if (!from || !frame.current) return;
        const box = frame.current.getBoundingClientRect();
        const dx = (event.clientX - from.x) / box.width;
        const dy = (event.clientY - from.y) / box.height;
        if (!from.corner) {
            onChange(moveCrop(from.crop, dx, dy));
            return;
        }
        const x = from.crop.x + (from.corner.endsWith('e') ? from.crop.width : 0) + dx;
        const y = from.crop.y + (from.corner.startsWith('s') ? from.crop.height : 0) + dy;
        onChange(dragCorner(from.crop, from.corner, x, y, size, ratio));
    };
    const end = () => { drag.current = null; };

    const onKey = (corner?: Corner) => (event: KeyboardEvent) => {
        const step = event.shiftKey ? 10 : 1;
        const dx = (event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0) / size.width;
        const dy = (event.key === 'ArrowDown' ? step : event.key === 'ArrowUp' ? -step : 0) / size.height;
        if (!dx && !dy) return;
        event.preventDefault();
        event.stopPropagation();
        if (!corner) {
            onChange(moveCrop(crop, dx, dy));
            return;
        }
        let x = crop.x + (corner.endsWith('e') ? crop.width : 0) + dx;
        let y = crop.y + (corner.startsWith('s') ? crop.height : 0) + dy;
        if (ratio) {
            // With fixed proportions one key has to move both edges, or shrinking would do nothing.
            const inward = (corner.endsWith('w') ? dx : -dx) + (corner.startsWith('n') ? dy : -dy);
            x += dx ? 0 : (corner.endsWith('w') ? 1 : -1) * inward * ratio * (size.height / size.width);
            y += dy ? 0 : ((corner.startsWith('n') ? 1 : -1) * inward) / (ratio * (size.height / size.width));
        }
        onChange(dragCorner(crop, corner, x, y, size, ratio));
    };

    const percent = (value: number) => `${value * 100}%`;
    const sideways = rotate % 180 !== 0;
    const image: CSSProperties = {
        position: 'absolute',
        left: '50%',
        top: '50%',
        width: sideways ? percent(1 / aspect) : '100%',
        height: sideways ? percent(aspect) : '100%',
        maxWidth: 'none',
        transform: `translate(-50%, -50%) ${flip ? 'scaleX(-1) ' : ''}rotate(${rotate}deg)`,
    };
    const area = {
        x: Math.round(crop.x * size.width),
        y: Math.round(crop.y * size.height),
        width: Math.round(crop.width * size.width),
        height: Math.round(crop.height * size.height),
    };

    return (
        <Stage tools={tools} busy={busy}>
            <div ref={frame} className="frame touch-none" style={frameStyle(size.width, size.height)}>
                <div className="checker absolute inset-0 overflow-hidden">
                    <img src={item.url} alt={item.file.name} style={image} />
                    <div
                        className="absolute shadow-[0_0_0_200vmax_rgb(0_0_0/0.62)]"
                        style={{ left: percent(crop.x), top: percent(crop.y), width: percent(crop.width), height: percent(crop.height) }}
                    />
                </div>
                <div
                    role="group"
                    tabIndex={0}
                    aria-label={`Crop area, ${area.width} by ${area.height} pixels, ${area.x} from the left and ${area.y} from the top. Arrow keys move it.`}
                    className="absolute cursor-move touch-none focus-visible:outline-corner"
                    style={{ left: percent(crop.x), top: percent(crop.y), width: percent(crop.width), height: percent(crop.height) }}
                    onPointerDown={start()}
                    onPointerMove={move}
                    onPointerUp={end}
                    onPointerCancel={end}
                    onKeyDown={onKey()}
                >
                    <span className="pointer-events-none absolute inset-0 border border-corner" />
                    {CORNERS.map(({ id, label, className, turn }) => (
                        <button
                            key={id}
                            type="button"
                            aria-label={`${label}. Arrow keys resize.`}
                            // The target is larger than the paper corner so a fingertip can find it.
                            className={`absolute h-11 w-11 touch-none focus-visible:outline-corner ${className}`}
                            style={{ margin: -12 }}
                            onPointerDown={start(id)}
                            onPointerMove={move}
                            onPointerUp={end}
                            onPointerCancel={end}
                            onKeyDown={onKey(id)}
                        >
                            <span
                                className="absolute inset-1.5 bg-corner [clip-path:polygon(0_0,100%_0,0_100%)]"
                                style={{ transform: `rotate(${turn}deg)` }}
                            />
                        </button>
                    ))}
                </div>
            </div>
        </Stage>
    );
}
