import React, { useState } from 'react';
import { X, DollarSign, CreditCard, Smartphone, Calculator, CheckCircle, AlertTriangle, ThumbsUp } from 'lucide-react';

export const NewCountModal = ({ onClose, onConfirm, theme, initialVal, totalSales, totalTips, deposits = 0, withdrawals = 0 }: any) => {
    // --- ESTADOS ---
    const [moneyCount, setMoneyCount] = useState('');
    const [pixCount, setPixCount] = useState('');
    const [cardCount, setCardCount] = useState('');
    const [tipsExpected, setTipsExpected] = useState<number | string>(totalTips || 0);

    // --- CÁLCULOS EM TEMPO REAL ---

    // 1. O que o sistema espera (Meta)
    const totalExpected = Number(initialVal || 0) + Number(totalSales || 0) + Number(tipsExpected || 0) + Number(deposits) - Number(withdrawals);

    // 2. O que o usuário contou (Realizado)
    const totalCounted = Number(moneyCount || 0) + Number(pixCount || 0) + Number(cardCount || 0);

    // 3. Diferença
    const difference = totalCounted - totalExpected;

    // Define a cor e o status
    const isMissing = difference < -0.01; // Margem de segurança para float
    const isSurplus = difference > 0.01;
    const statusColor = isMissing ? (theme?.primary || '#5B2A86') : '#00C853'; // Roxo se faltar, Verde se sobrar/igual

    // --- UTILS ---
    const money = (v: any) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v));

    const handleSubmit = () => {
        onConfirm({
            valConfDinheiro: moneyCount,
            valConfPix: pixCount,
            valConfCard: cardCount,
            valGorjetas: tipsExpected
        });
    };

    return (
        <div style={{
            position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.6)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999,
            backdropFilter: 'blur(3px)'
        }}>
            <div style={{
                backgroundColor: 'white', width: '550px', borderRadius: '16px',
                boxShadow: '0 20px 60px rgba(0,0,0,0.25)', overflow: 'hidden',
                animation: 'fadeIn 0.2s ease-out', display: 'flex', flexDirection: 'column', maxHeight: '90vh'
            }}>

                {/* CABEÇALHO */}
                <div style={{ padding: '20px 25px', backgroundColor: theme?.primary || '#5B2A86', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'white' }}>
                    <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <Calculator size={20} /> Fechamento de Caixa
                    </h3>
                    <button onClick={onClose} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'white' }}>
                        <X size={22} />
                    </button>
                </div>

                <div style={{ padding: '25px', overflowY: 'auto' }}>

                    {/* SEÇÃO 1: RESUMO DO SISTEMA (Compacto) */}
                    <div style={{ marginBottom: '20px', padding: '15px', backgroundColor: '#F9FAFB', borderRadius: '10px', border: '1px solid #EEE' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', color: '#666', marginBottom: '5px' }}>
                            <span>Fundo Inicial:</span>
                            <strong>{money(initialVal)}</strong>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', color: '#666', marginBottom: '10px' }}>
                            <span>Total de Vendas:</span>
                            <strong>{money(totalSales)}</strong>
                        </div>
                        {deposits > 0 && (
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', color: '#666', marginBottom: '10px' }}>
                                <span>Suprimentos:</span>
                                <strong>{money(deposits)}</strong>
                            </div>
                        )}
                        {withdrawals > 0 && (
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', color: '#666', marginBottom: '10px' }}>
                                <span>Sangrias:</span>
                                <strong>- {money(withdrawals)}</strong>
                            </div>
                        )}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13px', color: '#666', marginBottom: '10px' }}>
                            <span>10% (Gorjetas):</span>
                            <div style={{ display: 'flex', alignItems: 'center' }}>
                                <span style={{ marginRight: '5px' }}>R$</span>
                                <input 
                                    type="number" 
                                    value={tipsExpected} 
                                    onChange={(e) => setTipsExpected(e.target.value)}
                                    style={{ width: '80px', padding: '4px', borderRadius: '4px', border: '1px solid #CCC', textAlign: 'right' }}
                                />
                            </div>
                        </div>
                        <div style={{ borderTop: '1px dashed #DDD', paddingTop: '8px', display: 'flex', justifyContent: 'space-between', fontSize: '15px', color: '#333', fontWeight: 'bold' }}>
                            <span>Meta do Sistema (Esperado):</span>
                            <span>{money(totalExpected)}</span>
                        </div>
                    </div>

                    {/* SEÇÃO 2: INPUTS */}
                    <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#333', textTransform: 'uppercase', marginBottom: '10px', display: 'block' }}>
                        Sua Conferência (Preencha)
                    </label>

                    {/* Campo Dinheiro (Principal) */}
                    <div style={{ marginBottom: '15px' }}>
                        <div style={{
                            display: 'flex', alignItems: 'center',
                            border: '2px solid #EEE', borderRadius: '8px', padding: '0 15px', height: '55px',
                            backgroundColor: '#FFF'
                        }}>
                            <div style={{ display: 'flex', flexDirection: 'column', marginRight: '10px' }}>
                                <span style={{ fontSize: '10px', fontWeight: 'bold', color: '#888', textTransform: 'uppercase' }}>Dinheiro</span>
                                <DollarSign size={16} color="#4CAF50" />
                            </div>
                            <input
                                type="number" placeholder="0,00" value={moneyCount} onChange={(e) => setMoneyCount(e.target.value)}
                                style={{ border: 'none', width: '100%', height: '100%', fontSize: '20px', fontWeight: 'bold', color: '#333', outline: 'none' }}
                            />
                        </div>
                    </div>

                    {/* Campos Pix e Cartão */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #DDD', borderRadius: '8px', padding: '0 15px', height: '50px' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', marginRight: '10px' }}>
                                <span style={{ fontSize: '9px', fontWeight: 'bold', color: '#888', textTransform: 'uppercase' }}>Pix</span>
                                <Smartphone size={14} color="#00BFA5" />
                            </div>
                            <input type="number" placeholder="0,00" value={pixCount} onChange={(e) => setPixCount(e.target.value)} style={{ border: 'none', width: '100%', fontSize: '16px', outline: 'none' }} />
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #DDD', borderRadius: '8px', padding: '0 15px', height: '50px' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', marginRight: '10px' }}>
                                <span style={{ fontSize: '9px', fontWeight: 'bold', color: '#888', textTransform: 'uppercase' }}>Cartão</span>
                                <CreditCard size={14} color="#1976D2" />
                            </div>
                            <input type="number" placeholder="0,00" value={cardCount} onChange={(e) => setCardCount(e.target.value)} style={{ border: 'none', width: '100%', fontSize: '16px', outline: 'none' }} />
                        </div>
                    </div>

                </div>

                {/* --- BARRA DE STATUS DINÂMICA (AQUI ESTÁ A MUDANÇA) --- */}
                <div style={{
                    padding: '15px 25px',
                    backgroundColor: isMissing ? '#F3E5F5' : '#E8F5E9', // Fundo Roxo claro ou Verde claro
                    borderTop: `1px solid ${statusColor}`,
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    transition: 'all 0.3s'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        {isMissing ? <AlertTriangle size={24} color={statusColor} /> : <ThumbsUp size={24} color={statusColor} />}
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                            <span style={{ fontSize: '12px', color: statusColor, fontWeight: 'bold', textTransform: 'uppercase' }}>
                                {isMissing ? 'FALTANDO (Quebra de Caixa)' : isSurplus ? 'SOBRANDO' : 'CAIXA BATIDO'}
                            </span>
                            <span style={{ fontSize: '11px', color: '#666' }}>
                                {isMissing ? 'Verifique a contagem.' : 'Tudo certo.'}
                            </span>
                        </div>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '10px', color: '#888', fontWeight: 'bold', textTransform: 'uppercase' }}>Diferença</div>
                        <div style={{ fontSize: '24px', fontWeight: 'bold', color: statusColor }}>
                            {difference > 0 ? '+' : ''}{money(difference)}
                        </div>
                    </div>
                </div>

                {/* BOTÕES */}
                <div style={{ padding: '15px 25px', backgroundColor: '#FFF', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                    <button onClick={onClose} style={{ padding: '12px 20px', border: '1px solid #DDD', borderRadius: '8px', background: 'white', cursor: 'pointer', fontWeight: 'bold', color: '#666' }}>Cancelar</button>
                    <button onClick={handleSubmit} style={{ padding: '12px 25px', border: 'none', borderRadius: '8px', backgroundColor: theme?.primary || '#5B2A86', color: 'white', cursor: 'pointer', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <CheckCircle size={18} /> Fechar Caixa
                    </button>
                </div>
            </div>
        </div>
    );
};
