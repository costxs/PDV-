import React, { useState, useEffect } from 'react';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, Legend
} from 'recharts';
import {
    TrendingUp, TrendingDown, DollarSign, AlertCircle, FileText, Calendar, Plus, X
} from 'lucide-react';
import { API_URL } from '../config';

export const FinancialAnalysisView = () => {
    const [kpiData, setKpiData] = useState({ revenue: 0, expenses: 0, profit: 0, margin: 0 });
    const [evolutionData, setEvolutionData] = useState([]);
    const [dreData, setDreData] = useState([]);
    const [accountsPayable, setAccountsPayable] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);

    // Form State
    const [newExpense, setNewExpense] = useState({ description: '', amount: '', dueDate: '', category: 'OPERATIONAL' });

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            const [kpiRes, evoRes, dreRes, payRes] = await Promise.all([
                fetch(`${API_URL}/financial/kpi`),
                fetch(`${API_URL}/financial/evolution`),
                fetch(`${API_URL}/financial/dre`),
                fetch(`${API_URL}/financial/payables`)
            ]);

            setKpiData(await kpiRes.json());
            setEvolutionData(await evoRes.json());
            setDreData(await dreRes.json());
            setAccountsPayable(await payRes.json());
        } catch (error) {
            console.error("Erro ao buscar dados financeiros", error);
        } finally {
            setLoading(false);
        }
    };

    // CSV com ponto e vírgula e vírgula decimal: abre direto no Excel em português.
    const exportReport = () => {
        const cell = (value: unknown) => {
            if (typeof value === 'number') return value.toFixed(2).replace('.', ',');
            const text = String(value ?? '');
            // Aspas simples na frente impede o Excel de executar texto que começa como fórmula.
            return `"${(/^[=+\-@]/.test(text) && !/^\(/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
        };
        const rows: unknown[][] = [
            ['DRE'], ['Item', 'Valor (R$)'], ...dreData.map((d: any) => [String(d.label).replace(/^= /, ''), d.value]), [],
            ['Evolução mensal'], ['Mês', 'Receita', 'Despesas', 'Lucro'], ...evolutionData.map((e: any) => [e.name, e.receita, e.despesas, e.lucro]), [],
            ['Contas a pagar'], ['Descrição', 'Vencimento', 'Valor (R$)'], ...accountsPayable.map((a: any) => [a.description, new Date(a.dueDate).toLocaleDateString('pt-BR', { timeZone: 'UTC' }), a.amount]),
        ];
        const url = URL.createObjectURL(new Blob(['\uFEFF' + rows.map((r) => r.map(cell).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = `salvia-financeiro-${new Date().toLocaleDateString('sv-SE')}.csv`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    };

    const handleAddExpense = async () => {
        if (!newExpense.description || !newExpense.amount || !newExpense.dueDate) return;

        try {
            await fetch(`${API_URL}/financial/payables`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newExpense)
            });
            setIsModalOpen(false);
            setNewExpense({ description: '', amount: '', dueDate: '', category: 'OPERATIONAL' });
            fetchData(); // Refresh data
        } catch (error) {
            console.error("Erro ao adicionar despesa", error);
        }
    };

    return (
        <div style={{ flex: 1, backgroundColor: '#F4F1F9', padding: '24px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '24px', position: 'relative' }}>

            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                    <h1 style={{ fontSize: '24px', fontWeight: 'bold', color: '#2A1440', margin: 0 }}>Análise Financeira</h1>
                    <p style={{ color: '#757575', margin: '4px 0 0 0', fontSize: '14px' }}>Visão completa da saúde do seu negócio</p>
                </div>
                <div style={{ display: 'flex', gap: '10px' }}>
                    <button onClick={fetchData} style={{ backgroundColor: 'white', border: '1px solid #DDD', padding: '8px 16px', borderRadius: '4px', display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px' }}>
                        <Calendar size={16} /> Atualizar
                    </button>
                    <button onClick={exportReport} style={{ backgroundColor: '#5B2A86', color: 'white', border: 'none', padding: '8px 16px', borderRadius: '4px', display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold' }}>
                        <FileText size={16} /> Exportar planilha
                    </button>
                </div>
            </div>

            {/* KPI Cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '20px' }}>
                <KPICard title="Receita Líquida" value={kpiData.revenue} icon={<TrendingUp size={24} color="#4CAF50" />} color="#4CAF50" />
                <KPICard title="Despesas Totais" value={kpiData.expenses} icon={<TrendingDown size={24} color="#F44336" />} color="#F44336" />
                <KPICard title="Lucro Líquido" value={kpiData.profit} icon={<DollarSign size={24} color="#2196F3" />} color="#2196F3" />
                <KPICard title="Margem de Lucro" value={`${kpiData.margin}%`} icon={<AlertCircle size={24} color="#FF9800" />} color="#FF9800" isPercent />
            </div>

            {/* Main Content Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '24px' }}>

                {/* Left Column: Charts & DRE */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>

                    {/* Evolution Chart */}
                    <div style={{ backgroundColor: 'white', padding: '24px', borderRadius: '8px', boxShadow: '0 2px 5px rgba(0,0,0,0.05)' }}>
                        <h3 style={{ fontSize: '18px', fontWeight: 'bold', color: '#333', marginBottom: '20px' }}>Evolução Financeira (Semestral)</h3>
                        <div style={{ height: '300px' }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={evolutionData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEE" />
                                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#999' }} dy={10} />
                                    <YAxis axisLine={false} tickLine={false} tick={{ fill: '#999' }} />
                                    <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }} />
                                    <Legend verticalAlign="top" height={36} />
                                    <Line type="monotone" dataKey="receita" name="Receita" stroke="#4CAF50" strokeWidth={3} dot={{ r: 4 }} />
                                    <Line type="monotone" dataKey="despesas" name="Despesas" stroke="#F44336" strokeWidth={3} dot={{ r: 4 }} />
                                    <Line type="monotone" dataKey="lucro" name="Lucro" stroke="#2196F3" strokeWidth={3} dot={{ r: 4 }} />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* DRE Table */}
                    <div style={{ backgroundColor: 'white', padding: '24px', borderRadius: '8px', boxShadow: '0 2px 5px rgba(0,0,0,0.05)' }}>
                        <h3 style={{ fontSize: '18px', fontWeight: 'bold', color: '#333', marginBottom: '20px' }}>DRE - Demonstração do Resultado</h3>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                            {dreData.map((item: any, index) => (
                                <div key={index} style={{
                                    display: 'flex', justifyContent: 'space-between', padding: '12px 0',
                                    borderBottom: '1px solid #F5F5F5',
                                    fontWeight: item.bold ? 'bold' : 'normal',
                                    color: item.type === 'negative' ? '#D32F2F' : item.type === 'final' ? '#2E7D32' : '#333',
                                    fontSize: item.type === 'final' ? '16px' : '14px',
                                    backgroundColor: item.type === 'result' || item.type === 'final' ? '#FAFAFA' : 'transparent',
                                    paddingLeft: item.type === 'result' || item.type === 'final' ? '10px' : '0',
                                    paddingRight: item.type === 'result' || item.type === 'final' ? '10px' : '0',
                                }}>
                                    <span>{item.label}</span>
                                    <span>{typeof item.value === 'number' ? `R$ ${Math.abs(item.value).toFixed(2)}` : item.value}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                </div>

                {/* Right Column: Accounts Payable & Alerts */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>

                    {/* Accounts Payable */}
                    <div style={{ backgroundColor: 'white', padding: '24px', borderRadius: '8px', boxShadow: '0 2px 5px rgba(0,0,0,0.05)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                            <h3 style={{ fontSize: '18px', fontWeight: 'bold', color: '#333', margin: 0 }}>Contas a Pagar</h3>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '15px', maxHeight: '400px', overflowY: 'auto' }}>
                            {accountsPayable.length === 0 ? (
                                <div style={{ color: '#999', textAlign: 'center', padding: '20px' }}>Nenhuma conta pendente</div>
                            ) : accountsPayable.map((acc: any) => (
                                <div key={acc.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px', backgroundColor: '#FAFAFA', borderRadius: '6px', borderLeft: '4px solid #FF9800' }}>
                                    <div>
                                        <div style={{ fontWeight: '600', color: '#333', fontSize: '14px' }}>{acc.description}</div>
                                        <div style={{ fontSize: '12px', color: '#757575' }}>Vence em {new Date(acc.dueDate).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}</div>
                                    </div>
                                    <div style={{ fontWeight: 'bold', color: '#333' }}>R$ {acc.amount.toFixed(2)}</div>
                                </div>
                            ))}
                        </div>
                        <button
                            onClick={() => setIsModalOpen(true)}
                            style={{ width: '100%', marginTop: '20px', padding: '10px', border: '1px dashed #CCC', backgroundColor: 'transparent', color: '#666', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px' }}>
                            <Plus size={16} /> Adicionar Conta
                        </button>
                    </div>

                    {/* Alerts / Insights */}
                    <div style={{ backgroundColor: '#E3F2FD', padding: '24px', borderRadius: '8px', border: '1px solid #BBDEFB' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '15px' }}>
                            <AlertCircle color="#1976D2" size={20} />
                            <h3 style={{ fontSize: '16px', fontWeight: 'bold', color: '#0D47A1', margin: 0 }}>Insights Financeiros</h3>
                        </div>
                        <ul style={{ margin: 0, paddingLeft: '20px', color: '#1565C0', fontSize: '13px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            <li>Sua margem de lucro está em {kpiData.margin}%.</li>
                            <li>Você tem {accountsPayable.length} contas para pagar.</li>
                            <li>Mantenha suas despesas sob controle para aumentar o lucro.</li>
                        </ul>
                    </div>

                </div>

            </div>

            {/* MODAL ADD EXPENSE */}
            {isModalOpen && (
                <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
                    <div style={{ backgroundColor: 'white', padding: '24px', borderRadius: '8px', width: '400px', boxShadow: '0 4px 20px rgba(0,0,0,0.2)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                            <h3 style={{ margin: 0 }}>Nova Despesa</h3>
                            <button onClick={() => setIsModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}><X size={20} /></button>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                            <div>
                                <label style={{ display: 'block', marginBottom: '5px', fontSize: '13px', fontWeight: 'bold' }}>Descrição</label>
                                <input
                                    type="text"
                                    value={newExpense.description}
                                    onChange={e => setNewExpense({ ...newExpense, description: e.target.value })}
                                    style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #DDD' }}
                                    placeholder="Ex: Aluguel, Fornecedor X"
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', marginBottom: '5px', fontSize: '13px', fontWeight: 'bold' }}>Valor (R$)</label>
                                <input
                                    type="number"
                                    value={newExpense.amount}
                                    onChange={e => setNewExpense({ ...newExpense, amount: e.target.value })}
                                    style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #DDD' }}
                                    placeholder="0.00"
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', marginBottom: '5px', fontSize: '13px', fontWeight: 'bold' }}>Vencimento</label>
                                <input
                                    type="date"
                                    value={newExpense.dueDate}
                                    onChange={e => setNewExpense({ ...newExpense, dueDate: e.target.value })}
                                    style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #DDD' }}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', marginBottom: '5px', fontSize: '13px', fontWeight: 'bold' }}>Categoria</label>
                                <select
                                    value={newExpense.category}
                                    onChange={e => setNewExpense({ ...newExpense, category: e.target.value })}
                                    style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #DDD' }}
                                >
                                    <option value="OPERATIONAL">Operacional</option>
                                    <option value="FINANCIAL">Financeira</option>
                                    <option value="TAX">Impostos</option>
                                    <option value="OTHER">Outros</option>
                                </select>
                            </div>

                            <button
                                onClick={handleAddExpense}
                                style={{ backgroundColor: '#5B2A86', color: 'white', border: 'none', padding: '12px', borderRadius: '4px', marginTop: '10px', cursor: 'pointer', fontWeight: 'bold' }}>
                                Salvar Despesa
                            </button>
                        </div>
                    </div>
                </div>
            )}

        </div>
    );
};

const KPICard = ({ title, value, icon, color, isPercent }: any) => (
    <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 5px rgba(0,0,0,0.05)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <span style={{ color: '#757575', fontSize: '13px', fontWeight: '600', textTransform: 'uppercase' }}>{title}</span>
            <div style={{ padding: '8px', borderRadius: '50%', backgroundColor: `${color}15` }}>
                {icon}
            </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px' }}>
            <span style={{ fontSize: '24px', fontWeight: 'bold', color: '#333' }}>
                {isPercent ? value : `R$ ${Number(value).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
            </span>
        </div>
    </div>
);
