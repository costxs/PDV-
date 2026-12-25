import React, { useState, useEffect } from 'react';
import { Clock, CheckCircle, AlertCircle, ChefHat, ArrowRight, Settings } from 'lucide-react';
import { useAlertStore } from '../store/useAlertStore';

import { API_URL } from '../config';

interface OrderItem {
    id: number;
    quantity: number;
    product: {
        name: string;
    };
}

interface Order {
    id: number;
    tableNum: number;
    clientName: string;
    kitchenStatus: 'PENDING' | 'PREPARING' | 'READY' | 'DELIVERED';
    createdAt: string;
    items: OrderItem[];
}

interface KitchenMonitorProps {
    onOpenSettings?: () => void;
}

export const KitchenMonitor = ({ onOpenSettings }: KitchenMonitorProps) => {
    const [orders, setOrders] = useState<Order[]>([]);
    const { showAlert } = useAlertStore();
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        fetchOrders();
        const interval = setInterval(fetchOrders, 5000); // Poll every 5s
        return () => clearInterval(interval);
    }, []);

    const fetchOrders = async () => {
        try {
            const res = await fetch(`${API_URL}/kitchen/orders`);
            const data = await res.json();
            setOrders(data);
        } catch (error) {
            console.error("Erro ao buscar pedidos da cozinha", error);
        }
    };

    const updateStatus = async (id: number, newStatus: string) => {
        try {
            await fetch(`${API_URL}/kitchen/orders/${id}/status`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: newStatus })
            });
            fetchOrders(); // Refresh immediately
        } catch (error) {
            showAlert("Erro ao atualizar status");
        }
    };

    const getColumns = () => {
        return [
            { id: 'PENDING', label: 'Pendente', color: '#EF5350', icon: <AlertCircle size={20} /> },
            { id: 'PREPARING', label: 'Em Preparo', color: '#FF9800', icon: <ChefHat size={20} /> },
            { id: 'READY', label: 'Pronto', color: '#4CAF50', icon: <CheckCircle size={20} /> }
        ];
    };

    const formatTime = (dateString: string) => {
        const date = new Date(dateString);
        return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    };

    const getElapsedTime = (dateString: string) => {
        const start = new Date(dateString).getTime();
        const now = new Date().getTime();
        const diff = Math.floor((now - start) / 60000); // minutes
        return `${diff} min`;
    };

    return (
        <div style={{ padding: '20px', height: 'calc(100vh - 70px)', backgroundColor: '#F0F2F5', overflowX: 'auto', display: 'flex', flexDirection: 'column' }}>
            {/* Header Simples */}
            <div style={{ marginBottom: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h1 style={{ fontSize: '24px', fontWeight: 'bold', color: '#333' }}>Monitor da Cozinha</h1>
                {onOpenSettings && (
                    <button
                        onClick={onOpenSettings}
                        style={{ padding: '10px', backgroundColor: 'white', borderRadius: '8px', border: '1px solid #ddd', cursor: 'pointer', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}
                    >
                        <Settings size={20} color="#555" />
                    </button>
                )}
            </div>

            <div style={{ display: 'flex', gap: '20px', height: '100%', minWidth: '1000px' }}>
                {getColumns().map(col => (
                    <div key={col.id} style={{ flex: 1, display: 'flex', flexDirection: 'column', backgroundColor: '#E0E0E0', borderRadius: '8px', overflow: 'hidden' }}>
                        {/* Header da Coluna */}
                        <div style={{ padding: '15px', backgroundColor: col.color, color: 'white', display: 'flex', alignItems: 'center', gap: '10px', fontWeight: 'bold', fontSize: '18px' }}>
                            {col.icon}
                            {col.label}
                            <span style={{ marginLeft: 'auto', background: 'rgba(0,0,0,0.2)', padding: '2px 8px', borderRadius: '12px', fontSize: '14px' }}>
                                {orders.filter(o => o.kitchenStatus === col.id).length}
                            </span>
                        </div>

                        {/* Lista de Pedidos */}
                        <div style={{ flex: 1, padding: '10px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            {orders.filter(o => o.kitchenStatus === col.id).map(order => (
                                <div key={order.id} style={{ backgroundColor: 'white', borderRadius: '6px', padding: '15px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px', borderBottom: '1px solid #EEE', paddingBottom: '10px' }}>
                                        <div>
                                            <div style={{ fontWeight: 'bold', fontSize: '18px' }}>Mesa {order.tableNum}</div>
                                            <div style={{ fontSize: '12px', color: '#666' }}>{order.clientName || 'Cliente'}</div>
                                        </div>
                                        <div style={{ textAlign: 'right' }}>
                                            <div style={{ fontWeight: 'bold', fontSize: '16px', color: '#333' }}>#{order.id}</div>
                                            <div style={{ fontSize: '12px', color: '#888', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                <Clock size={12} /> {getElapsedTime(order.createdAt)}
                                            </div>
                                        </div>
                                    </div>

                                    <div style={{ marginBottom: '15px' }}>
                                        {order.items.map((item, idx) => (
                                            <div key={idx} style={{ display: 'flex', gap: '10px', marginBottom: '5px', fontSize: '14px' }}>
                                                <span style={{ fontWeight: 'bold', color: '#333' }}>{item.quantity}x</span>
                                                <span style={{ color: '#555' }}>{item.product.name}</span>
                                            </div>
                                        ))}
                                    </div>

                                    {/* Botões de Ação */}
                                    <div style={{ display: 'flex', gap: '10px' }}>
                                        {col.id === 'PENDING' && (
                                            <button
                                                onClick={() => updateStatus(order.id, 'PREPARING')}
                                                style={{ flex: 1, padding: '10px', backgroundColor: '#FF9800', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px' }}
                                            >
                                                Preparar <ArrowRight size={16} />
                                            </button>
                                        )}
                                        {col.id === 'PREPARING' && (
                                            <button
                                                onClick={() => updateStatus(order.id, 'READY')}
                                                style={{ flex: 1, padding: '10px', backgroundColor: '#4CAF50', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px' }}
                                            >
                                                Pronto <CheckCircle size={16} />
                                            </button>
                                        )}
                                        {col.id === 'READY' && (
                                            <button
                                                onClick={() => updateStatus(order.id, 'DELIVERED')}
                                                style={{ flex: 1, padding: '10px', backgroundColor: '#9E9E9E', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px' }}
                                            >
                                                Entregar <ArrowRight size={16} />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};
