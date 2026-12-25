import React, { useState, useEffect } from 'react';
import { X, Minus, Plus, Check } from 'lucide-react';

interface QuantityModalProps {
    isVisible: boolean;
    product: any;
    onConfirm: (quantity: number, observation?: string) => void;
    onCancel: () => void;
    theme?: any;
}

export const QuantityModal: React.FC<QuantityModalProps> = ({ isVisible, product, onConfirm, onCancel, theme }) => {
    const [quantity, setQuantity] = useState(1);
    const [observation, setObservation] = useState('');

    // Reset state when modal opens
    useEffect(() => {
        if (isVisible) {
            setQuantity(1);
            setObservation('');
        }
    }, [isVisible, product]);

    if (!isVisible || !product) return null;

    const handleIncrement = () => setQuantity(prev => prev + 1);
    const handleDecrement = () => setQuantity(prev => (prev > 1 ? prev - 1 : 1));

    const total = (product.price * quantity).toFixed(2);

    const defaultTheme = {
        primary: '#6200EE',
        surface: '#FFFFFF',
        bgApp: '#F4F6F8',
        textMain: '#212121'
    };

    const currentTheme = theme || defaultTheme;

    return (
        <div style={{
            position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.6)',
            display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 10000
        }}>
            <div style={{
                backgroundColor: currentTheme.surface,
                width: '400px',
                borderRadius: '12px',
                padding: '24px',
                boxShadow: '0 4px 20px rgba(0,0,0,0.2)',
                display: 'flex', flexDirection: 'column', gap: '20px'
            }}>
                {/* Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 'bold', color: currentTheme.textMain }}>
                        {product.name}
                    </h3>
                    <button onClick={onCancel} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#888' }}>
                        <X size={24} />
                    </button>
                </div>

                {/* Quantidade */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '20px', padding: '20px 0' }}>
                    <button
                        onClick={handleDecrement}
                        style={{
                            width: '50px', height: '50px',
                            borderRadius: '50%',
                            border: `1px solid #DDD`,
                            backgroundColor: '#F5F5F5',
                            cursor: 'pointer',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            color: currentTheme.textMain
                        }}
                    >
                        <Minus size={24} />
                    </button>

                    <div style={{ fontSize: '36px', fontWeight: 'bold', width: '80px', textAlign: 'center', color: currentTheme.textMain }}>
                        {quantity}
                    </div>

                    <button
                        onClick={handleIncrement}
                        style={{
                            width: '50px', height: '50px',
                            borderRadius: '50%',
                            border: `none`,
                            backgroundColor: currentTheme.primary || '#FF9800', // Fallback to orange if primary is not set
                            color: 'white',
                            cursor: 'pointer',
                            display: 'flex', alignItems: 'center', justifyContent: 'center'
                        }}
                    >
                        <Plus size={24} />
                    </button>
                </div>

                {/* Observação */}
                <div>
                    <label style={{ fontSize: '14px', color: '#666', marginBottom: '5px', display: 'block' }}>Observação (Opcional)</label>
                    <textarea
                        value={observation}
                        onChange={(e) => setObservation(e.target.value)}
                        placeholder="Ex: Sem cebola, ponto da carne..."
                        style={{
                            width: '100%', height: '80px',
                            padding: '10px',
                            borderRadius: '8px',
                            border: '1px solid #DDD',
                            resize: 'none',
                            fontFamily: 'inherit',
                            fontSize: '14px'
                        }}
                    />
                </div>

                {/* Total e Confirmar */}
                <div style={{ marginTop: '10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '15px', fontSize: '16px', fontWeight: 'bold', color: currentTheme.textMain }}>
                        <span>Total:</span>
                        <span>R$ {total}</span>
                    </div>

                    <button
                        onClick={() => onConfirm(quantity, observation)}
                        style={{
                            width: '100%',
                            padding: '15px',
                            backgroundColor: currentTheme.primary || '#FF9800',
                            color: 'white',
                            border: 'none',
                            borderRadius: '8px',
                            fontWeight: 'bold',
                            fontSize: '16px',
                            cursor: 'pointer',
                            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px'
                        }}
                    >
                        <Check size={20} />
                        ADICIONAR AO PEDIDO
                    </button>
                </div>

            </div>
        </div>
    );
};
