'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AlertCircle, Check, X } from 'lucide-react';

type Tone = 'problem' | 'done';
interface Message { id: number; text: string; tone: Tone }

const ToastContext = createContext<{ toast: (text: string, tone?: Tone) => void } | null>(null);
const MAX_VISIBLE = 4;

export function useToast() {
    const value = useContext(ToastContext);
    if (!value) throw new Error('useToast must be used within a ToastProvider');
    return value;
}

function Item({ message, onClose }: { message: Message; onClose: (id: number) => void }) {
    const [held, setHeld] = useState(false);
    useEffect(() => {
        if (held) return;
        // Long messages stay up long enough to be read.
        const timer = setTimeout(() => onClose(message.id), message.tone === 'done' ? 2000 + message.text.length * 50 : 5000 + message.text.length * 50);
        return () => clearTimeout(timer);
    }, [held, message, onClose]);
    const Icon = message.tone === 'done' ? Check : AlertCircle;
    return (
        <div
            role={message.tone === 'done' ? 'status' : 'alert'}
            onMouseEnter={() => setHeld(true)}
            onMouseLeave={() => setHeld(false)}
            onFocus={() => setHeld(true)}
            onBlur={() => setHeld(false)}
            className="pointer-events-auto flex w-[min(92vw,25rem)] items-start gap-3 rounded-panel bg-ink p-3 pl-4 text-field shadow-[0_10px_30px_rgb(var(--shade)/0.35)]"
        >
            <Icon size={19} className="mt-0.5 shrink-0" aria-hidden="true" />
            <p className="min-w-0 flex-1 break-words text-sm">{message.text}</p>
            <button type="button" onClick={() => onClose(message.id)} className="-m-1 rounded-control p-1.5" aria-label="Dismiss">
                <X size={16} />
            </button>
        </div>
    );
}

export function ToastProvider({ children }: { children: ReactNode }) {
    const [messages, setMessages] = useState<Message[]>([]);
    const counter = useRef(0);
    const close = useCallback((id: number) => setMessages((all) => all.filter((message) => message.id !== id)), []);
    const toast = useCallback((text: string, tone: Tone = 'problem') => {
        counter.current += 1;
        const id = counter.current;
        setMessages((all) => [...all.slice(1 - MAX_VISIBLE), { id, text, tone }]);
    }, []);
    const value = useMemo(() => ({ toast }), [toast]);
    return (
        <ToastContext.Provider value={value}>
            {children}
            <section aria-label="Notifications" className="pointer-events-none fixed inset-x-0 bottom-0 z-[100] flex flex-col items-center gap-2 p-4 sm:items-end">
                {messages.map((message) => <Item key={message.id} message={message} onClose={close} />)}
            </section>
        </ToastContext.Provider>
    );
}
