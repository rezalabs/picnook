/**
 * The Picnook mark: a picture held by four paper corners on a green page.
 * public/icon.svg is the same drawing at sixteen times the size.
 */
export default function Logo({ size = 28 }: { size?: number }) {
    return (
        <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
            <rect width="32" height="32" rx="7" fill="#14483b" />
            <rect x="7" y="7" width="18" height="18" fill="#e8f3ed" />
            <path d="M5 5h10L5 15zM27 5v10L17 5zM27 27H17l10-10zM5 27V17l10 10z" fill="#f6b2c4" />
        </svg>
    );
}

/** The four paper corners, for any positioned element with the `corners` class. */
export function Corners() {
    return <><i aria-hidden="true" /><i aria-hidden="true" /><i aria-hidden="true" /><i aria-hidden="true" /></>;
}
