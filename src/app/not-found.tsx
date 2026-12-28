import type { Metadata } from 'next';
import Link from 'next/link';
import { tools } from '../components/UI/navigation';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
    return (
        <div className="max-w-xl py-20">
            <h1 className="text-3xl font-extrabold">There is no page here</h1>
            <p className="mt-3 text-base text-ink-soft">The link may be old or mistyped. These all work:</p>
            <ul className="mt-5 border-t border-rule">
                {tools.map(({ to, label, need }) => (
                    <li key={to} className="border-b border-rule">
                        <Link href={to} className="flex min-h-[3rem] items-center justify-between gap-4 py-2 hover:bg-well">
                            <span className="font-bold">{need}</span><span className="text-sm font-semibold text-accent-ink">{label}</span>
                        </Link>
                    </li>
                ))}
            </ul>
        </div>
    );
}
