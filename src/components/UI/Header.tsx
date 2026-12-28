'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import { APP_NAME } from '../../utils/site';
import { useWorkspace } from '../../hooks/useWorkspace';
import Logo from '../Logo';
import Toggle from './Toggle';
import { pages, tools } from './navigation';

export default function Header() {
    const [open, setOpen] = useState(false);
    const pathname = usePathname();
    const { items } = useWorkspace();
    const button = useRef<HTMLButtonElement>(null);

    useEffect(() => setOpen(false), [pathname]);

    useEffect(() => {
        if (!open) return;
        const onKey = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            setOpen(false);
            button.current?.focus();
        };
        // The menu only exists on narrow screens, so widening the window closes it.
        const wide = window.matchMedia('(min-width: 1024px)');
        const onWide = () => { if (wide.matches) setOpen(false); };
        document.addEventListener('keydown', onKey);
        wide.addEventListener('change', onWide);
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', onKey);
            wide.removeEventListener('change', onWide);
            document.body.style.overflow = '';
        };
    }, [open]);

    const current = (to: string) => (pathname.replace(/\/$/, '') === to ? 'page' as const : undefined);
    const link = 'flex h-10 items-center rounded-control px-3 text-sm font-semibold transition-colors duration-100 hover:bg-well aria-[current=page]:bg-ink aria-[current=page]:text-field';

    return (
        <header className="site-header sticky top-0 z-50 border-b border-rule bg-field">
            <div className="mx-auto flex h-16 max-w-shell items-center gap-3 px-4 sm:px-6">
                <Link href="/" className="mr-3 flex items-center gap-2.5 rounded-control" aria-label={`${APP_NAME} home`}>
                    <Logo size={32} />
                    <span className="text-xl font-extrabold">{APP_NAME}</span>
                </Link>
                <nav aria-label="Tools" className="hidden lg:block">
                    <ul className="flex gap-0.5">
                        {tools.map(({ to, label }) => (
                            <li key={to}><Link href={to} aria-current={current(to)} className={link}>{label}</Link></li>
                        ))}
                    </ul>
                </nav>
                <div className="ml-auto flex items-center gap-1">
                    {items.length > 0 && !tools.some((tool) => current(tool.to)) && (
                        <span className="chip mr-1 hidden sm:inline-flex">{items.length === 1 ? '1 image open' : `${items.length} images open`}</span>
                    )}
                    <nav aria-label="About Picnook" className="hidden lg:block">
                        <ul className="flex gap-0.5">
                            {pages.map(({ to, label }) => (
                                <li key={to}><Link href={to} aria-current={current(to)} className={`${link} font-medium`}>{label}</Link></li>
                            ))}
                        </ul>
                    </nav>
                    <Toggle label="Switch between light and dark" />
                    <button
                        ref={button}
                        type="button"
                        className="icon-btn lg:hidden"
                        onClick={() => setOpen(!open)}
                        aria-label={open ? 'Close menu' : 'Open menu'}
                        aria-expanded={open}
                        aria-controls="menu"
                    >
                        {open ? <X size={22} /> : <Menu size={22} />}
                    </button>
                </div>
            </div>
            <nav id="menu" aria-label="Menu" hidden={!open} className="fixed inset-x-0 bottom-0 top-16 z-40 overflow-y-auto bg-field px-4 py-4 lg:hidden">
                <ul>
                    {tools.map(({ to, label, need }) => (
                        <li key={to} className="border-b border-rule">
                            <Link href={to} aria-current={current(to)} onClick={() => setOpen(false)} className="block py-3 aria-[current=page]:text-accent-ink">
                                <span className="block text-lg font-bold">{label}</span>
                                <span className="hint">{need}</span>
                            </Link>
                        </li>
                    ))}
                    {pages.map(({ to, label }) => (
                        <li key={to}>
                            <Link href={to} aria-current={current(to)} onClick={() => setOpen(false)} className="block py-3 text-base font-semibold">{label}</Link>
                        </li>
                    ))}
                </ul>
            </nav>
        </header>
    );
}
