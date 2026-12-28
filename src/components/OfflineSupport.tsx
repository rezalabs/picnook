'use client';

import { useEffect } from 'react';
import { publicAssetPath } from '../utils/site';

/** Registers the service worker that lets the site open without a connection. */
export default function OfflineSupport() {
    useEffect(() => {
        if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
        // Offline use is a bonus, so a browser that refuses it is left alone.
        navigator.serviceWorker.register(publicAssetPath('/sw.js')).catch(() => {});
    }, []);
    return null;
}
