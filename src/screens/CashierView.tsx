import { useState } from 'react';
import { Printer } from 'lucide-react';
import { toast } from 'sonner';
import { CashMovementModal } from '../components/CashMovementModal';
import { NewCountModal } from '../components/NewCountModal';
import { OpenCashierModal } from '../components/OpenCashierModal';
import { Notice, Page, brl, dayHour } from '../components/ui';
import { api, useLoad } from '../lib/api';
import { useAlertStore } from '../store/useAlertStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { generateCashierReportData, generateCashierReportHTML } from '../utils/printer';

const printReport = async (cashierId: number) => {
    const electron = (window as any).electronAPI;
    if (!electron) return toast.info('A impressão funciona no programa instalado no computador.');
    const { printers } = useSettingsStore.getState();
    if (!printers.length) return toast.warning('Nenhuma impressora configurada. Cadastre em Ajustes, Impressoras.');
    try {
        const { cashier, system } = await api(`/cashier/${cashierId}/report`);
        for (const printer of printers) {
            const result = printer.paperSize === '80mm'
                ? await electron.print(generateCashierReportHTML(cashier, system, '80mm'), printer.printerName, '80mm')
                : await electron.imprimirDadosPos(generateCashierReportData(cashier, system, '58mm'), printer.printerName, '58mm');
            if (result?.success) toast.success('Relatório enviado para a impressora.');
            else toast.error(`A impressora ${printer.printerName} não respondeu.`);
        }
    } catch (e) {
        toast.error((e as Error).message);
    }
};

export const CashierView = ({ onChange }: { onChange?: () => void }) => {
    const { data, error, reload } = useLoad(async () => {
        const [cashier, history] = await Promise.all([api('/cashier/status'), api<any[]>('/cashier/history')]);
        if (!cashier) return { cashier, history, system: null };
        // Servidor anterior à 1.8 não manda sangrias nem suprimentos: sem isto a aba ficaria em branco até ele ser atualizado.
        const { system } = await api(`/cashier/${cashier.id}/report`);
        return { cashier: { ...cashier, movements: cashier.movements || [] }, history, system: { ...system, deposits: system.deposits || 0, withdrawals: system.withdrawals || 0 } };
    }, [], { live: true });
    const [modal, setModal] = useState<'open' | 'close' | 'SANGRIA' | 'SUPRIMENTO' | null>(null);
    const { showConfirm } = useAlertStore();

    const done = () => { setModal(null); reload(); onChange?.(); };
    const cashier = data?.cashier, system = data?.system;

    const closed = (id: number) => {
        done();
        showConfirm('Quer imprimir o relatório do fechamento?', () => printReport(id), 'Caixa fechado');
    };

    return (
        <Page
            title="Caixa"
            note={cashier ? `Aberto por ${cashier.operator} em ${dayHour(cashier.openedAt)}.` : data ? 'Fechado.' : undefined}
            actions={cashier && (
                <>
                    <button type="button" className="sv-btn plain" onClick={() => setModal('SANGRIA')}>Sangria</button>
                    <button type="button" className="sv-btn plain" onClick={() => setModal('SUPRIMENTO')}>Suprimento</button>
                    <button type="button" className="sv-btn" onClick={() => setModal('close')}>Fechar o caixa</button>
                </>
            )}
        >
            {!data ? <div className="sv-card"><Notice error={error} onRetry={reload}>Carregando o caixa...</Notice></div> : (
                <>
                    {cashier && system ? (
                        <>
                            <div className="sv-numbers">
                                <div><span>Dinheiro na gaveta</span><strong>{brl(system.expectedCash)}</strong></div>
                                <div><span>Pix</span><strong>{brl(system.expectedPix)}</strong></div>
                                <div><span>Cartão</span><strong>{brl(system.expectedCard)}</strong></div>
                                <div><span>Gorjetas</span><strong>{brl(system.totalTips)}</strong></div>
                            </div>
                            <div className="sv-grid pair" style={{ marginBottom: 32 }}>
                                <section className="sv-card">
                                    <h2>De onde vem o dinheiro da gaveta</h2>
                                    <div className="sv-rows">
                                        <div><span>Fundo de troco</span><strong>{brl(cashier.initialVal)}</strong></div>
                                        <div><span>Recebido em dinheiro</span><strong className="sv-plus">+ {brl(system.expectedCash - cashier.initialVal - system.deposits + system.withdrawals)}</strong></div>
                                        <div><span>Suprimentos</span><strong className="sv-plus">+ {brl(system.deposits)}</strong></div>
                                        <div><span>Sangrias</span><strong className="sv-minus">- {brl(system.withdrawals)}</strong></div>
                                        <div><strong>Deve ter na gaveta</strong><strong style={{ fontSize: 22 }}>{brl(system.expectedCash)}</strong></div>
                                    </div>
                                </section>
                                <section className="sv-card">
                                    <h2>Sangrias e suprimentos</h2>
                                    {cashier.movements.length === 0
                                        ? <p className="sv-muted">Nenhum registro neste caixa. Use Sangria quando tirar dinheiro da gaveta e Suprimento quando colocar.</p>
                                        : (
                                            <div className="sv-rows" style={{ maxHeight: 300, overflowY: 'auto' }}>
                                                {[...cashier.movements].reverse().map((m: any) => (
                                                    <div key={m.id}>
                                                        <span>{m.type === 'SANGRIA' ? 'Sangria' : 'Suprimento'}{m.reason ? `: ${m.reason}` : ''}<small className="sv-muted" style={{ display: 'block', fontSize: 14 }}>{m.userName}, {dayHour(m.createdAt)}</small></span>
                                                        <strong className={m.type === 'SANGRIA' ? 'sv-minus' : 'sv-plus'} style={{ whiteSpace: 'nowrap' }}>{m.type === 'SANGRIA' ? '-' : '+'} {brl(m.amount)}</strong>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                </section>
                            </div>
                        </>
                    ) : (
                        <section className="sv-card" style={{ marginBottom: 32, padding: '44px 24px', textAlign: 'center', backgroundColor: '#E0D3F0', borderColor: '#E0D3F0' }}>
                            <h2 style={{ fontSize: 32, marginBottom: 8 }}>O caixa está fechado</h2>
                            <p style={{ marginBottom: 20, color: '#4A3560' }}>Abra o caixa para receber pagamentos. Os pedidos das mesas podem ser lançados mesmo com ele fechado.</p>
                            <button type="button" className="sv-btn big" onClick={() => setModal('open')}>Abrir o caixa</button>
                        </section>
                    )}

                    <h2 style={{ marginBottom: 14 }}>Últimos fechamentos</h2>
                    <div className="sv-card flush">
                        {data.history.length === 0 ? <Notice>Nenhum caixa foi fechado ainda.</Notice> : (
                            <table className="sv-table">
                                <thead><tr><th>Abertura</th><th>Fechamento</th><th>Operador</th><th className="num">Fundo de troco</th><th className="num">Contado</th><th /></tr></thead>
                                <tbody>
                                    {data.history.map((c) => (
                                        <tr key={c.id}>
                                            <td>{dayHour(c.openedAt)}</td>
                                            <td>{c.closedAt ? dayHour(c.closedAt) : '-'}</td>
                                            <td>{c.operator}</td>
                                            <td className="num">{brl(c.initialVal)}</td>
                                            <td className="num"><strong>{brl(c.finalVal)}</strong></td>
                                            <td className="num"><button type="button" className="sv-icon" aria-label={`Imprimir o fechamento de ${dayHour(c.openedAt)}`} title="Imprimir relatório" onClick={() => printReport(c.id)}><Printer size={20} /></button></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                </>
            )}

            {modal === 'open' && <OpenCashierModal onClose={() => setModal(null)} onDone={done} />}
            {modal === 'close' && cashier && system && <NewCountModal cashierId={cashier.id} system={system} onClose={() => setModal(null)} onDone={closed} />}
            {(modal === 'SANGRIA' || modal === 'SUPRIMENTO') && cashier && <CashMovementModal type={modal} drawer={cashier.drawer} onClose={() => setModal(null)} onDone={done} />}
        </Page>
    );
};
