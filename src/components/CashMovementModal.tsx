import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { API_URL } from '../config';

const LEAF = '16px 4px 16px 4px';
const money = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Sangria (tira dinheiro da gaveta) ou suprimento (coloca). */
export const CashMovementModal = ({ type, drawer, onClose, onDone }: { type: 'SANGRIA' | 'SUPRIMENTO'; drawer: number; onClose: () => void; onDone: () => void }) => {
    const [value, setValue] = useState('');
    const [reason, setReason] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const out = type === 'SANGRIA';
    // Digita só números: 1250 vira 12,50, como nas maquininhas.
    const amount = Number(value || 0) / 100;
    const after = drawer + (out ? -amount : amount);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    const save = async (e: React.FormEvent) => {
        e.preventDefault();
        if (saving || amount <= 0) return;
        setSaving(true);
        setError('');
        try {
            const res = await fetch(`${API_URL}/cashier/movements`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ type, amount, reason: reason.trim() || undefined }),
            });
            if (res.ok) return onDone();
            const data = await res.json().catch(() => null);
            setError(data?.error || 'Não foi possível registrar.');
        } catch {
            setError('Sem conexão com o servidor. Nada foi registrado.');
        } finally {
            setSaving(false);
        }
    };

    const ready = !saving && amount > 0 && after >= -0.001;
    return (
        <div onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }} style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(42, 20, 64, 0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '20px' }}>
            <form onSubmit={save} role="dialog" aria-modal="true" aria-label={out ? 'Sangria' : 'Suprimento'} style={{ width: '100%', maxWidth: '440px', backgroundColor: 'white', borderRadius: '32px 8px 32px 8px', padding: '24px 28px', boxSizing: 'border-box', color: '#2A1440', textAlign: 'left' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h2 style={{ margin: 0, fontSize: '30px', color: '#5B2A86' }}>{out ? 'Sangria' : 'Suprimento'}</h2>
                    <button type="button" onClick={onClose} aria-label="Fechar" style={{ width: '40px', height: '40px', border: 'none', background: 'none', cursor: 'pointer', color: '#4A3560' }}><X size={24} /></button>
                </div>
                <p style={{ margin: '4px 0 18px', fontSize: '15px', color: '#4A3560' }}>{out ? 'Dinheiro que sai da gaveta: cofre, banco, pagamento de fornecedor.' : 'Dinheiro que entra na gaveta sem ser venda: troco, reforço.'}</p>
                <label style={{ display: 'block', fontSize: '14px', fontWeight: 600, color: '#4A3560' }}>
                    Valor
                    <input autoFocus inputMode="numeric" value={money(amount)} onChange={(e) => { setValue(e.target.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 9)); setError(''); }} style={{ display: 'block', width: '100%', marginTop: '6px', padding: '13px 14px', border: '1px solid #8D7BA3', borderRadius: LEAF, fontSize: '26px', fontWeight: 700, color: '#2A1440', boxSizing: 'border-box' }} />
                </label>
                <label style={{ display: 'block', marginTop: '14px', fontSize: '14px', fontWeight: 600, color: '#4A3560' }}>
                    Motivo (opcional)
                    <input value={reason} maxLength={140} onChange={(e) => setReason(e.target.value)} style={{ display: 'block', width: '100%', marginTop: '6px', padding: '13px 14px', border: '1px solid #8D7BA3', borderRadius: LEAF, fontSize: '16px', color: '#2A1440', boxSizing: 'border-box' }} />
                </label>
                <p style={{ margin: '16px 0', fontSize: '15px', color: after < -0.001 ? '#C62828' : '#4A3560' }}>
                    {after < -0.001 ? `Pelo sistema há ${money(drawer)} em dinheiro na gaveta.` : `Na gaveta depois disso: ${money(after)}`}
                </p>
                {error && <p role="alert" style={{ margin: '0 0 12px', color: '#C62828', fontSize: '15px', fontWeight: 600 }}>{error}</p>}
                <button type="submit" disabled={!ready} style={{ width: '100%', height: '50px', border: 'none', borderRadius: LEAF, backgroundColor: ready ? '#5B2A86' : '#DDD3E8', color: ready ? 'white' : '#5F5170', fontSize: '16px', fontWeight: 700, cursor: ready ? 'pointer' : 'not-allowed' }}>
                    {out ? 'Registrar sangria' : 'Registrar suprimento'}
                </button>
            </form>
        </div>
    );
};
