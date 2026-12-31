import React, { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { Field, Modal, brl } from './ui';

interface QuantityModalProps {
    product: any;
    onConfirm: (quantity: number, observation?: string) => void;
    onCancel: () => void;
}

/** Aparece ao escolher um produto. Use `key` com o produto para começar do zero a cada escolha. */
export const QuantityModal = ({ product, onConfirm, onCancel }: QuantityModalProps) => {
    const [quantity, setQuantity] = useState(1);
    const [observation, setObservation] = useState('');
    const step: React.CSSProperties = { width: 58, height: 58, borderRadius: '18px 4px 18px 4px', borderColor: '#8D7BA3' };

    return (
        <Modal title={product.name} onClose={onCancel} width={440} z={1100}>
            <form className="sv-form" onSubmit={(e) => { e.preventDefault(); onConfirm(quantity, observation.trim()); }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 20, padding: '8px 0' }}>
                    <button type="button" className="sv-icon" style={step} aria-label="Diminuir" disabled={quantity === 1} onClick={() => setQuantity(quantity - 1)}><Minus size={26} /></button>
                    <strong aria-live="polite" style={{ minWidth: 80, textAlign: 'center', fontSize: 44, lineHeight: 1 }}>{quantity}</strong>
                    <button type="button" className="sv-icon" style={step} aria-label="Aumentar" disabled={quantity === 999} onClick={() => setQuantity(quantity + 1)}><Plus size={26} /></button>
                </div>
                <Field label="Observação para a cozinha (opcional)">
                    <textarea className="sv-input" rows={2} maxLength={140} value={observation} onChange={(e) => setObservation(e.target.value)} placeholder="Ex.: sem cebola, ponto da carne" style={{ resize: 'none' }} />
                </Field>
                <button type="submit" autoFocus className="sv-btn big wide">Adicionar {brl(product.price * quantity)}</button>
            </form>
        </Modal>
    );
};
