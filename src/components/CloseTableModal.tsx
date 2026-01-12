import React, { useState, useEffect } from 'react';
import { X, DollarSign, CreditCard, Smartphone, Calculator } from 'lucide-react';

export const CloseTableModal = ({ onClose, onConfirm, order, tableNum }: any) => {
    // Totais
    const subtotal = order ? order.total : 0;
    const [discount, setDiscount] = useState(0);
    const [tip, setTip] = useState(0); // 10% opcional

    // Pagamentos
    const [payCash, setPayCash] = useState('');
    const [payPix, setPayPix] = useState('');
    const [payCard, setPayCard] = useState('');

    // Cálculos
    const finalTotal = subtotal + tip - discount;
    const totalPaid = Number(payCash) + Number(payPix) + Number(payCard);
    const change = totalPaid - finalTotal;
    const remaining = finalTotal - totalPaid;

    const handleFinish = () => {
        if (remaining > 0.01) {
            alert(`Ainda faltam R$ ${remaining.toFixed(2)} para fechar a conta!`);
            return;
        }
        onConfirm({
            paidCash: Number(payCash),
            paidPix: Number(payPix),
            paidCard: Number(payCard),
            change: change > 0 ? change : 0
        });
    };

    return (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.7)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 9999 }}>
            <div style={{ width: '800px', backgroundColor: '#EEE', borderRadius: '4px', overflow: 'hidden', boxShadow: '0 10px 40px rgba(0,0,0,0.5)', fontFamily: 'sans-serif' }}>

                {/* HEADER ESCURO */}
                <div style={{ backgroundColor: '#333', color: 'white', padding: '15px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3 style={{ margin: 0, textTransform: 'uppercase' }}>FECHAR MESA {tableNum}</h3>
                    <X cursor="pointer" onClick={onClose} />
                </div>

                <div style={{ display: 'flex', height: '450px' }}>

                    {/* ESQUERDA: RESUMO DO PEDIDO */}
                    <div style={{ flex: 1, backgroundColor: 'white', padding: '20px', borderRight: '1px solid #CCC', display: 'flex', flexDirection: 'column' }}>
                        <h4 style={{ margin: '0 0 15px 0', color: '#666', fontSize: '12px', fontWeight: 'bold' }}>PRODUTOS ADICIONADOS</h4>

                        <div style={{ flex: 1, overflowY: 'auto' }}>
                            {order?.items?.map((item: any, idx: number) => (
                                <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #F0F0F0', fontSize: '13px' }}>
                                    <span>{item.quantity}x {item.product?.name}</span>
                                    <span>R$ {(item.price * item.quantity).toFixed(2)}</span>
                                </div>
                            ))}
                        </div>

                        <div style={{ marginTop: '20px', borderTop: '2px solid #EEE', paddingTop: '10px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
                                <span>Subtotal</span>
                                <strong>R$ {subtotal.toFixed(2)}</strong>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px', color: '#666', fontSize: '13px' }}>
                                <span>Gorjeta / Taxa</span>
                                <input
                                    type="number"
                                    placeholder="R$ 0,00"
                                    onChange={e => setTip(Number(e.target.value))}
                                    style={{ width: '80px', textAlign: 'right', border: '1px solid #DDD', borderRadius: 4 }}
                                />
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

                        {/* Dinheiro */}
                        <div style={{ background: 'white', padding: '10px', borderRadius: '4px', border: '1px solid #DDD', display: 'flex', alignItems: 'center' }}>
                            <DollarSign size={20} color="#4CAF50" />
                            <span style={{ marginLeft: 10, flex: 1, fontWeight: 'bold', color: '#555' }}>Dinheiro</span>
                            <input
                                type="number" placeholder="0,00" value={payCash} onChange={e => setPayCash(e.target.value)}
                                style={{ width: '100px', padding: '5px', fontSize: '16px', textAlign: 'right', border: '1px solid #CCC', borderRadius: 4 }}
                            />
                        </div>

                        {/* Pix */}
                        <div style={{ background: 'white', padding: '10px', borderRadius: '4px', border: '1px solid #DDD', display: 'flex', alignItems: 'center' }}>
                            <Smartphone size={20} color="#00BFA5" />
                            <span style={{ marginLeft: 10, flex: 1, fontWeight: 'bold', color: '#555' }}>Pix</span>
                            <input
                                type="number" placeholder="0,00" value={payPix} onChange={e => setPayPix(e.target.value)}
                                style={{ width: '100px', padding: '5px', fontSize: '16px', textAlign: 'right', border: '1px solid #CCC', borderRadius: 4 }}
                            />
                        </div>

                        {/* Cartão */}
                        <div style={{ background: 'white', padding: '10px', borderRadius: '4px', border: '1px solid #DDD', display: 'flex', alignItems: 'center' }}>
                            <CreditCard size={20} color="#1976D2" />
                            <span style={{ marginLeft: 10, flex: 1, fontWeight: 'bold', color: '#555' }}>Cartão</span>
                            <input
                                type="number" placeholder="0,00" value={payCard} onChange={e => setPayCard(e.target.value)}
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
                                    backgroundColor: remaining > 0.01 ? '#999' : '#FF9800'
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
