import React, { useState, useEffect } from 'react';
import { X, DollarSign, CreditCard, Smartphone, Calculator } from 'lucide-react';
import { API_URL } from '../config';
import { getRidParam } from '../utils/auth';

export const CloseTableModal = ({ onClose, onConfirm, order, tableNum }: any) => {
    // Totais
    const subtotal = order ? order.total : 0;
    // O subtotal já vem com o desconto da mesa abatido.
    const discount = order?.discount || 0;
    // Pago em partes pelo aplicativo do garçom: só o que falta é cobrado aqui.
    const alreadyPaid = order?.alreadyPaid || 0;
    const [tipString, setTipString] = useState(Math.max(0, subtotal * 0.1 - (order?.alreadyPaidTip || 0)).toFixed(2));
    const tip = Number(tipString) || 0;

    const [paymentMethods, setPaymentMethods] = useState<any[]>([]);
    const [paymentValues, setPaymentValues] = useState<Record<number, string>>({});

    useEffect(() => {
        // Define métodos fixos ao invés de buscar do backend
        const fixedMethods = [
            { id: 1, name: 'Dinheiro', type: 'CASH', active: true },
            { id: 2, name: 'PIX', type: 'PIX', active: true },
            { id: 3, name: 'Cartão', type: 'CARD', active: true }
        ];
        setPaymentMethods(fixedMethods);
    }, []);

    const handlePaymentChange = (id: number, value: string) => {
        setPaymentValues(prev => ({ ...prev, [id]: value }));
    };

    const getIconForType = (type: string) => {
        switch (type) {
            case 'CASH': return <DollarSign size={20} color="#4CAF50" />;
            case 'PIX': return <Smartphone size={20} color="#00BFA5" />;
            case 'CARD': return <CreditCard size={20} color="#1976D2" />;
            default: return <Calculator size={20} color="#666" />;
        }
    };

    // Cálculos
    const finalTotal = Math.max(0, subtotal - alreadyPaid) + tip;
    const totalPaid = Object.values(paymentValues).reduce((acc, val) => acc + (Number(val) || 0), 0);
    const change = totalPaid - finalTotal;
    const remaining = finalTotal - totalPaid;

    const handleFinish = () => {
        if (remaining > 0.01) {
            console.log(`Ainda faltam R$ ${remaining.toFixed(2)} para fechar a conta!`);
            return;
        }

        // Mapeia os valores pagos para enviar como object, separando Cash, Pix, Card
        // Se houver mais de um método do mesmo tipo, ele soma
        const paidSplit = {
            paidCash: 0,
            paidPix: 0,
            paidCard: 0
        };

        paymentMethods.forEach(method => {
            const val = Number(paymentValues[method.id]) || 0;
            if (val > 0) {
                if (method.type === 'CASH') paidSplit.paidCash += val;
                else if (method.type === 'PIX') paidSplit.paidPix += val;
                else if (method.type === 'CARD') paidSplit.paidCard += val;
            }
        });

        onConfirm({
            paidCash: paidSplit.paidCash,
            paidPix: paidSplit.paidPix,
            paidCard: paidSplit.paidCard,
            change: change > 0 ? change : 0,
            tip: tip
        });
    };

    return (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.7)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 9999 }}>
            <div style={{ width: '800px', backgroundColor: '#EEE', borderRadius: '4px', overflow: 'hidden', boxShadow: '0 10px 40px rgba(0,0,0,0.5)', fontFamily: 'Figtree, sans-serif' }}>

                {/* HEADER ESCURO */}
                <div style={{ backgroundColor: '#2A1440', color: 'white', padding: '15px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3 style={{ margin: 0, textTransform: 'uppercase' }}>FECHAR MESA {tableNum}</h3>
                    <X cursor="pointer" onClick={onClose} />
                </div>

                <div style={{ display: 'flex', height: 'min(540px, 80vh)' }}>

                    {/* ESQUERDA: RESUMO DO PEDIDO */}
                    <div style={{ flex: 1, backgroundColor: 'white', padding: '20px', borderRight: '1px solid #CCC', display: 'flex', flexDirection: 'column' }}>
                        <h4 style={{ margin: '0 0 15px 0', color: '#666', fontSize: '12px', fontWeight: 'bold' }}>PRODUTOS ADICIONADOS</h4>

                        <div style={{ flex: 1, overflowY: 'auto' }}>
                            {order?.items?.map((item: any, idx: number) => (
                                <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #F0F0F0', fontSize: '13px' }}>
                                    <span>{item.quantity}x {item.product?.name || item.name}</span>
                                    <span>R$ {(item.price * item.quantity).toFixed(2)}</span>
                                </div>
                            ))}
                        </div>

                        <div style={{ marginTop: '20px', borderTop: '2px solid #EEE', paddingTop: '10px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
                                <span>Subtotal</span>
                                <strong>R$ {(subtotal + discount).toFixed(2)}</strong>
                            </div>
                            {discount > 0 && (
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px', color: '#2F4A2B', fontWeight: 600 }}>
                                    <span>Desconto</span>
                                    <span>- R$ {discount.toFixed(2)}</span>
                                </div>
                            )}
                            {alreadyPaid > 0 && (
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px', color: '#2F4A2B', fontWeight: 600 }}>
                                    <span>Já pago</span>
                                    <span>- R$ {alreadyPaid.toFixed(2)}</span>
                                </div>
                            )}
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px', color: '#666', fontSize: '13px' }}>
                                <span>Gorjeta / Taxa</span>
                                <span>R$ {tip.toFixed(2)}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '24px', fontWeight: 'bold', color: '#333' }}>
                                <span>Total:</span>
                                <span>R$ {finalTotal.toFixed(2)}</span>
                            </div>
                        </div>
                    </div>

                    {/* DIREITA: FORMAS DE PAGAMENTO */}
                    <div style={{ flex: 1, backgroundColor: '#FAFAFA', padding: '20px', display: 'flex', flexDirection: 'column', gap: '15px' }}>
                        <h4 style={{ margin: '0', color: '#666', fontSize: '12px', fontWeight: 'bold' }}>PAGAMENTO</h4>

                        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            {paymentMethods.length === 0 ? (
                                <div style={{ color: '#999', fontSize: '12px', fontStyle: 'italic' }}>Carregando métodos...</div>
                            ) : (
                                paymentMethods.map(method => (
                                    <div key={method.id} style={{ background: 'white', padding: '10px', borderRadius: '4px', border: '1px solid #DDD', display: 'flex', alignItems: 'center' }}>
                                        {getIconForType(method.type)}
                                        <span style={{ marginLeft: 10, flex: 1, fontWeight: 'bold', color: '#555' }}>{method.name}</span>
                                        <input
                                            type="number"
                                            step="0.01"
                                            placeholder="0,00"
                                            value={paymentValues[method.id] !== undefined ? paymentValues[method.id] : ''}
                                            onChange={e => handlePaymentChange(method.id, e.target.value)}
                                            style={{ width: '100px', padding: '5px', fontSize: '16px', textAlign: 'right', border: '1px solid #CCC', borderRadius: 4 }}
                                        />
                                    </div>
                                ))
                            )}
                        </div>

                        {/* Taxa de Serviço */}
                        <div style={{ background: 'white', padding: '10px', borderRadius: '4px', border: '1px solid #DDD', display: 'flex', alignItems: 'center', marginTop: '10px' }}>
                            <Calculator size={20} color="#557550" />
                            <span style={{ marginLeft: 10, flex: 1, fontWeight: 'bold', color: '#555' }}>Taxa / Gorjeta (10%)</span>
                            <input
                                type="number"
                                step="0.01"
                                placeholder="0,00"
                                value={tipString}
                                onChange={e => setTipString(e.target.value)}
                                style={{ width: '100px', padding: '5px', fontSize: '16px', textAlign: 'right', border: '1px solid #CCC', borderRadius: 4 }}
                            />
                        </div>

                        {/* Resumo do Pagamento */}
                        <div style={{ marginTop: 'auto', background: '#EEE', padding: '15px', borderRadius: '4px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px', fontSize: '14px' }}>
                                <span>Pago até agora:</span>
                                <strong style={{ color: remaining > 0 ? '#D32F2F' : '#388E3C' }}>R$ {totalPaid.toFixed(2)}</strong>
                            </div>

                            {remaining > 0 ? (
                                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#D32F2F', fontWeight: 'bold' }}>
                                    <span>Faltam:</span>
                                    <span>R$ {remaining.toFixed(2)}</span>
                                </div>
                            ) : (
                                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#388E3C', fontWeight: 'bold', fontSize: '18px' }}>
                                    <span>Troco:</span>
                                    <span>R$ {change.toFixed(2)}</span>
                                </div>
                            )}
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                            <button onClick={onClose} style={{ padding: '12px 20px', border: '1px solid #CCC', background: 'white', borderRadius: 4, cursor: 'pointer' }}>Cancelar</button>
                            <button
                                onClick={handleFinish}
                                disabled={remaining > 0.01}
                                style={{
                                    padding: '12px 30px', border: 'none', borderRadius: 4, cursor: 'pointer', fontWeight: 'bold', color: 'white',
                                    backgroundColor: remaining > 0.01 ? '#999' : '#5B2A86'
                                }}
                            >
                                Fechar Mesa
                            </button>
                        </div>

                    </div>
                </div>
            </div>
        </div>
    );
};
