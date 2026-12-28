'use client';

import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../hooks/useTheme';

export default function Toggle({ label }: { label: string }) {
    const { theme, setTheme } = useTheme();
    return (
        <button
            type="button"
            className="icon-btn"
            aria-label={label}
            title={label}
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        >
            {theme === 'dark' ? <Moon size={19} /> : <Sun size={19} />}
        </button>
    );
}
