'use client';

import { useEffect, useId, useState, type ReactNode } from 'react';
import type { EncoderSupport, RasterFormat } from '../../types/image';
import { FORMAT_LABEL } from '../../utils/fileType';

export function Choices<T extends string | number>({ label, value, options, onChange, hint, columns }: {
    label: string;
    value: T | null;
    options: { value: T; label: string; disabled?: boolean; title?: string }[];
    onChange: (value: T) => void;
    hint?: ReactNode;
    /** Sets the options in even columns where a loose row would leave one stranded. */
    columns?: 2;
}) {
    const id = useId();
    return (
        <div>
            <p id={id} className="field-label mb-2">{label}</p>
            <div role="group" aria-labelledby={id} className={columns ? 'choices !grid grid-cols-2' : 'choices'}>
                {options.map((option) => (
                    <button
                        key={option.value}
                        type="button"
                        aria-pressed={option.value === value}
                        disabled={option.disabled}
                        title={option.title}
                        onClick={() => onChange(option.value)}
                    >
                        {option.label}
                    </button>
                ))}
            </div>
            {hint && <p className="hint mt-2">{hint}</p>}
        </div>
    );
}

export function Slider({ label, value, min, max, unit = '%', onChange, hint }: {
    label: string; value: number; min: number; max: number; unit?: string; onChange: (value: number) => void; hint?: ReactNode;
}) {
    const id = useId();
    return (
        <div>
            <div className="flex items-baseline justify-between">
                <label htmlFor={id} className="field-label">{label}</label>
                <output htmlFor={id} className="text-base font-bold tabular-nums">{value}{unit}</output>
            </div>
            <input id={id} type="range" className="slider" min={min} max={max} value={value} onChange={(event) => onChange(Number(event.target.value))} />
            {hint && <p className="hint">{hint}</p>}
        </div>
    );
}

/** A whole number that can be emptied while typing. Only valid values are passed on; null means empty. */
export function NumberField({ label, value, min = 1, max, onChange, placeholder }: {
    label: string; value: number | null; min?: number; max: number; onChange: (value: number | null) => void; placeholder?: string;
}) {
    const id = useId();
    const [text, setText] = useState(value === null ? '' : String(value));
    useEffect(() => {
        setText((current) => (Number(current) === value && current !== '' ? current : value === null ? '' : String(value)));
    }, [value]);
    const invalid = text !== '' && !(Number.isInteger(Number(text)) && Number(text) >= min && Number(text) <= max);
    return (
        <div className="min-w-0 flex-1">
            <label htmlFor={id} className="mb-1 block text-xs font-medium text-ink-soft">{label}</label>
            <input
                id={id}
                type="number"
                inputMode="numeric"
                min={min}
                max={max}
                value={text}
                placeholder={placeholder}
                aria-invalid={invalid}
                aria-describedby={invalid ? `${id}-problem` : undefined}
                onChange={(event) => {
                    const next = event.target.value;
                    setText(next);
                    const number = Number(next);
                    if (next === '') onChange(null);
                    else if (Number.isInteger(number) && number >= min && number <= max) onChange(number);
                }}
            />
            {invalid && <p id={`${id}-problem`} className="mt-1 text-xs text-bad">{min} to {max.toLocaleString('en-US')}</p>}
        </div>
    );
}

export function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
    const id = useId();
    return (
        <div className="flex items-center justify-between gap-3">
            <label htmlFor={id} className="field-label">{label}</label>
            <input id={id} type="color" value={value} onChange={(event) => onChange(event.target.value)} />
        </div>
    );
}

/** Format buttons, with the ones this browser cannot write switched off and explained. */
export function formatOptions(formats: RasterFormat[], support: EncoderSupport | null) {
    return formats.map((format) => ({
        value: format,
        label: FORMAT_LABEL[format],
        disabled: support !== null && !support[format],
        title: support !== null && !support[format] ? `This browser cannot save ${FORMAT_LABEL[format]}` : undefined,
    }));
}

export function missingFormats(formats: RasterFormat[], support: EncoderSupport | null): string | null {
    const missing = formats.filter((format) => support !== null && !support[format]).map((format) => FORMAT_LABEL[format]);
    return missing.length > 0 ? `This browser can open ${missing.join(' and ')} files but not save them.` : null;
}
