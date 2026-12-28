'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { logger } from '../utils/logger';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
    useEffect(() => {
        logger.error('Unhandled route error', { message: error.message, digest: error.digest });
    }, [error]);

    return (
        <div className="max-w-xl py-20">
            <h1 className="text-3xl font-extrabold">This page stopped working</h1>
            <p className="mt-3 text-base text-ink-soft">
                {error.message || 'The browser reported an unexpected error.'} Your files on this device are not affected.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
                <button type="button" className="btn-primary" onClick={reset}>Try again</button>
                <Link href="/" className="btn">Go to the start page</Link>
            </div>
        </div>
    );
}
