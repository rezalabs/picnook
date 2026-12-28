import type { Metadata } from 'next';
import { APP_NAME, siteUrl } from './site';

interface PageInfo {
    title: string;
    description: string;
    path: string;
}

/**
 * The social preview card, a PNG because social sites do not draw SVG.
 * public/og-image.svg is its source. The URL is absolute, since Next would
 * otherwise add the base path to it twice.
 */
const SOCIAL_IMAGE = {
    url: siteUrl('/og-image.png'),
    width: 1200,
    height: 630,
    alt: `${APP_NAME}: fix images without uploading them`,
};

/** Every address in the export ends in a slash, so canonical links do too. */
const address = (path: string) => `${siteUrl(path)}/`.replace(/([^:]\/)\/+$/, '$1');

export function pageMetadata({ title, description, path }: PageInfo): Metadata {
    const fullTitle = `${title} | ${APP_NAME}`;
    return {
        title: { absolute: fullTitle },
        description,
        alternates: { canonical: address(path) },
        openGraph: { siteName: APP_NAME, type: 'website', title: fullTitle, description, url: address(path), images: [SOCIAL_IMAGE] },
        twitter: { card: 'summary_large_image', title: fullTitle, description, images: [SOCIAL_IMAGE] },
    };
}

/** Tells search engines that a page is a free web app. */
export function ToolSchema({ title, description, path }: PageInfo) {
    const schema = {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: `${APP_NAME}: ${title}`,
        url: address(path),
        applicationCategory: 'MultimediaApplication',
        operatingSystem: 'Any',
        description,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        provider: { '@type': 'Organization', name: APP_NAME, url: address('/') },
    };
    return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />;
}
