import React, { useState, useEffect } from 'react';
import { Plus, Unlock, Lock, History, AlertCircle } from 'lucide-react';
import { OpenCashierModal } from '../components/OpenCashierModal';
import { NewCountModal } from '../components/NewCountModal';

const API_URL = 'http://localhost:3001';

export const CashierView: React.FC<any> = ({ theme }) => {
    // Estado do Caixa (Vem do Backend)
    const [activeCashier, setActiveCashier] = useState<any>(null);
    const [history, setHistory] = useState<any[]>([]);

    // Controles de Modal
    const [isOpenModalVisible, setIsOpenModalVisible] = useState(false);
    const [isCloseModalVisible, setIsCloseModalVisible] = useState(false);

    // Carrega dados ao abrir a tela
    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            // 1. Verifica se tem caixa aberto
            const resStatus = await fetch(`${API_URL}/cashier/status`);
            const dataStatus = await resStatus.json();
            setActiveCashier(dataStatus); // Se null, caixa está fechado

            // 2. Carrega histórico
            const resHist = await fetch(`${API_URL}/cashier/history`);
            const dataHist = await resHist.json();
            setHistory(dataHist);
        } catch (error) {
            console.error("Erro ao conectar no servidor:", error);
        }
    };

    // Ação: Abrir Caixa
    const handleOpenConfirm = async (initialValue: string) => {
        const res = await fetch(`${API_URL}/cashier/open`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ initialVal: initialValue, operator: 'Douglas' })
        });

        if (res.ok) {
            setIsOpenModalVisible(false);
            loadData(); // Recarrega a tela para mostrar o estado "Aberto"
        } else {
            alert("Erro ao abrir caixa. Verifique se já não está aberto.");
        }
    };

    // Ação: Fechar Caixa
    const handleCloseConfirm = async (data: any) => {
        if (!activeCashier) return;

        try {
            const res = await fetch(`${API_URL}/cashier/close`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    cashierId: activeCashier.id,
                    // Pegando os valores do novo Modal
                    finalVal: data.valConfDinheiro || 0, // Valor do Dinheiro
                    finalPix: data.valConfPix || 0,      // Valor do Pix
                    finalCard: data.valConfCard || 0     // Valor do Cartão
                })
            });

            if (res.ok) {
                setIsCloseModalVisible(false); // Fecha o modal
                loadData(); // Atualiza a tela
            } else {
                alert("Erro ao fechar caixa. Tente novamente.");
            }
        } catch (err) {
            console.error(err);
            alert("Erro de conexão ao fechar caixa.");
        }
    };

    // Formatadores
    const money = (val: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);
    const date = (dateStr: string) => new Date(dateStr).toLocaleString('pt-BR', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '30px', maxWidth: '900px', margin: '0 auto' }}>

            {/* === ÁREA PRINCIPAL (STATUS DO CAIXA) === */}
            <div style={{
                backgroundColor: 'white',
                borderRadius: '12px',
                padding: '40px',
                border: '1px solid #E0E0E0',
                boxShadow: '0 4px 20px rgba(0,0,0,0.03)',
                textAlign: 'center'
            }}>
                {activeCashier ? (
                    // --- ESTADO: CAIXA ABERTO ---
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px' }}>
                        <div style={{ padding: '15px', background: '#E8F5E9', borderRadius: '50%', marginBottom: '10px' }}>
                            <Unlock size={40} color="#00C853" />
                        </div>

                        <div>
                            <h2 style={{ fontSize: '24px', color: '#2E7D32', margin: 0, fontWeight: 'bold' }}>Caixa Aberto</h2>
                            <p style={{ color: '#666', marginTop: '5px' }}>
                                Iniciado às {date(activeCashier.openedAt)} com <strong>{money(activeCashier.initialVal)}</strong>
                            </p>
                        </div>

                        <div style={{ height: '1px', width: '100%', background: '#F0F0F0' }} />

                        <div style={{ display: 'flex', gap: '15px' }}>
                            <button
                                onClick={() => setIsCloseModalVisible(true)}
                                style={{
                                    backgroundColor: '#FF5252', color: 'white', border: 'none', padding: '12px 25px',
                                    borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '10px', fontSize: '15px'
                                }}
                            >
                                <Lock size={18} />
                                Realizar Fechamento
                            </button>
                        </div>
                    </div>
                ) : (
                    // --- ESTADO: CAIXA FECHADO ---
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px' }}>
                        <div style={{ padding: '15px', background: '#F5F5F5', borderRadius: '50%', marginBottom: '10px' }}>
                            <Lock size={40} color="#9E9E9E" />
                        </div>

                        <div>
                            <h2 style={{ fontSize: '24px', color: '#424242', margin: 0, fontWeight: 'bold' }}>Caixa Fechado</h2>
                            <p style={{ color: '#888', marginTop: '5px', maxWidth: '400px' }}>
                                É necessário abrir o caixa para começar a registrar vendas.
                            </p>
                        </div>

                        <button
                            onClick={() => setIsOpenModalVisible(true)}
                            style={{
                                backgroundColor: theme.primary, color: 'white', border: 'none', padding: '14px 35px',
                                borderRadius: '30px', cursor: 'pointer', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '10px', fontSize: '16px',
                                boxShadow: '0 4px 15px rgba(98, 0, 238, 0.3)'
                            }}
                        >
                            <Plus size={22} />
                            Abrir Novo Caixa
                        </button>
                    </div>
                )}
            </div>

            {/* === ÁREA SECUNDÁRIA (HISTÓRICO) === */}
            <div>
                <h3 style={{ fontSize: '16px', color: '#555', marginBottom: '15px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <History size={18} /> Últimos Fechamentos
                </h3>
                <div style={{ backgroundColor: 'white', borderRadius: '8px', border: '1px solid #DDD', overflow: 'hidden' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', padding: '15px 20px', backgroundColor: '#F9FAFB', borderBottom: '1px solid #EEE', color: '#999', fontSize: '12px', fontWeight: 'bold', textTransform: 'uppercase' }}>
                        <div>Abertura</div>
                        <div>Fechamento</div>
                        <div style={{ textAlign: 'right' }}>Fundo Inicial</div>
                        <div style={{ textAlign: 'right' }}>Fechamento</div>
                    </div>
                    {history.length > 0 ? history.map((item: any) => (
                        <div key={item.id} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', padding: '15px 20px', borderBottom: '1px solid #EEE', alignItems: 'center', fontSize: '13px', color: '#333' }}>
                            <div style={{ fontWeight: 'bold' }}>{date(item.openedAt)}</div>
                            <div style={{ color: '#666' }}>{item.closedAt ? date(item.closedAt) : '-'}</div>
                            <div style={{ textAlign: 'right', color: '#666' }}>{money(item.initialVal)}</div>
                            <div style={{ textAlign: 'right', fontWeight: 'bold', color: theme.primary }}>
                                {item.finalVal ? money(item.finalVal) : '-'}
                            </div>
                        </div>
                    )) : (
                        <div style={{ padding: '20px', textAlign: 'center', color: '#999', fontSize: '13px' }}>Nenhum histórico encontrado.</div>
                    )}
                </div>
            </div>

            {/* === MODAIS === */}
            {isOpenModalVisible && (
                <OpenCashierModal
                    onClose={() => setIsOpenModalVisible(false)}
                    onConfirm={handleOpenConfirm}
                    theme={theme}
                />
            )}

            {isCloseModalVisible && activeCashier && (
                <NewCountModal
                    onClose={() => setIsCloseModalVisible(false)}
                    onConfirm={handleCloseConfirm}
                    theme={theme}
                    // --- NOVAS PROPS ---
                    initialVal={activeCashier.initialVal}
                    totalSales={activeCashier.totalSales || 0} // Vem do backend agora
                />
            )}
        </div>
    );
};
