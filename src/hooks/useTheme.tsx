'use client';

import { createContext, useContext, useEffect, useLayoutEffect, useState } from 'react';
import { THEME_KEY } from '../utils/theme';

type Theme = 'light' | 'dark';

const ThemeContext = createContext<{ theme: Theme; setTheme: (theme: Theme) => void }>({ theme: 'light', setTheme: () => {} });

const useBeforePaint = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

// Storage throws when a browser blocks it; the theme then lasts for the visit.
const readChoice = (): Theme | null => {
    try {
        const value = localStorage.getItem(THEME_KEY);
        return value === 'dark' || value === 'light' ? value : null;
    } catch {
        return null;
    }
};

export function ThemeProvider({ children }: { children: React.ReactNode }) {
    const [theme, setThemeState] = useState<Theme>('light');

    const apply = (next: Theme) => {
        setThemeState(next);
        document.documentElement.classList.toggle('dark', next === 'dark');
    };

    useBeforePaint(() => {
        const system = window.matchMedia('(prefers-color-scheme: dark)');
        apply(readChoice() ?? (system.matches ? 'dark' : 'light'));
        // Follow the system only while no choice has been made.
        const onChange = (event: MediaQueryListEvent) => {
            if (!readChoice()) apply(event.matches ? 'dark' : 'light');
        };
        system.addEventListener('change', onChange);
        return () => system.removeEventListener('change', onChange);
    }, []);

    const setTheme = (next: Theme) => {
        apply(next);
        try {
            localStorage.setItem(THEME_KEY, next);
        } catch { /* kept for this visit only */ }
    };

    return <ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
    return useContext(ThemeContext);
}
