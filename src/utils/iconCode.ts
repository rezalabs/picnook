/** The tags that point a page at the icon set. File names match the ones the worker writes. */
export const ICON_HTML = `<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">
<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">`;

export function iconManifest(name: string, color: string): string {
    return `${JSON.stringify({
        name,
        short_name: name,
        icons: [192, 512].map((size) => ({ src: `/icon-${size}x${size}.png`, sizes: `${size}x${size}`, type: 'image/png' })),
        theme_color: color,
        background_color: color,
        display: 'standalone',
    }, null, 2)}\n`;
}
