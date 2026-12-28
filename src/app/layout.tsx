import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import '@fontsource-variable/schibsted-grotesk';
import { Providers } from './Providers';
import Header from '../components/UI/Header';
import { pages } from '../components/UI/navigation';
import { WindowIntake } from '../components/workspace/Intake';
import OfflineSupport from '../components/OfflineSupport';
import { THEME_KEY } from '../utils/theme';
import {
    APP_DESCRIPTION,
    APP_NAME,
    GITHUB_REPOSITORY_URL,
    publicAssetPath,
    REZALABS_URL,
    SITE_URL,
    siteUrl,
} from '../utils/site';
import './globals.css';

/**
 * Forbids the page from talking to any other server, so "nothing is uploaded"
 * is enforced by the browser rather than only promised. Left out during
 * development, where hot reloading needs eval and a socket.
 */
const CONTENT_POLICY = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "connect-src 'self'",
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
].join('; ');

export const metadata: Metadata = {
    title: { default: APP_NAME, template: `%s | ${APP_NAME}` },
    description: APP_DESCRIPTION,
    metadataBase: new URL(SITE_URL),
    applicationName: APP_NAME,
    manifest: publicAssetPath('/manifest.webmanifest'),
    icons: {
        icon: publicAssetPath('/icon.svg'),
        apple: publicAssetPath('/apple-touch-icon.png'),
    },
};

export const viewport: Viewport = {
    themeColor: [
        { media: '(prefers-color-scheme: light)', color: '#ecf0ee' },
        { media: '(prefers-color-scheme: dark)', color: '#141c19' },
    ],
};

const websiteJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: APP_NAME,
    url: siteUrl('/'),
    description: APP_DESCRIPTION,
};

/** Runs before the first paint, so a dark-theme visitor never sees a white flash. */
const themeScript = `(function(){var c=null;try{c=localStorage.getItem('${THEME_KEY}')}catch(e){}
var d=c?c==='dark':matchMedia('(prefers-color-scheme: dark)').matches;
document.documentElement.classList.toggle('dark',d)})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
    const external = (href: string, label: string) => (
        <a href={href} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:underline">{label}</a>
    );
    return (
        <html lang="en" suppressHydrationWarning>
            <head>
                {process.env.NODE_ENV === 'production' && <meta httpEquiv="Content-Security-Policy" content={CONTENT_POLICY} />}
                <script dangerouslySetInnerHTML={{ __html: themeScript }} />
            </head>
            <body className="font-sans antialiased">
                <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }} />
                <a href="#main" className="skip-link">Skip to content</a>
                <Providers>
                    <div className="flex min-h-screen flex-col">
                        <Header />
                        <main id="main" className="mx-auto w-full max-w-shell flex-1 px-4 sm:px-6">{children}</main>
                        <footer className="site-footer mt-10 border-t border-rule">
                            <div className="mx-auto flex max-w-shell flex-wrap items-center gap-x-6 gap-y-2 px-4 py-6 text-sm text-ink-soft sm:px-6">
                                <p className="mr-auto">{APP_NAME} by {external(REZALABS_URL, 'RezaLabs')}, © {new Date().getFullYear()}</p>
                                {pages.map(({ to, label }) => (
                                    <Link key={to} href={to} className="underline-offset-4 hover:underline">{label}</Link>
                                ))}
                                {external(GITHUB_REPOSITORY_URL, 'Source code')}
                                {external('https://ko-fi.com/rezalabs', 'Support on Ko-fi')}
                            </div>
                        </footer>
                    </div>
                    <WindowIntake />
                </Providers>
                <OfflineSupport />
            </body>
        </html>
    );
}
