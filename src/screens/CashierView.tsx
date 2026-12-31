import React, { useState, useEffect } from 'react';
import { Plus, Unlock, Lock, History, AlertCircle, Printer, Clock } from 'lucide-react';
import { OpenCashierModal } from '../components/OpenCashierModal';
import { NewCountModal } from '../components/NewCountModal';
import { CashMovementModal } from '../components/CashMovementModal';
import { useAlertStore } from '../store/useAlertStore';
import { generateCashierReportData, generateCashierReportHTML } from '../utils/printer';

import { API_URL } from '../config';

export const CashierView: React.FC<any> = ({ theme }) => {
    // Estado do Caixa (Vem do Backend)
    const [activeCashier, setActiveCashier] = useState<any>(null);
    const [history, setHistory] = useState<any[]>([]);
    const [tipsData, setTipsData] = useState<any>({ total: 0, byWaiter: [] });
    const [shifts, setShifts] = useState<any[]>([]);
    const [selectedShift, setSelectedShift] = useState<any>(null);

    // Controles de Modal
    const [isOpenModalVisible, setIsOpenModalVisible] = useState(false);
    const [isCloseModalVisible, setIsCloseModalVisible] = useState(false);
    const [movementType, setMovementType] = useState<'SANGRIA' | 'SUPRIMENTO' | null>(null);
    const { showAlert, showConfirm } = useAlertStore();

    // Carrega dados ao abrir a tela ou mudar jornada
    useEffect(() => {
        loadData();
    }, [selectedShift]);

    const loadData = async () => {
        try {
            const userStr = localStorage.getItem('pdv_user');
            const rid = userStr ? JSON.parse(userStr).restaurantId : '';
            const ridParam = rid ? `?rid=${rid}` : '';
            
            const shiftParams = selectedShift ? `&start=${selectedShift.startTime}&end=${selectedShift.endTime}` : '';

            const resStatus = await fetch(`${API_URL}/cashier/status${ridParam}${shiftParams}`);
            const dataStatus = await resStatus.json();
            setActiveCashier(dataStatus);

            const resHist = await fetch(`${API_URL}/cashier/history${ridParam}`);
            const dataHist = await resHist.json();
            setHistory(dataHist);

            const resTips = await fetch(`${API_URL}/cashier/tips${ridParam}${shiftParams}`);
            const dataTips = await resTips.json();
            setTipsData(dataTips);

            const resShifts = await fetch(`${API_URL}/shifts${ridParam}`);
            const dataShifts = await resShifts.json();
            setShifts(dataShifts);
        } catch (error) {
            console.error("Erro ao conectar no servidor:", error);
        }
    };

    const handleOpenConfirm = async (initialValue: string) => {
        const userStr = localStorage.getItem('pdv_user');
        const user = userStr ? JSON.parse(userStr) : {};
        const restaurantId = user.restaurantId || null;
        const operator = user.name || user.username || 'Operador';

        const res = await fetch(`${API_URL}/cashier/open`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ initialVal: initialValue, operator, restaurantId })
        });

        if (res.ok) {
            setIsOpenModalVisible(false);
            loadData();
        } else {
            console.error("Erro ao abrir caixa.");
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
                    finalVal: (Number(data.valConfDinheiro) + Number(data.valConfPix) + Number(data.valConfCard)) || 0,
                    finalCash: data.valConfDinheiro || 0,
                    finalPix: data.valConfPix || 0,
                    finalCard: data.valConfCard || 0
                })
            });

            if (res.ok) {
                const closedData = await res.json();
                setIsCloseModalVisible(false); // Fecha o modal
                // Pergunta se deseja imprimir o relatório
                showConfirm("Caixa fechado com sucesso! Deseja imprimir o relatório de fechamento?", () => {
                    handlePrintReport(closedData.id);
                });
            } else {
                showAlert("Erro ao fechar caixa. Tente novamente.");
            }
        } catch (err) {
            console.error(err);
            showAlert("Erro de conexão ao fechar caixa.");
        }
    };

    const handlePrintReport = async (cashierId: number) => {
        try {
            const res = await fetch(`${API_URL}/cashier/${cashierId}/report`);
            const data = await res.json();

            if (!res.ok) throw new Error("Erro ao buscar dados do relatório");

            const { cashier, system } = data;
            
            if ((window as any).electronAPI && ((window as any).electronAPI.imprimirDadosPos || (window as any).electronAPI.print)) {
                const { useSettingsStore } = await import('../store/useSettingsStore');
                const { printers } = useSettingsStore.getState();
                
                const cashierPrinters = printers.length > 0 ? printers : [{ printerName: 'Caixa', paperSize: '58mm' }];
                
                for (const printer of cashierPrinters) {
                    const is80 = printer.paperSize === '80mm';
                    
                    if (is80) {
                        const htmlStr = generateCashierReportHTML(cashier, system, '80mm');
                        if ((window as any).electronAPI.print) {
                            await (window as any).electronAPI.print(htmlStr, printer.printerName, '80mm');
                        }
                    } else {
                        const dataToPrint = generateCashierReportData(cashier, system, '58mm');
                        if ((window as any).electronAPI.imprimirDadosPos) {
                            await (window as any).electronAPI.imprimirDadosPos(dataToPrint, printer.printerName, '58mm');
                        }
                    }
                }
                
                showAlert("Relatório enviado para a impressora!");
            } else {
                showAlert("Impressão indisponível. Funcionalidade apenas via Electron.");
            }
        } catch (err) {
            console.error(err);
            showAlert("Erro ao imprimir relatório.");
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

                        {/* SELETOR DE JORNADA (SHIFT) */}
                        <div style={{ marginBottom: '10px', display: 'flex', gap: '10px', alignItems: 'center', backgroundColor: '#F5F5F5', padding: '10px 15px', borderRadius: '30px' }}>
                            <Clock size={16} color="#666" />
                            <span style={{ fontSize: '12px', color: '#666', fontWeight: 'bold', textTransform: 'uppercase' }}>Filtrar Jornada:</span>
                            <div style={{ display: 'flex', gap: '5px' }}>
                                <button 
                                    onClick={() => setSelectedShift(null)}
                                    style={{
                                        padding: '5px 12px', borderRadius: '15px', border: '1px solid #DDD', cursor: 'pointer', fontSize: '11px', fontWeight: 'bold',
                                        background: selectedShift === null ? '#5B2A86' : 'white',
                                        color: selectedShift === null ? 'white' : '#666'
                                    }}
                                >
                                    TUDO
                                </button>
                                {shifts.map(s => (
                                    <button 
                                        key={s.id}
                                        onClick={() => setSelectedShift(s)}
                                        style={{
                                            padding: '5px 12px', borderRadius: '15px', border: '1px solid #DDD', cursor: 'pointer', fontSize: '11px', fontWeight: 'bold',
                                            background: selectedShift?.id === s.id ? '#5B2A86' : 'white',
                                            color: selectedShift?.id === s.id ? 'white' : '#666'
                                        }}
                                    >
                                        {s.name.toUpperCase()}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div>
                            <h2 style={{ fontSize: '24px', color: '#2E7D32', margin: 0, fontWeight: 'bold' }}>Caixa Aberto</h2>
                            <p style={{ color: '#666', marginTop: '5px' }}>
                                Iniciado às {date(activeCashier.openedAt)} com <strong>{money(activeCashier.initialVal)}</strong>
                            </p>
                        </div>

                        <div style={{ height: '1px', width: '100%', background: '#F0F0F0' }} />

                        {activeCashier.drawer !== undefined && (
                            <div>
                                <div style={{ fontSize: '15px', color: '#4A3560' }}>Dinheiro na gaveta</div>
                                <div style={{ fontSize: '34px', fontWeight: 700, color: '#2A1440' }}>{money(activeCashier.drawer)}</div>
                            </div>
                        )}

                        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '12px' }}>
                            {activeCashier.drawer !== undefined && ([['SANGRIA', 'Sangria'], ['SUPRIMENTO', 'Suprimento']] as const).map(([type, label]) => (
                                <button key={type} type="button" onClick={() => setMovementType(type)} style={{ minHeight: '46px', padding: '0 24px', border: '1px solid #8D7BA3', borderRadius: '16px 4px 16px 4px', backgroundColor: 'white', color: '#2A1440', fontSize: '15px', fontWeight: 700, cursor: 'pointer' }}>{label}</button>
                            ))}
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
                        <div style={{ marginTop: '10px', color: '#555' }}>
                            <strong>10% Acumulado: </strong> {money(tipsData.total)}
                        </div>
                        {activeCashier.movements?.length > 0 && (
                            <div style={{ width: '100%', textAlign: 'left' }}>
                                <h3 style={{ fontSize: '18px', color: '#2A1440', margin: '6px 0 4px' }}>Entradas e saídas da gaveta</h3>
                                {[...activeCashier.movements].reverse().map((m: any) => (
                                    <div key={m.id} style={{ display: 'flex', justifyContent: 'space-between', gap: '16px', padding: '12px 0', borderBottom: '1px solid #DDD3E8', fontSize: '15px', color: '#2A1440' }}>
                                        <span>{m.type === 'SANGRIA' ? 'Sangria' : 'Suprimento'}{m.reason ? `: ${m.reason}` : ''}<br /><span style={{ fontSize: '13px', color: '#5F5170' }}>{m.userName}, {date(m.createdAt)}</span></span>
                                        <strong style={{ whiteSpace: 'nowrap', color: m.type === 'SANGRIA' ? '#8C1D18' : '#2F4A2B' }}>{m.type === 'SANGRIA' ? '-' : '+'} {money(m.amount)}</strong>
                                    </div>
                                ))}
                            </div>
                        )}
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
                                boxShadow: '0 4px 15px rgba(91, 42, 134, 0.3)'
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
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr 50px', padding: '15px 20px', backgroundColor: '#F9FAFB', borderBottom: '1px solid #EEE', color: '#999', fontSize: '12px', fontWeight: 'bold', textTransform: 'uppercase' }}>
                        <div>Abertura</div>
                        <div>Fechamento</div>
                        <div style={{ textAlign: 'right' }}>Fundo Inicial</div>
                        <div style={{ textAlign: 'right' }}>Fechamento</div>
                        <div></div>
                    </div>
                    {history.length > 0 ? history.map((item: any) => (
                        <div key={item.id} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr 50px', padding: '15px 20px', borderBottom: '1px solid #EEE', alignItems: 'center', fontSize: '13px', color: '#333' }}>
                            <div style={{ fontWeight: 'bold' }}>{date(item.openedAt)}</div>
                            <div style={{ color: '#666' }}>{item.closedAt ? date(item.closedAt) : '-'}</div>
                            <div style={{ textAlign: 'right', color: '#666' }}>{money(item.initialVal)}</div>
                            <div style={{ textAlign: 'right', fontWeight: 'bold', color: theme.primary }}>
                                {item.finalVal ? money(item.finalVal) : '-'}
                            </div>
                            <div style={{ textAlign: 'right' }}>
                                <button
                                    onClick={() => handlePrintReport(item.id)}
                                    title="Imprimir Relatório"
                                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#666' }}
                                >
                                    <Printer size={18} />
                                </button>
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

            {movementType && activeCashier && (
                <CashMovementModal
                    type={movementType}
                    drawer={activeCashier.drawer ?? 0}
                    onClose={() => setMovementType(null)}
                    onDone={() => { setMovementType(null); loadData(); }}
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
                    totalTips={tipsData.total || 0} // Gorjetas acumuladas
                    deposits={activeCashier.deposits}
                    withdrawals={activeCashier.withdrawals}
                />
            )}
        </div>
    );
};
