import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Notice, Page, brl } from '../components/ui';
import { api, useLoad } from '../lib/api';
import { loadNames } from './SalesView';

/** Soma por nome, do maior para o menor. */
const ranking = <T,>(list: T[], name: (item: T) => string, value: (item: T) => number, limit: number) => {
    const sums = new Map<string, number>();
    for (const item of list) sums.set(name(item), (sums.get(name(item)) || 0) + value(item));
    return [...sums].sort((a, b) => b[1] - a[1]).slice(0, limit);
};

const Rank = ({ rows, show, empty, color }: { rows: [string, number][]; show: (value: number) => string; empty: string; color?: string }) => rows.length === 0 ? <Notice>{empty}</Notice> : (
    <div className="sv-rank">
        {rows.map(([name, value]) => (
            <div key={name}><div><span>{name}</span><strong>{show(value)}</strong></div><i style={{ width: `${(value / rows[0][1]) * 100}%`, background: color }} /></div>
        ))}
    </div>
);

export const compactBrl = (value: number) => {
    const size = Math.abs(value), sign = value < 0 ? '-' : '';
    return size >= 1000 ? `${sign}R$ ${(size / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : `${sign}R$ ${size.toLocaleString('pt-BR')}`;
};
export const chartTooltip = { contentStyle: { borderRadius: '14px 4px 14px 4px', border: '1px solid #DDD3E8', color: '#2A1440', fontSize: 15 }, formatter: (value: any) => brl(value), cursor: { fill: '#F4F1F9' } };
export const chartAxis = { axisLine: false, tickLine: false, tick: { fill: '#5F5170', fontSize: 14 } } as const;

export const ReportsView = () => {
    const { data, error, reload } = useLoad(async () => {
        const [sales, months, names] = await Promise.all([api<any[]>('/cashier/active-sales'), api<any[]>('/financial/evolution'), loadNames()]);
        return { sales, months, names };
    });

    const items = data?.sales.flatMap((s) => s.items) ?? [];
    const best = ranking(items, (i: any) => i.product?.name || 'Produto excluído', (i: any) => i.quantity, 8);
    const waiters = ranking(data?.sales ?? [], (s) => data?.names[s.waiterId] || 'Sem garçom', (s) => s.total, 8);

    return (
        <Page title="Relatórios" note="Mais vendidos e garçons consideram o caixa atual. Com ele fechado, as últimas 24 horas." actions={<button type="button" className="sv-btn plain" onClick={reload}>Atualizar</button>}>
            {!data ? <div className="sv-card"><Notice error={error} onRetry={reload}>Carregando os relatórios...</Notice></div> : (
                <div className="sv-grid pair">
                    <section className="sv-card"><h2>Mais vendidos</h2><Rank rows={best} show={(v) => `${v} ${v === 1 ? 'unidade' : 'unidades'}`} empty="Nenhum prato vendido ainda." /></section>
                    <section className="sv-card"><h2>Vendas por garçom</h2><Rank rows={waiters} show={brl} empty="Nenhuma venda ainda." color="#557550" /></section>
                    <section className="sv-card" style={{ gridColumn: '1 / -1' }}>
                        <h2>Vendas por mês</h2>
                        <div style={{ height: 320 }} role="img" aria-label={`Vendas por mês: ${data.months.map((m) => `${m.name} ${brl(m.receita)}`).join(', ')}`}>
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={data.months} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                                    <CartesianGrid vertical={false} stroke="#EFE8F6" />
                                    <XAxis dataKey="name" {...chartAxis} dy={6} />
                                    <YAxis {...chartAxis} width={84} tickFormatter={compactBrl} />
                                    <Tooltip {...chartTooltip} />
                                    <Bar dataKey="receita" name="Vendas" radius={[14, 3, 0, 0]} maxBarSize={72} isAnimationActive={false}>
                                        {data.months.map((m, i) => <Cell key={m.name} fill={i === data.months.length - 1 ? '#5B2A86' : '#C4A9DF'} />)}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </section>
                </div>
            )}
        </Page>
    );
};
