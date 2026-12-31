import React, { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { API_URL } from '../config';
import { useSettingsStore } from '../store/useSettingsStore';
import { brDate, useSubscriptionStore } from '../store/useSubscriptionStore';
import { SalviaLogo } from './SalviaLogo';

const LEAF = '16px 4px 16px 4px';
const money = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const METHODS: Record<string, string> = { PIX: 'Pix', CREDIT_CARD: 'Cartão de crédito', DEBIT_CARD: 'Cartão de débito', BOLETO: 'Boleto' };
const primaryButton: React.CSSProperties = { height: '50px', padding: '0 24px', border: 'none', borderRadius: LEAF, backgroundColor: '#5B2A86', color: 'white', fontSize: '16px', fontWeight: 700, cursor: 'pointer' };
const plainButton: React.CSSProperties = { ...primaryButton, backgroundColor: 'white', color: '#2A1440', border: '1px solid #8D7BA3' };

const days = (n: number) => `${n} ${n === 1 ? 'dia' : 'dias'}`;
const until = (day: string) => Math.round((Date.parse(day) - Date.parse(new Date().toLocaleDateString('en-CA'))) / 86400000);

/** Botão de pagar. A escolha entre Pix, débito e crédito acontece na página do serviço de pagamento. */
const PayBox = () => {
    const { data, check } = useSubscriptionStore();
    const savedCnpj = useSettingsStore((s) => s.printOptions?.cnpj ?? '');
    const [document, setDocument] = useState(savedCnpj);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [url, setUrl] = useState<string | null>(null);
    const paidUntil = useRef(data?.validUntil);

    // Depois de abrir a página de pagamento, pergunta sozinho se já caiu.
    useEffect(() => {
        if (!url) return;
        const timer = setInterval(check, 8000);
        return () => clearInterval(timer);
    }, [url, check]);

    useEffect(() => {
        if (url && data && paidUntil.current && data.validUntil > paidUntil.current) {
            setUrl(null);
            toast.success(`Pagamento recebido. Acesso liberado até ${brDate(data.validUntil)}.`);
        }
        paidUntil.current = data?.validUntil;
    }, [data?.validUntil]);

    if (!data) return null;
    if (!data.canPay) {
        return <p style={{ margin: 0, color: '#5F5170', fontSize: '15px' }}>O pagamento pelo sistema ainda não está ligado. Fale com o suporte da Sálvia.</p>;
    }

    const pay = async () => {
        setBusy(true);
        setError('');
        try {
            const res = await fetch(`${API_URL}/subscription/pay`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data.needsDocument ? { document } : {}),
            });
            const body = await res.json().catch(() => null);
            if (!res.ok) {
                setError(body?.error || 'Não foi possível abrir o pagamento.');
                return;
            }
            setUrl(body.url);
            window.open(body.url, '_blank', 'noopener');
        } catch {
            setError('Sem conexão com o servidor. Tente de novo.');
        } finally {
            setBusy(false);
        }
    };

    if (url) {
        return (
            <div role="status">
                <p style={{ margin: '0 0 14px', color: '#2A1440', fontSize: '16px', lineHeight: 1.5 }}>
                    A página de pagamento abriu no navegador. Assim que o pagamento cair, esta tela se atualiza sozinha.
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                    <button type="button" style={primaryButton} onClick={check}>Já paguei, conferir</button>
                    <a href={url} target="_blank" rel="noopener noreferrer" style={{ ...plainButton, display: 'inline-flex', alignItems: 'center', textDecoration: 'none', boxSizing: 'border-box' }}>Abrir a página de novo</a>
                </div>
            </div>
        );
    }

    return (
        <form onSubmit={(e) => { e.preventDefault(); if (!busy) pay(); }}>
            {data.needsDocument && (
                <label style={{ display: 'block', marginBottom: '14px', fontSize: '14px', fontWeight: 600, color: '#4A3560' }}>
                    CPF ou CNPJ de quem paga
                    <input
                        value={document} onChange={(e) => { setDocument(e.target.value); setError(''); }} maxLength={20} required
                        style={{ display: 'block', width: '100%', maxWidth: '320px', marginTop: '6px', padding: '13px 14px', border: `1px solid ${error ? '#C62828' : '#8D7BA3'}`, borderRadius: LEAF, fontSize: '16px', color: '#2A1440', boxSizing: 'border-box' }}
                    />
                </label>
            )}
            {error && <p role="alert" style={{ margin: '0 0 12px', color: '#C62828', fontSize: '14px', fontWeight: 600 }}>{error}</p>}
            <button type="submit" disabled={busy} style={{ ...primaryButton, opacity: busy ? 0.6 : 1 }}>{busy ? 'Abrindo...' : `Pagar ${money(data.price)}`}</button>
            <p style={{ margin: '10px 0 0', color: '#5F5170', fontSize: '14px' }}>Pix, cartão de débito ou de crédito. Vale para todos os usuários do restaurante por 30 dias.</p>
        </form>
    );
};

/** Faixa abaixo do menu, só quando falta pouco para vencer ou já venceu. */
export const SubscriptionBar = ({ onOpen }: { onOpen: () => void }) => {
    const data = useSubscriptionStore((s) => s.data);
    if (!data?.warn || !data.payments) return null;
    const late = data.state !== 'active';
    const left = until(data.blocksOn);
    return (
        <div role="status" style={{ flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: '6px 16px', padding: '8px 20px', backgroundColor: late ? '#F6D9D6' : '#E0D3F0', color: late ? '#8C1D18' : '#2A1440', fontSize: '15px', fontWeight: 600 }}>
            <span>
                {late
                    ? `A assinatura venceu em ${brDate(data.validUntil)}. ${left > 0 ? `O acesso para em ${days(left)}.` : 'Regularize para não perder o acesso.'}`
                    : data.daysLeft <= 0 ? 'A assinatura vence hoje.' : `A assinatura vence em ${days(data.daysLeft)}.`}
            </span>
            <button type="button" onClick={onOpen} style={{ height: '34px', padding: '0 16px', border: 'none', borderRadius: '12px 3px 12px 3px', backgroundColor: late ? '#8C1D18' : '#5B2A86', color: 'white', fontSize: '14px', fontWeight: 700, cursor: 'pointer' }}>
                {data.canPay ? 'Pagar' : 'Ver'}
            </button>
        </div>
    );
};

/** Ajustes > Assinatura. */
export const SubscriptionSettings = () => {
    const { data, load } = useSubscriptionStore();
    useEffect(() => { load(); }, [load]);
    if (!data?.payments) return <p style={{ color: '#5F5170' }}>Não foi possível carregar a assinatura. Confira a conexão com a internet.</p>;

    const status = data.state === 'active'
        ? `${data.trial ? 'Período grátis' : 'Em dia'}. Acesso até ${brDate(data.validUntil)}.`
        : `Venceu em ${brDate(data.validUntil)}. O acesso para em ${brDate(data.blocksOn)}.`;

    return (
        <div style={{ maxWidth: '620px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <section style={{ backgroundColor: 'white', border: '1px solid #DDD3E8', borderRadius: '24px 6px 24px 6px', padding: '28px' }}>
                <h3 style={{ margin: '0 0 6px', fontSize: '26px', color: '#5B2A86' }}>{money(data.price)} por mês</h3>
                <p style={{ margin: '0 0 22px', fontSize: '16px', fontWeight: 600, color: data.state === 'active' ? '#2F4A2B' : '#8C1D18' }}>{status}</p>
                <PayBox />
                <p style={{ margin: '14px 0 0', color: '#5F5170', fontSize: '14px' }}>Pagar antes do vencimento não perde dias: os 30 novos contam a partir da data atual de vencimento.</p>
            </section>
            {data.payments.length > 0 && (
                <section>
                    <h3 style={{ margin: '0 0 10px', fontSize: '20px', color: '#2A1440' }}>Pagamentos</h3>
                    {data.payments.map((p) => (
                        <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', gap: '16px', padding: '12px 0', borderBottom: '1px solid #DDD3E8', fontSize: '15px', color: '#2A1440' }}>
                            <span>{new Date(p.paidAt).toLocaleDateString('pt-BR')}{p.method && METHODS[p.method] ? `, ${METHODS[p.method]}` : ''}</span>
                            <strong>{money(p.value)}</strong>
                        </div>
                    ))}
                </section>
            )}
        </div>
    );
};

/** Troca o sistema pela tela de pagamento quando a carência acaba. */
export const SubscriptionGate = ({ children }: { children: React.ReactNode }) => {
    const { data, load } = useSubscriptionStore();
    const blocked = data?.state === 'blocked';

    useEffect(() => {
        load();
        window.addEventListener('pdv-subscription-blocked', load);
        return () => window.removeEventListener('pdv-subscription-blocked', load);
    }, [load]);

    // Bloqueado, confere sempre: outra pessoa pode ter pago em outro aparelho.
    useEffect(() => {
        const timer = setInterval(load, blocked ? 20000 : 30 * 60000);
        return () => clearInterval(timer);
    }, [blocked, load]);

    if (!blocked) return <>{children}</>;
    return (
        <main style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px', boxSizing: 'border-box', backgroundColor: '#F4F1F9', fontFamily: 'Figtree, sans-serif' }}>
            <div style={{ width: '100%', maxWidth: '520px', backgroundColor: 'white', borderRadius: '40px 8px 40px 8px', padding: '40px', boxSizing: 'border-box' }}>
                <SalviaLogo height={48} />
                <h1 style={{ margin: '28px 0 10px', fontSize: '36px', lineHeight: 1.1, color: '#2A1440' }}>Acesso pausado</h1>
                <p style={{ margin: '0 0 24px', fontSize: '16px', lineHeight: 1.5, color: '#4A3560' }}>
                    A assinatura venceu em {brDate(data.validUntil)} e os 5 dias de carência acabaram. Suas mesas, vendas e produtos continuam guardados.
                </p>
                {data.payments
                    ? <PayBox />
                    : <p style={{ margin: 0, fontSize: '16px', fontWeight: 600, color: '#2A1440' }}>Peça ao administrador do restaurante para fazer o pagamento. O acesso volta sozinho.</p>}
                <button
                    type="button"
                    onClick={() => { localStorage.removeItem('pdv_user'); localStorage.removeItem('pdv_token'); window.location.reload(); }}
                    style={{ marginTop: '28px', padding: '8px 0', background: 'none', border: 'none', color: '#5B2A86', fontSize: '15px', fontWeight: 600, textDecoration: 'underline', cursor: 'pointer' }}
                >
                    Entrar com outra conta
                </button>
            </div>
        </main>
    );
};
