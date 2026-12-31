import { useCallback, useEffect, useRef, useState } from 'react';
import { API_URL } from '../config';
import { onServerEvent } from './events';

/** Chama a API e devolve o JSON. Em erro, lança a mensagem que o servidor mandou, pronta para mostrar. */
export async function api<T = any>(path: string, method = 'GET', body?: unknown): Promise<T> {
    let res: Response;
    try {
        res = await fetch(`${API_URL}${path}`, {
            method,
            ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
        });
    } catch {
        throw new Error('Sem conexão com o servidor. Confira a internet e tente de novo.');
    }
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error || 'O servidor não conseguiu concluir. Tente de novo.');
    return data;
}

/**
 * Carrega dados da tela. `every` repete a cada tantos ms; `live` repete quando um pedido muda.
 * Se uma atualização falhar, os dados anteriores continuam na tela.
 */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[] = [], { every = 0, live = false } = {}) {
    const [data, setData] = useState<T | null>(null);
    const [error, setError] = useState('');
    const last = useRef(0);
    const loader = useRef(load);
    loader.current = load;

    const reload = useCallback(async () => {
        const id = ++last.current;
        try {
            const result = await loader.current();
            if (id !== last.current) return; // uma busca mais nova já começou
            setData(result);
            setError('');
        } catch (e) {
            if (id === last.current) setError((e as Error).message);
        }
    }, []);

    useEffect(() => {
        void reload();
        const timer = every ? setInterval(reload, every) : null;
        const stop = live ? onServerEvent(() => void reload()) : null;
        return () => {
            last.current += 1;
            if (timer) clearInterval(timer);
            stop?.();
        };
    }, deps);

    return { data, error, reload };
}
