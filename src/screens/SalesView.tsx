import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Modal, Notice, Page, Tabs, brl, dayHour, hour } from '../components/ui';
import { api, useLoad } from '../lib/api';
import { useSettingsStore } from '../store/useSettingsStore';
import { generateKitchenData, generateKitchenHTML } from '../utils/printer';
import { getRestaurantId } from '../utils/auth';
import { TipsView } from './TipsView';

interface Shift { id: number; name: string; startTime: string; endTime: string }

/** Nome de quem atende, pelo id. O servidor devolve os nomes da equipe para qualquer cargo. */
export const loadNames = async () => {
    const users = await api<{ id: number; name: string }[]>(`/users/${getRestaurantId()}`);
    return Object.fromEntries(users.map((u) => [String(u.id), u.name])) as Record<string, string>;
};

// Horário dentro da jornada. Aceita turnos que passam da meia-noite (ex.: 18:00 às 02:00).
const inShift = (createdAt: string, { startTime, endTime }: Shift) => {
    const minutes = (value: string) => { const [h, m] = value.split(':').map(Number); return h * 60 + m; };
    const date = new Date(createdAt);
    const now = date.getHours() * 60 + date.getMinutes(), first = minutes(startTime), last = minutes(endTime);
    return first <= last ? now >= first && now <= last : now >= first || now <= last;
};

export const ShiftTabs = ({ shifts, value, onChange }: { shifts: Shift[]; value: Shift | null; onChange: (shift: Shift | null) => void }) =>
    shifts.length === 0 ? null : (
        <Tabs label="Jornada" value={String(value?.id ?? '')} onChange={(id) => onChange(shifts.find((s) => String(s.id) === id) ?? null)}
            options={[{ id: '', label: 'Dia todo' }, ...shifts.map((s) => ({ id: String(s.id), label: s.name }))]} />
    );

const paidWith = (sale: any) => [['paidCash', 'Dinheiro'], ['paidPix', 'Pix'], ['paidCard', 'Cartão']]
    .filter(([field]) => sale[field] > 0).map(([, label]) => label).join(' + ') || '-';
const place = (sale: any) => sale.tableNum ? `Mesa ${sale.tableNum}` : 'Balcão';

// A tela zera a cada fechamento de caixa. Com o caixa aberto, a API já manda só as vendas dele.
// Com o caixa fechado ela manda as últimas 24h: fica só o que foi lançado depois do fechamento.
const loadCurrent = async () => {
    const [cashier, sales] = await Promise.all([api('/cashier/status'), api<any[]>('/cashier/active-sales')]);
    if (cashier) return sales;
    const closed = await api<any[]>('/cashier/history');
    const lastClosing = Math.max(0, ...closed.map((c) => (c.closedAt ? new Date(c.closedAt).getTime() : 0)));
    return sales.filter((s) => new Date(s.createdAt).getTime() > lastClosing);
};

export const SalesView = () => {
    const [tab, setTab] = useState<'sales' | 'tips'>('sales');
    const [period, setPeriod] = useState(''); // vazio = caixa atual; senão, o id de um caixa já fechado
    const [status, setStatus] = useState<'all' | 'open' | 'done'>('all');
    const [shift, setShift] = useState<Shift | null>(null);
    const [selected, setSelected] = useState<any>(null);

    const { data: shifts } = useLoad<Shift[]>(() => api('/shifts'));
    const { data: closings } = useLoad<any[]>(() => api('/cashier/history'));
    const { data: names } = useLoad(loadNames);
    const { data, error, reload } = useLoad(
        async () => ({ period, sales: period ? ((await api(`/cashier/${period}/report`)).cashier.orders as any[]).reverse() : await loadCurrent() }),
        [period], period ? {} : { every: 10000, live: true },
    );
    const loaded = data?.period === period ? data.sales : null;

    const sales = (loaded ?? []).filter((s) =>
        (status === 'all' || (s.status === 'PENDENTE') === (status === 'open')) && (!shift || inShift(s.createdAt, shift)));
    const total = sales.reduce((sum, s) => sum + s.total, 0);
    const discounts = sales.reduce((sum, s) => sum + (s.discount || 0), 0);
    const waiter = (sale: any) => names?.[sale.waiterId] || '-';

    return (
        <Page
            title="Vendas"
            note={period ? 'Caixa já fechado.' : 'Vendas do caixa atual. A tela zera a cada fechamento.'}
            actions={<Tabs label="O que ver" value={tab} onChange={setTab} options={[{ id: 'sales', label: 'Vendas' }, { id: 'tips', label: 'Gorjetas' }]} />}
        >
            {tab === 'tips' ? <TipsView shifts={shifts ?? []} /> : (
                <>
                    <div className="sv-actions" style={{ marginBottom: 20 }}>
                        <select className="sv-input" aria-label="Período" style={{ width: 'auto' }} value={period} onChange={(e) => { setPeriod(e.target.value); setStatus('all'); }}>
                            <option value="">Caixa atual</option>
                            {closings?.map((c) => <option key={c.id} value={c.id}>{dayHour(c.openedAt)} até {dayHour(c.closedAt)}</option>)}
                        </select>
                        {!period && <Tabs label="Situação" value={status} onChange={setStatus} options={[{ id: 'all', label: 'Todas' }, { id: 'open', label: 'Em andamento' }, { id: 'done', label: 'Fechadas' }]} />}
                        {!!shifts?.length && (
                            <select className="sv-input" aria-label="Jornada" style={{ width: 'auto' }} value={shift?.id ?? ''} onChange={(e) => setShift(shifts.find((s) => String(s.id) === e.target.value) ?? null)}>
                                <option value="">Dia todo</option>
                                {shifts.map((s) => <option key={s.id} value={s.id}>{s.name}, {s.startTime} às {s.endTime}</option>)}
                            </select>
                        )}
                    </div>

                    <div className="sv-numbers">
                        <div><span>Total vendido</span><strong>{brl(total)}</strong></div>
                        <div><span>Contas</span><strong>{sales.length}</strong></div>
                        <div><span>Média por conta</span><strong>{brl(sales.length ? total / sales.length : 0)}</strong></div>
                        <div><span>Descontos</span><strong>{brl(discounts)}</strong></div>
                    </div>

                    <div className="sv-card flush">
                        {!loaded ? <Notice error={error} onRetry={reload}>Carregando as vendas...</Notice>
                            : sales.length === 0 ? <Notice>{loaded.length ? 'Nenhuma venda com esses filtros.' : 'Nenhuma venda neste caixa ainda. Assim que uma mesa fizer um pedido, ela aparece aqui.'}</Notice>
                                : (
                                    <table className="sv-table">
                                        <thead><tr><th>Hora</th><th>Mesa</th>{!period && <th>Pedido</th>}<th>Garçom</th><th>Pagamento</th><th>Situação</th><th className="num">Total</th></tr></thead>
                                        <tbody>
                                            {sales.map((sale) => (
                                                <tr key={sale.id} className="open" onClick={() => setSelected(sale)}>
                                                    <td>{hour(sale.createdAt)}</td>
                                                    <td><button type="button" className="sv-link" aria-label={`Ver venda da ${place(sale)}, ${hour(sale.createdAt)}`}>{place(sale)}</button></td>
                                                    {!period && <td className="clip sv-muted">{sale.items?.map((i: any) => `${i.quantity}x ${i.product?.name}`).join(', ') || '-'}</td>}
                                                    <td>{waiter(sale)}</td>
                                                    <td>{paidWith(sale)}</td>
                                                    <td><span className={`sv-tag ${sale.status === 'PENDENTE' ? '' : 'ok'}`}>{sale.status === 'PENDENTE' ? 'Em andamento' : 'Fechada'}</span></td>
                                                    <td className="num"><strong>{brl(sale.total)}</strong></td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                )}
                    </div>
                </>
            )}
            {selected && <SaleDetail sale={selected} waiter={waiter(selected)} onClose={() => setSelected(null)} />}
        </Page>
    );
};

const SaleDetail = ({ sale, waiter, onClose }: { sale: any; waiter: string; onClose: () => void }) => {
    // A lista de um caixa fechado vem sem os itens: busca só os desta venda.
    const [items, setItems] = useState<any[] | null>(sale.items ?? null);
    const [error, setError] = useState('');
    useEffect(() => {
        if (!sale.items) api(`/orders/${sale.id}`).then((o) => setItems(o.items), (e) => setError(e.message));
    }, [sale]);

    const reprint = async () => {
        const electron = (window as any).electronAPI;
        const printers = useSettingsStore.getState().printers.filter((p) => p.tableControl);
        if (!electron) return toast.info('A impressão funciona no programa instalado no computador.');
        if (!printers.length) return toast.warning('Nenhuma impressora configurada. Cadastre em Ajustes, Impressoras.');
        for (const printer of printers) {
            const paperSize = printer.paperSize || '58mm';
            const ticket = {
                tableNum: sale.tableNum || 'Balcão', waiterName: waiter === '-' ? '' : waiter, openedAt: sale.createdAt, paperSize,
                items: (items ?? []).map((i) => ({ name: i.product?.name || 'Item', quantity: i.quantity, observation: i.observation })),
            };
            const result = paperSize === '80mm'
                ? await electron.print(generateKitchenHTML(ticket), printer.printerName, paperSize)
                : await electron.imprimirDadosPos(generateKitchenData(ticket), printer.printerName, paperSize);
            if (result?.success) toast.success('Comanda enviada para a impressora.');
            else toast.error(`A impressora ${printer.printerName} não respondeu.`);
        }
    };

    const line = (label: string, value: string, look = '') => <div><span>{label}</span><span className={look}>{value}</span></div>;
    return (
        <Modal title={place(sale)} onClose={onClose} width={500} footer={<><button type="button" className="sv-btn plain" disabled={!items} onClick={reprint}>Imprimir comanda de novo</button><button type="button" className="sv-btn" onClick={onClose}>Fechar</button></>}>
            <p className="sv-muted">Aberta em {dayHour(sale.createdAt)}{waiter !== '-' ? `, com ${waiter}` : ''}.</p>
            {!items ? <Notice error={error}>Carregando os itens...</Notice> : (
                <div className="sv-rows" style={{ margin: '12px 0' }}>
                    {items.map((item) => (
                        <div key={item.id}>
                            <span><b style={{ color: '#5B2A86' }}>{item.quantity}x</b> {item.product?.name}{item.observation && <small className="sv-muted" style={{ display: 'block', fontSize: 14 }}>{item.observation}</small>}</span>
                            <strong>{brl(item.price * item.quantity)}</strong>
                        </div>
                    ))}
                </div>
            )}
            <div className="sv-rows">
                {sale.discount > 0 && line(`Desconto${sale.discountBy ? ` (${sale.discountBy})` : ''}`, `- ${brl(sale.discount)}`, 'sv-plus')}
                {sale.tip > 0 && line('Gorjeta', brl(sale.tip))}
                {sale.paidCash > 0 && line('Dinheiro', brl(sale.paidCash))}
                {sale.paidPix > 0 && line('Pix', brl(sale.paidPix))}
                {sale.paidCard > 0 && line('Cartão', brl(sale.paidCard))}
                {sale.change > 0 && line('Troco', brl(sale.change))}
            </div>
            <div className="sv-total" style={{ marginTop: 10 }}><span>Total da conta</span><strong>{brl(sale.total)}</strong></div>
        </Modal>
    );
};
