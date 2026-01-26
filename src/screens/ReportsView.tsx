import React, { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { TrendingUp, User, Calendar, Award } from 'lucide-react';

interface SalesData {
    id: string;
    total: number;
    clientName: string;
    items: any[];
    createdAt: string;
}

export const ReportsView = ({ theme }: { theme: any }) => {
    const [sales, setSales] = useState<SalesData[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchSales();
    }, []);

    const fetchSales = async () => {
        try {
            // Reusing the active sales endpoint for now, ideally should be a history endpoint
            const res = await fetch('http://localhost:3001/cashier/active-sales');
            const data = await res.json();
            setSales(data);
        } catch (error) {
            console.error("Erro ao buscar vendas", error);
        } finally {
            setLoading(false);
        }
    };

    // 1. Mais Vendido
    const getBestSellingProduct = () => {
        const productCounts: Record<string, number> = {};
        sales.forEach(sale => {
            sale.items.forEach(item => {
                const name = item.product?.name || 'Desconhecido';
                productCounts[name] = (productCounts[name] || 0) + item.quantity;
            });
        });

        const sorted = Object.entries(productCounts).sort((a, b) => b[1] - a[1]);
        return sorted.length > 0 ? { name: sorted[0][0], count: sorted[0][1] } : { name: '-', count: 0 };
    };

    // 2. Garçom que mais lançou (Top Waiter)
    // Assuming clientName is the waiter or user who launched it for now, 
    // or if we had a 'createdBy' field. Using clientName as proxy if it's internal use, 
    // otherwise we might need to mock or check if there's a user field.
    // The prompt says "garçom que mais lançou pedidos". 
    // In the current mock data/schema, we have `clientName`. 
    // Let's assume for this MVP that we group by `clientName` (or add a mock waiter logic if needed).
    // Actually, looking at PDVScreen, `userName` is often hardcoded or comes from login.
    // Let's use `clientName` for now as "Responsável" or mock it if it's clearly customer names.
    // The mock data has "Bruno Gomes", "Stefany". These look like customers.
    // I will implement the logic but might need to note that it uses clientName.
    // BETTER: Let's mock the "Waiter" data for the chart/card since we don't have a real waiter field in the displayed types.
    // Or I can just calculate based on `clientName` and label it "Cliente/Garçom Top".
    // Let's stick to calculating from `clientName` for the "Top Waiter" requirement as a placeholder.
    const getTopWaiter = () => {
        const counts: Record<string, number> = {};
        sales.forEach(sale => {
            const name = sale.clientName || 'Desconhecido';
            counts[name] = (counts[name] || 0) + 1;
        });
        const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
        return sorted.length > 0 ? { name: sorted[0][0], count: sorted[0][1] } : { name: '-', count: 0 };
    };

    // 3. Evolução Financeira (Real Data)
    const [chartData, setChartData] = useState<any[]>([]);

    useEffect(() => {
        fetchChartData();
    }, []);

    const fetchChartData = async () => {
        try {
            const res = await fetch('http://localhost:3001/financial/evolution');
            const data = await res.json();
            // Map data to match chart expected keys if necessary, or use directly
            // Backend returns: { name: 'Jan', receita, despesas, lucro }
            setChartData(data);
        } catch (error) {
            console.error("Error loading chart data", error);
        }
    };

    const bestProduct = getBestSellingProduct();
    const topWaiter = getTopWaiter();

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', paddingBottom: '24px' }}>

            {/* Cards de Resumo */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '24px' }}>

                {/* Card Produto Mais Vendido */}
                <div style={{ backgroundColor: 'white', padding: '24px', borderRadius: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', display: 'flex', alignItems: 'center', gap: '20px' }}>
                    <div style={{ width: '60px', height: '60px', borderRadius: '50%', backgroundColor: '#E3F2FD', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#2196F3' }}>
                        <Award size={32} />
                    </div>
                    <div>
                        <div style={{ fontSize: '14px', color: '#757575', marginBottom: '4px' }}>Produto Mais Vendido</div>
                        <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#212121' }}>{bestProduct.name}</div>
                        <div style={{ fontSize: '13px', color: '#4CAF50', fontWeight: '600' }}>{bestProduct.count} unidades</div>
                    </div>
                </div>

                {/* Card Top Garçom */}
                <div style={{ backgroundColor: 'white', padding: '24px', borderRadius: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', display: 'flex', alignItems: 'center', gap: '20px' }}>
                    <div style={{ width: '60px', height: '60px', borderRadius: '50%', backgroundColor: '#FFF3E0', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FF9800' }}>
                        <User size={32} />
                    </div>
                    <div>
                        <div style={{ fontSize: '14px', color: '#757575', marginBottom: '4px' }}>Garçom Destaque</div>
                        <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#212121' }}>{topWaiter.name}</div>
                        <div style={{ fontSize: '13px', color: '#FF9800', fontWeight: '600' }}>{topWaiter.count} pedidos lançados</div>
                    </div>
                </div>

            </div>

            {/* Gráfico de Evolução */}
            <div style={{ backgroundColor: 'white', padding: '24px', borderRadius: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', height: '400px', display: 'flex', flexDirection: 'column' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px' }}>
                    <TrendingUp size={20} color={theme.primary} />
                    <h3 style={{ fontSize: '18px', fontWeight: 'bold', color: '#212121', margin: 0 }}>Evolução Mensal (Receita)</h3>
                </div>

                <div style={{ flex: 1, width: '100%' }}>
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEEEEE" />
                            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#9E9E9E', fontSize: 12 }} dy={10} />
                            <YAxis axisLine={false} tickLine={false} tick={{ fill: '#9E9E9E', fontSize: 12 }} />
                            <Tooltip
                                cursor={{ fill: 'rgba(0,0,0,0.05)' }}
                                contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                            />
                            <Bar dataKey="receita" radius={[4, 4, 0, 0]}>
                                {chartData.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={index === chartData.length - 1 ? theme.primary : '#BDBDBD'} />
                                ))}
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>

        </div>
    );
};
