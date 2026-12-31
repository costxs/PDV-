import { create } from 'zustand';
import { API_URL } from '../config';

export interface Subscription {
    state: 'active' | 'grace' | 'blocked';
    validUntil: string;   // último dia pago (AAAA-MM-DD)
    blocksOn: string;     // dia em que o acesso para
    daysLeft: number;
    warn: boolean;
    price: number;
    canPay: boolean;
    // Só vêm para administrador e gerente:
    needsDocument?: boolean;
    paymentUrl?: string | null;
    trial?: boolean;
    payments?: { id: number; value: number; method: string | null; paidAt: string; validUntil: string | null }[];
}

interface SubscriptionState {
    data: Subscription | null;
    load: () => Promise<void>;
    /** Pergunta ao serviço de pagamento se a cobrança já caiu. */
    check: () => Promise<void>;
}

export const useSubscriptionStore = create<SubscriptionState>((set) => {
    const request = async (path: string, method: string) => {
        try {
            const res = await fetch(`${API_URL}${path}`, { method });
            // Servidor antigo ou fora do ar: segue sem aviso. Quem bloqueia de verdade é o servidor.
            if (res.ok) set({ data: await res.json() });
        } catch {
            // Sem internet: mantém o que já se sabe.
        }
    };
    return {
        data: null,
        load: () => request('/subscription', 'GET'),
        check: () => request('/subscription/check', 'POST'),
    };
});

/** '2027-01-30' vira '30/01/2027', sem passar por fuso horário. */
export const brDate = (day: string) => day.split('-').reverse().join('/');
