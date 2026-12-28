import typography from "@tailwindcss/typography";

/** Colour roles for Picnook. Their values live in src/app/globals.css, one set for each theme. */
const role = (name) => `rgb(var(--${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
    darkMode: "class",
    content: ["./src/**/*.{ts,tsx}"],
    theme: {
        extend: {
            colors: {
                field: role('field'),
                panel: role('panel'),
                well: role('well'),
                ink: { DEFAULT: role('ink'), soft: role('ink-soft'), faint: role('ink-faint') },
                rule: role('rule'),
                edge: role('edge'),
                page: { DEFAULT: role('page'), deep: role('page-deep'), ink: role('page-ink') },
                corner: role('corner'),
                stage: { DEFAULT: role('stage'), ink: role('stage-ink') },
                action: { DEFAULT: role('action'), hover: role('action-hover'), ink: role('action-ink') },
                accent: { ink: role('accent-ink'), subtle: role('accent-subtle') },
                ok: role('ok'),
                warn: role('warn'),
                bad: { DEFAULT: role('bad'), ink: role('bad-ink') },
            },
            fontFamily: {
                sans: ['"Schibsted Grotesk Variable"', 'system-ui', 'sans-serif'],
                mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
            },
            fontSize: {
                xs: ['0.8125rem', { lineHeight: '1.4' }],
                sm: ['0.9375rem', { lineHeight: '1.45' }],
                base: ['1.0625rem', { lineHeight: '1.55' }],
                lg: ['1.25rem', { lineHeight: '1.35' }],
                xl: ['1.5rem', { lineHeight: '1.2', letterSpacing: '-0.015em' }],
                '2xl': ['1.875rem', { lineHeight: '1.12', letterSpacing: '-0.02em' }],
                '3xl': ['2.5rem', { lineHeight: '1.05', letterSpacing: '-0.03em' }],
                '4xl': ['3.75rem', { lineHeight: '0.98', letterSpacing: '-0.04em' }],
            },
            maxWidth: { shell: '1320px', measure: '66ch' },
            borderRadius: { control: '7px', panel: '10px' },
        },
    },
    plugins: [typography],
};
