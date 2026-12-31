import React, { useState } from 'react';
import { api } from '../lib/api';
import { Field, Modal, MoneyInput, brl } from './ui';

/** Sangria (tira dinheiro da gaveta) ou suprimento (coloca). */
export const CashMovementModal = ({ type, drawer, onClose, onDone }: { type: 'SANGRIA' | 'SUPRIMENTO'; drawer: number; onClose: () => void; onDone: () => void }) => {
    const [amount, setAmount] = useState(0);
    const [reason, setReason] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const out = type === 'SANGRIA';
    const after = Math.round((drawer + (out ? -amount : amount)) * 100) / 100;

    const save = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            await api('/cashier/movements', 'POST', { type, amount, reason: reason.trim() || undefined });
            onDone();
        } catch (err) {
            setError((err as Error).message);
            setSaving(false);
        }
    };

    return (
        <Modal title={out ? 'Sangria' : 'Suprimento'} onClose={onClose} width={440}>
            <form className="sv-form" onSubmit={save}>
                <p className="sv-muted">{out ? 'Dinheiro que sai da gaveta: cofre, banco, pagamento de fornecedor.' : 'Dinheiro que entra na gaveta sem ser venda: troco, reforço.'}</p>
                <Field label="Valor" error={after < 0 ? `Pelo sistema há ${brl(drawer)} em dinheiro na gaveta.` : ''} help={`Na gaveta depois disso: ${brl(after)}`}>
                    <MoneyInput autoFocus className="huge" value={amount} onChange={(v) => { setAmount(v); setError(''); }} />
                </Field>
                <Field label="Motivo (opcional)"><input className="sv-input" value={reason} maxLength={140} onChange={(e) => setReason(e.target.value)} placeholder={out ? 'Ex.: depósito no banco' : 'Ex.: troco'} /></Field>
                {error && <p role="alert" style={{ color: '#C62828', fontWeight: 600 }}>{error}</p>}
                <button type="submit" className="sv-btn big wide" disabled={saving || amount <= 0 || after < 0}>{saving ? 'Registrando...' : out ? 'Registrar sangria' : 'Registrar suprimento'}</button>
            </form>
        </Modal>
    );
};
