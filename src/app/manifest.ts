import type { MetadataRoute } from 'next';
import { APP_DESCRIPTION, APP_NAME, publicAssetPath } from '../utils/site';

export const dynamic = 'force-static';

export default function manifest(): MetadataRoute.Manifest {
    return {
        name: APP_NAME,
        short_name: APP_NAME,
        description: APP_DESCRIPTION,
        display: 'standalone',
        start_url: publicAssetPath('/'),
        background_color: '#14483b',
        theme_color: '#14483b',
        icons: [
            { src: publicAssetPath('/icon-192.png'), sizes: '192x192', type: 'image/png' },
            { src: publicAssetPath('/icon-512.png'), sizes: '512x512', type: 'image/png' },
            { src: publicAssetPath('/icon-maskable.png'), sizes: '512x512', type: 'image/png', purpose: 'maskable' },
            {
                src: publicAssetPath('/icon.svg'),
                sizes: 'any',
                type: 'image/svg+xml',
            },
        ],
    };
}
