import React, { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { toast } from 'sonner';
import { Field, Modal, MoneyInput, Notice, Page, brl } from '../components/ui';
import { api, useLoad } from '../lib/api';
import { chartAxis, chartTooltip, compactBrl } from './ReportsView';

const CATEGORIES: Record<string, string> = { OPERATIONAL: 'Operacional', FINANCIAL: 'Financeira', TAX: 'Impostos', OTHER: 'Outra' };
const today = () => new Date().toLocaleDateString('sv-SE');

export const FinancialAnalysisView = () => {
    const { data, error, reload } = useLoad(async () => {
        const [kpi, months, dre, payables] = await Promise.all([api('/financial/kpi'), api<any[]>('/financial/evolution'), api<any[]>('/financial/dre'), api<any[]>('/financial/payables')]);
        return { kpi, months, dre, payables };
    });
    const [adding, setAdding] = useState(false);

    // CSV com ponto e vírgula e vírgula decimal: abre direto no Excel em português.
    const exportReport = () => {
        if (!data) return;
        const cell = (value: unknown) => {
            if (typeof value === 'number') return value.toFixed(2).replace('.', ',');
            const text = String(value ?? '');
            // Aspas simples na frente impede o Excel de executar texto que começa como fórmula.
            return `"${(/^[=+\-@]/.test(text) && !/^\(/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
        };
        const rows: unknown[][] = [
            ['DRE'], ['Item', 'Valor (R$)'], ...data.dre.map((d: any) => [String(d.label).replace(/^= /, ''), d.value]), [],
            ['Evolução mensal'], ['Mês', 'Receita', 'Despesas', 'Lucro'], ...data.months.map((e: any) => [e.name, e.receita, e.despesas, e.lucro]), [],
            ['Contas a pagar'], ['Descrição', 'Vencimento', 'Valor (R$)'], ...data.payables.map((a: any) => [a.description, new Date(a.dueDate).toLocaleDateString('pt-BR', { timeZone: 'UTC' }), a.amount]),
        ];
        const url = URL.createObjectURL(new Blob(['\uFEFF' + rows.map((r) => r.map(cell).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = `salvia-financeiro-${new Date().toLocaleDateString('sv-SE')}.csv`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    };

    return (
        <Page
            title="Financeiro" note="Tudo o que já foi vendido e as despesas cadastradas."
            actions={<>
                <button type="button" className="sv-btn plain" disabled={!data} onClick={exportReport}>Exportar planilha</button>
                <button type="button" className="sv-btn" onClick={() => setAdding(true)}>Nova despesa</button>
            </>}
        >
            {!data ? <div className="sv-card"><Notice error={error} onRetry={reload}>Carregando o financeiro...</Notice></div> : (
                <>
                    <div className="sv-numbers">
                        <div><span>Resultado</span><strong>{brl(data.kpi.profit)}</strong></div>
                        <div><span>Vendas</span><strong>{brl(data.kpi.revenue)}</strong></div>
                        <div><span>Despesas</span><strong>{brl(data.kpi.expenses)}</strong></div>
                        <div><span>Margem</span><strong>{Number(data.kpi.margin).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</strong></div>
                    </div>

                    <div className="sv-grid pair">
                        <section className="sv-card" style={{ gridColumn: '1 / -1' }}>
                            <h2>Últimos seis meses</h2>
                            <div style={{ height: 320 }} role="img" aria-label={data.months.map((m) => `${m.name}: vendas ${brl(m.receita)}, despesas ${brl(m.despesas)}, resultado ${brl(m.lucro)}`).join('. ')}>
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={data.months} margin={{ top: 8, right: 8, left: 8, bottom: 0 }} barGap={3}>
                                        <CartesianGrid vertical={false} stroke="#EFE8F6" />
                                        <XAxis dataKey="name" {...chartAxis} dy={6} />
                                        <YAxis {...chartAxis} width={84} tickFormatter={compactBrl} />
                                        <Tooltip {...chartTooltip} />
                                        <Legend itemSorter={null} verticalAlign="top" align="left" height={38} iconType="square" formatter={(label) => <span style={{ color: '#2A1440', fontSize: 15 }}>{label}</span>} />
                                        <Bar dataKey="receita" name="Vendas" fill="#5B2A86" radius={[10, 2, 0, 0]} maxBarSize={36} isAnimationActive={false} />
                                        <Bar dataKey="despesas" name="Despesas" fill="#C4A9DF" radius={[10, 2, 0, 0]} maxBarSize={36} isAnimationActive={false} />
                                        <Bar dataKey="lucro" name="Resultado" fill="#557550" radius={[10, 2, 0, 0]} maxBarSize={36} isAnimationActive={false} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </section>

                        <section className="sv-card">
                            <h2>Demonstrativo (DRE)</h2>
                            <div className="sv-rows">
                                {data.dre.map((line) => {
                                    const sum = line.type === 'result' || line.type === 'final';
                                    return (
                                        <div key={line.label} style={sum ? { fontWeight: 700, borderBottomColor: '#8D7BA3' } : undefined}>
                                            <span>{line.label.replace(/^(= |\(-\) )/, '')}</span>
                                            <span className={line.type === 'negative' && line.value ? 'sv-minus' : line.type === 'final' ? (line.value < 0 ? 'sv-minus' : 'sv-plus') : ''} style={{ whiteSpace: 'nowrap', fontSize: line.type === 'final' ? 20 : undefined }}>
                                                {line.value < 0 ? '- ' : ''}{brl(Math.abs(line.value))}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                            <p className="sv-muted" style={{ marginTop: 12, fontSize: 14 }}>Os impostos são uma estimativa de 6%. Produto sem custo cadastrado conta como 30% do preço.</p>
                        </section>

                        <section className="sv-card">
                            <h2>Contas a pagar</h2>
                            {data.payables.length === 0 ? <Notice>Nenhuma conta cadastrada. Aluguel, fornecedores e salários entram por Nova despesa.</Notice> : (
                                <div className="sv-rows">
                                    {data.payables.map((bill) => {
                                        const day = bill.dueDate.slice(0, 10), late = day < today();
                                        return (
                                            <div key={bill.id}>
                                                <span><strong>{bill.description}</strong><small className={late ? 'sv-minus' : 'sv-muted'} style={{ display: 'block', fontSize: 14 }}>{late ? 'Venceu' : 'Vence'} em {day.split('-').reverse().join('/')}, {(CATEGORIES[bill.category] || 'Outra').toLowerCase()}</small></span>
                                                <strong style={{ whiteSpace: 'nowrap' }}>{brl(bill.amount)}</strong>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </section>
                    </div>
                </>
            )}
            {adding && <ExpenseForm onClose={() => setAdding(false)} onSaved={() => { setAdding(false); reload(); }} />}
        </Page>
    );
};

const ExpenseForm = ({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) => {
    const [form, setForm] = useState({ description: '', amount: 0, dueDate: today(), category: 'OPERATIONAL' });
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const set = (patch: Partial<typeof form>) => { setForm({ ...form, ...patch }); setError(''); };

    const save = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.amount) return setError('Informe o valor da despesa.');
        setSaving(true);
        try {
            await api('/financial/payables', 'POST', { ...form, description: form.description.trim() });
            toast.success('Despesa cadastrada.');
            onSaved();
        } catch (err) {
            setError((err as Error).message);
            setSaving(false);
        }
    };

    return (
        <Modal title="Nova despesa" onClose={onClose} width={460}>
            <form className="sv-form" onSubmit={save}>
                <Field label="Descrição"><input autoFocus required maxLength={200} className="sv-input" value={form.description} onChange={(e) => set({ description: e.target.value })} placeholder="Ex.: Aluguel de janeiro" /></Field>
                <div className="two">
                    <Field label="Valor"><MoneyInput value={form.amount} onChange={(amount) => set({ amount })} /></Field>
                    <Field label="Vencimento"><input type="date" required className="sv-input" value={form.dueDate} onChange={(e) => set({ dueDate: e.target.value })} /></Field>
                </div>
                <Field label="Tipo"><select className="sv-input" value={form.category} onChange={(e) => set({ category: e.target.value })}>{Object.entries(CATEGORIES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></Field>
                {error && <p role="alert" style={{ color: '#C62828', fontWeight: 600 }}>{error}</p>}
                <button type="submit" className="sv-btn big wide" disabled={saving}>{saving ? 'Salvando...' : 'Salvar despesa'}</button>
            </form>
        </Modal>
    );
};
