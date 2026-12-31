// Peças da identidade Sálvia usadas em todas as telas. O visual fica nas classes sv-* do index.css.
import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { X } from 'lucide-react';

export const brl = (value: number | null | undefined) => (Number(value) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const hour = (value: string) => new Date(value).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
export const dayHour = (value: string) => new Date(value).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

export const Page = ({ title, note, actions, children }: { title: string; note?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode }) => (
    <div className="sv-page">
        <div className="sv-head">
            <div>
                <h1>{title}</h1>
                {note && <p>{note}</p>}
            </div>
            {actions && <div className="sv-actions">{actions}</div>}
        </div>
        {children}
    </div>
);

export const Tabs = <T extends string>({ label, options, value, onChange }: { label: string; options: { id: T; label: string; count?: number }[]; value: T; onChange: (id: T) => void }) => (
    <div className="sv-tabs" role="group" aria-label={label}>
        {options.map((o) => (
            <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => onChange(o.id)}>
                {o.label}
                {!!o.count && <span>{o.count}</span>}
            </button>
        ))}
    </div>
);

/** Aviso de lista vazia, carregando ou com erro. */
export const Notice = ({ children, error, onRetry }: { children?: React.ReactNode; error?: string; onRetry?: () => void }) => (
    <div className={`sv-notice${error ? ' error' : ''}`} role={error ? 'alert' : undefined}>
        <p>{error || children}</p>
        {error && onRetry && <button type="button" className="sv-btn plain" onClick={onRetry}>Tentar de novo</button>}
    </div>
);

export const Field = ({ label, help, error, children }: { label: string; help?: React.ReactNode; error?: string; children: React.ReactNode }) => (
    <label className={`sv-field${error ? ' bad' : ''}`}>
        <span>{label}</span>
        {children}
        {(error || help) && <small>{error || help}</small>}
    </label>
);

/** Digita só números: 1250 vira R$ 12,50, como nas maquininhas. Cada número entra pela direita, onde quer que esteja o cursor. */
export const MoneyInput = ({ value, onChange, className = '', ...rest }: { value: number; onChange: (value: number) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) => {
    const input = useRef<HTMLInputElement>(null);
    // Valor já digitado, mesmo que a tela ainda não tenha se atualizado entre duas teclas.
    const cents = useRef(0);
    cents.current = Math.round(value * 100);
    const toEnd = () => { const el = input.current; if (el && document.activeElement === el) el.setSelectionRange(el.value.length, el.value.length); };
    useLayoutEffect(toEnd, [value]);

    const set = (next: number) => { cents.current = next; onChange(next / 100); };
    const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const erase = e.key === 'Backspace' || e.key === 'Delete';
        if (!erase && !/^\d$/.test(e.key)) return;
        e.preventDefault();
        const el = e.currentTarget;
        const all = el.selectionStart === 0 && el.selectionEnd === el.value.length;
        const base = all ? 0 : cents.current;
        const next = erase ? (all ? 0 : Math.floor(base / 10)) : base * 10 + Number(e.key);
        if (next < 1e9) set(next);
    };
    return (
        <input
            {...rest} ref={input} className={`sv-input ${className}`} inputMode="numeric" autoComplete="off" value={brl(value)}
            onKeyDown={onKeyDown} onClick={toEnd}
            onChange={(e) => set(Number(e.target.value.replace(/\D/g, '').slice(-9)))} // colar e teclado de tela
        />
    );
};

// Só a janela de cima responde ao Esc.
const openModals: symbol[] = [];

export const Modal = ({ title, onClose, children, footer, width = 520, z = 1000 }: { title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; width?: number; z?: number }) => {
    const panel = useRef<HTMLDivElement>(null);
    const close = useRef(onClose);
    close.current = onClose;

    useEffect(() => {
        const id = Symbol();
        const before = document.activeElement as HTMLElement | null;
        openModals.push(id);
        if (!panel.current?.contains(document.activeElement)) panel.current?.focus();
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && openModals[openModals.length - 1] === id) close.current(); };
        window.addEventListener('keydown', onKey);
        return () => {
            openModals.splice(openModals.indexOf(id), 1);
            window.removeEventListener('keydown', onKey);
            before?.focus?.();
        };
    }, []);

    return (
        <div className="sv-overlay" style={{ zIndex: z }} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <div ref={panel} className="sv-modal" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} style={{ maxWidth: width }}>
                <header>
                    <h2>{title}</h2>
                    <button type="button" className="sv-icon" onClick={onClose} aria-label="Fechar"><X size={24} /></button>
                </header>
                <div className="sv-modal-body">{children}</div>
                {footer && <footer>{footer}</footer>}
            </div>
        </div>
    );
};
