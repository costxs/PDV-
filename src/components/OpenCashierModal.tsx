import React, { useState } from 'react';
import { api } from '../lib/api';
import { Field, Modal, MoneyInput } from './ui';

export const OpenCashierModal = ({ onClose, onDone }: { onClose: () => void; onDone: () => void }) => {
    const [value, setValue] = useState(0);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    const open = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const user = JSON.parse(localStorage.getItem('pdv_user') || '{}');
            await api('/cashier/open', 'POST', { initialVal: value, operator: user.name || user.username || 'Operador' });
            onDone();
        } catch (err) {
            setError((err as Error).message);
            setSaving(false);
        }
    };

    return (
        <Modal title="Abrir o caixa" onClose={onClose} width={440}>
            <form className="sv-form" onSubmit={open}>
                <Field label="Fundo de troco" help="Dinheiro que já está na gaveta. Pode ser zero." error={error}>
                    <MoneyInput autoFocus className="huge" value={value} onChange={setValue} />
                </Field>
                <button type="submit" className="sv-btn big wide" disabled={saving}>{saving ? 'Abrindo...' : 'Abrir o caixa'}</button>
            </form>
        </Modal>
    );
};
