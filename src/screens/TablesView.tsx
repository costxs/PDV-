import React, { useState, useEffect } from 'react';
import { Plus, X, Search, Trash2, Smartphone, CheckSquare, Edit } from 'lucide-react';
import { CloseTableModal } from '../components/CloseTableModal';
import { QuantityModal } from '../components/QuantityModal';
import { useAlertStore } from '../store/useAlertStore';
import { API_URL } from '../config';

export const TablesView: React.FC<any> = ({ theme }) => {
    // --- ESTADOS ---
    const [tables] = useState([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    const [openOrders, setOpenOrders] = useState<any[]>([]);
    const [products, setProducts] = useState<any[]>([]);
    const [categories, setCategories] = useState<string[]>([]);
    const { showAlert } = useAlertStore();

    const [selectedTable, setSelectedTable] = useState<number | null>(null);
    const [cart, setCart] = useState<any[]>([]); // Apenas NOVOS itens
    const [existingItems, setExistingItems] = useState<any[]>([]); // Itens JÁ PEDIDOS (Read-only)
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selectedCategory, setSelectedCategory] = useState<string>('Todos');

    // Quantity Modal State
    const [isQuantityModalVisible, setIsQuantityModalVisible] = useState(false);
    const [selectedProductForQty, setSelectedProductForQty] = useState<any | null>(null);

    // Estado para o Modal de Fechamento (Pagar)
    const [isCloseTableModalOpen, setIsCloseTableModalOpen] = useState(false);

    // --- LOAD DATA ---
    useEffect(() => { loadData(); }, []);

    const loadData = async () => {
        try {
            const resProd = await fetch(`${API_URL}/products`);
            const dataProd = await resProd.json();
            setProducts(dataProd || []);
            setCategories(['Todos', ...new Set((dataProd || []).map((p: any) => p.category?.name || 'Geral'))] as string[]);

            const resOrders = await fetch(`${API_URL}/orders/open`);
            const dataOrders = await resOrders.json();
            setOpenOrders(dataOrders || []);
        } catch (error) {
            console.error("Erro conexão", error);
        }
    };

    // --- ACTIONS ---
    const handleSelectTable = (num: number) => {
        setSelectedTable(num);

        // Filtra TODOS os pedidos pendentes desta mesa
        const tableOrders = openOrders.filter((o: any) => o.tableNum === num);

        if (tableOrders.length > 0) {
            // Junta todos os itens de todos os pedidos
            const allItems = tableOrders.flatMap((o: any) => o.items.map((i: any) => ({
                ...i.product,
                quantity: i.quantity,
                price: i.price,
                orderId: o.id // Rastreabilidade
            })));
            setExistingItems(allItems);
        } else {
            setExistingItems([]);
        }

        setCart([]); // Sempre começa com carrinho vazio para novos pedidos
    };

    const handleProductClick = (product: any) => {
        setSelectedProductForQty(product);
        setIsQuantityModalVisible(true);
    };

    const handleConfirmAddItem = (quantity: number, observation?: string) => {
        if (!selectedProductForQty) return;

        const newItem = {
            ...selectedProductForQty,
            quantity,
            observation,
            tempId: Math.random()
        };
        setCart([...cart, newItem]);
        setIsQuantityModalVisible(false);
        setSelectedProductForQty(null);
        // setIsModalOpen(false); // Validar se deve fechar ou não
    };

    const updateQuantity = (tempId: number, delta: number) => {
        setCart(cart.map(item => {
            if (item.tempId === tempId) {
                const newQty = Math.max(1, item.quantity + delta);
                return { ...item, quantity: newQty };
            }
            return item;
        }));
    };

    const handleConfirmOrder = async () => {
        if (!selectedTable || cart.length === 0) return;

        const total = cart.reduce((acc, item) => acc + (item.price * item.quantity), 0);

        await fetch(`${API_URL}/orders`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                tableNum: selectedTable,
                total: total,
                items: cart.map(i => ({ id: i.id, quantity: i.quantity, price: i.price }))
            })
        });

        setCart([]); // Limpa o carrinho
        loadData(); // Recarrega para mostrar nos "Já pedidos"
        // Pequeno delay para recarregar visualmente a mesa aberta
        setTimeout(() => {
            // Re-seleciona a mesa para atualizar a lista de itens existentes
            refreshTableItems(selectedTable);
        }, 500);
    };

    const refreshTableItems = async (tableNum: number) => {
        const resOrders = await fetch(`${API_URL}/orders/open`);
        const dataOrders = await resOrders.json();
        setOpenOrders(dataOrders || []);

        const tableOrders = (dataOrders || []).filter((o: any) => o.tableNum === tableNum);
        const allItems = tableOrders.flatMap((o: any) => o.items.map((i: any) => ({
            ...i.product,
            quantity: i.quantity,
            price: i.price
        })));
        setExistingItems(allItems);
    };

    const handleRequestBill = async () => {
        if (!selectedTable) return;

        const tableOrders = openOrders.filter((o: any) => o.tableNum === selectedTable);
        const currentOrderId = tableOrders.length > 0 ? tableOrders[0].id : null;
        if (!currentOrderId) {
            showAlert("Nenhum pedido aberto nessa mesa.");
            return;
        }

        try {
            await fetch(`${API_URL}/print-requests`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    tableNum: selectedTable,
                    orderId: currentOrderId
                })
            });
            showAlert("Conta enviada ao Caixa!");
        } catch (e) {
            showAlert("Erro ao pedir conta.");
        }
    };

    // Finalizar Mesa (Pagamento)
    const handleCloseTable = async (paymentData: any) => {
        if (!selectedTable) return;

        const res = await fetch(`${API_URL}/orders/close`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                tableNum: selectedTable,
                ...paymentData
            })
        });

        if (res.ok) {
            setIsCloseTableModalOpen(false);
            setSelectedTable(null); // Fecha sidebar
            loadData(); // Mesa fica verde
            showAlert("Mesa fechada com sucesso!");
        } else {
            showAlert("Erro ao fechar mesa.");
        }
    };

    // Totais
    const totalCart = cart.reduce((acc, item) => acc + (item.price * item.quantity), 0);
    const totalExisting = existingItems.reduce((acc, item) => acc + (item.price * item.quantity), 0);
    const totalTable = totalCart + totalExisting;

    // Helper para pegar total da mesa na grid (soma de todos os pedidos)
    const getTableTotal = (num: number) => {
        const orders = openOrders.filter((o: any) => o.tableNum === num);
        return orders.reduce((acc: number, o: any) => acc + o.total, 0);
    };

    return (
        <div style={{ display: 'flex', height: 'calc(100vh - 60px)', backgroundColor: '#E0E0E0', fontFamily: 'Arial, sans-serif' }}>

            {/* GRID MESAS */}
            <div style={{ flex: 1, padding: '30px', overflowY: 'auto' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: '20px' }}>
                    {tables.map(num => {
                        const total = getTableTotal(num);
                        const hasOrder = total > 0;
                        const isSelected = selectedTable === num;
                        return (
                            <div
                                key={num}
                                onClick={() => handleSelectTable(num)}
                                style={{
                                    aspectRatio: '1', borderRadius: '50%', cursor: 'pointer',
                                    backgroundColor: hasOrder ? '#FF5252' : (isSelected ? '#FFC107' : '#4CAF50'), // Vermelho, Amarelo ou Verde
                                    boxShadow: '0 4px 10px rgba(0,0,0,0.2)',
                                    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                                    border: isSelected ? '4px solid white' : 'none',
                                    color: 'white', transition: 'all 0.2s'
                                }}
                            >
                                <span style={{ fontSize: '20px', fontWeight: 'bold' }}>{num}</span>
                                {hasOrder && <span style={{ fontSize: '11px', background: 'rgba(0,0,0,0.2)', padding: '2px 6px', borderRadius: 10 }}>R$ {total.toFixed(2)}</span>}
                            </div>
                        )
                    })}
                </div>
            </div>

            {/* SIDEBAR (DESIGN MELHORADO) */}
            {selectedTable && (
                <div style={{ width: '450px', backgroundColor: 'white', display: 'flex', flexDirection: 'column', boxShadow: '-5px 0 20px rgba(0,0,0,0.1)' }}>

                    {/* Header Vermelho */}
                    <div style={{ backgroundColor: '#D32F2F', padding: '15px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'white' }}>
                        <div>
                            <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 'bold' }}>MESA {selectedTable}</h2>
                            <span style={{ fontSize: '12px', opacity: 0.8 }}>1 pessoa • {new Date().toLocaleTimeString()}</span>
                        </div>
                        <div style={{ display: 'flex', gap: '10px' }}>
                            <div style={{ padding: 8, background: 'rgba(255,255,255,0.2)', borderRadius: 4 }}><Smartphone size={20} /></div>
                            <div style={{ padding: 8, background: 'rgba(255,255,255,0.2)', borderRadius: 4 }}><CheckSquare size={20} /></div>
                        </div>
                    </div>

                    {/* Barra Adicionar */}
                    <div style={{ backgroundColor: '#F5F5F5', padding: '15px 20px', borderBottom: '1px solid #DDD' }}>
                        <div style={{ display: 'flex', gap: '10px' }}>
                            <button onClick={() => setIsModalOpen(true)} style={{ backgroundColor: '#5B2A86', border: 'none', borderRadius: '4px', width: '45px', height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'white', boxShadow: '0 2px 5px rgba(0,0,0,0.1)' }}>
                                <Plus size={24} />
                            </button>
                            <div style={{ flex: 1, position: 'relative' }}>
                                <input placeholder="Buscar produto..." style={{ width: '100%', height: '40px', padding: '0 10px', borderRadius: '4px', border: '1px solid #DDD', outline: 'none' }} />
                                <Search size={18} color="#999" style={{ position: 'absolute', right: 10, top: 10 }} />
                            </div>
                        </div>
                    </div>

                    {/* Lista de Itens */}
                    <div style={{ flex: 1, overflowY: 'auto', backgroundColor: '#FFF', padding: '10px' }}>

                        {/* 1. ITENS JÁ PEDIDOS (Cinza/Travado) */}
                        {existingItems.length > 0 && (
                            <div style={{ marginBottom: '20px' }}>
                                <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#999', marginBottom: '10px', textTransform: 'uppercase' }}>Já Pedidos</div>
                                {existingItems.map((item, idx) => (
                                    <div key={idx} style={{
                                        backgroundColor: '#F5F5F5', marginBottom: '8px', padding: '12px',
                                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                        borderLeft: '5px solid #9E9E9E', borderRadius: '4px', opacity: 0.8
                                    }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                                            <span style={{ fontWeight: 'bold', fontSize: '15px', width: 25, textAlign: 'center' }}>{item.quantity}</span>
                                        </div>
                                        <div style={{ flex: 1, marginLeft: 15 }}>
                                            <div style={{ fontWeight: 'bold', fontSize: '14px', color: '#555' }}>{item.name}</div>
                                            <div style={{ fontSize: '12px', color: '#888' }}>R$ {item.price.toFixed(2)}</div>
                                        </div>
                                        <div style={{ textAlign: 'right' }}>
                                            <div style={{ fontWeight: 'bold', color: '#555' }}>R$ {(item.quantity * item.price).toFixed(2)}</div>
                                            <span style={{ fontSize: '10px', color: '#4CAF50' }}>Enviado</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* 2. NOVOS ITENS (Amarelo/Editável) */}
                        {cart.length > 0 && (
                            <div>
                                <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#5B2A86', marginBottom: '10px', textTransform: 'uppercase' }}>Novos Itens (Não enviados)</div>
                                {cart.map((item) => (
                                    <div key={item.tempId} style={{
                                        backgroundColor: '#FFF8E1', marginBottom: '8px', padding: '12px',
                                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                        borderLeft: '5px solid #FFC107', borderRadius: '4px'
                                    }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                                            <button onClick={() => updateQuantity(item.tempId, -1)} style={{ width: 28, height: 28, border: '1px solid #FFD54F', background: 'white', cursor: 'pointer', borderRadius: 4 }}>-</button>
                                            <span style={{ fontWeight: 'bold', fontSize: '15px', width: 25, textAlign: 'center' }}>{item.quantity}</span>
                                            <button onClick={() => updateQuantity(item.tempId, 1)} style={{ width: 28, height: 28, border: '1px solid #FFD54F', background: 'white', cursor: 'pointer', borderRadius: 4 }}>+</button>
                                        </div>
                                        <div style={{ flex: 1, marginLeft: 15 }}>
                                            <div style={{ fontWeight: 'bold', fontSize: '14px', color: '#333' }}>{item.name}</div>
                                            <div style={{ fontSize: '12px', color: '#777' }}>R$ {item.price.toFixed(2)}</div>
                                        </div>
                                        <div style={{ textAlign: 'right' }}>
                                            <div style={{ fontWeight: 'bold', color: '#333' }}>R$ {(item.quantity * item.price).toFixed(2)}</div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {existingItems.length === 0 && cart.length === 0 && (
                            <div style={{ textAlign: 'center', color: '#CCC', marginTop: 50 }}>Mesa Livre</div>
                        )}
                    </div>

                    {/* BOTÕES DE AÇÃO (CONFIRMAR some se não tiver novidade) */}
                    {cart.length > 0 && (
                        <div style={{ padding: '10px 20px', background: '#FFF', borderTop: '1px solid #EEE' }}>
                            <div style={{ fontSize: '12px', color: '#D32F2F', marginBottom: 5, textAlign: 'center' }}>
                                Total para confirmar: R$ {totalCart.toFixed(2)}
                            </div>
                            <button onClick={handleConfirmOrder} style={{ width: '100%', padding: '12px', background: '#5B2A86', border: 'none', borderRadius: '4px', color: 'white', fontWeight: 'bold', cursor: 'pointer', textTransform: 'uppercase' }}>
                                Confirmar Pedido
                            </button>
                        </div>
                    )}

                    {/* RODAPÉ FIXO ESCURO */}
                    <div style={{ backgroundColor: '#2A1440', color: 'white', padding: '15px 20px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                            <span style={{ fontSize: '14px', color: '#BBB' }}>Total da Mesa:</span>
                            <span style={{ fontSize: '26px', fontWeight: 'bold' }}>R$ {totalTable.toFixed(2)}</span>
                        </div>

                        {/* Botão FECHAR MESA (Abre o modal) e PEDIR CONTA */}
                        <div style={{ display: 'flex', gap: '10px' }}>
                            <button
                                onClick={handleRequestBill}
                                style={{ flex: 1, background: '#1976D2', border: 'none', borderRadius: 4, color: 'white', fontWeight: 'bold', cursor: 'pointer', padding: '14px', textTransform: 'uppercase', letterSpacing: 1 }}
                            >
                                Pedir Conta
                            </button>
                            <button
                                onClick={() => setIsCloseTableModalOpen(true)}
                                style={{ flex: 1, padding: '14px', background: '#424242', border: '1px solid #555', borderRadius: '4px', color: 'white', fontWeight: 'bold', cursor: 'pointer', textTransform: 'uppercase', letterSpacing: 1 }}
                            >
                                Fechar Mesa {selectedTable}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL DE PRODUTOS (Mantém o antigo) */}
            {isModalOpen && (
                <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 9998 }}>
                    <div style={{ width: '800px', height: '550px', backgroundColor: 'white', display: 'flex', borderRadius: '4px', overflow: 'hidden' }}>
                        <div style={{ width: '220px', backgroundColor: '#2A1440', color: 'white', overflowY: 'auto' }}>
                            {categories.map(cat => (
                                <div key={cat} onClick={() => setSelectedCategory(cat)} style={{ padding: '15px', cursor: 'pointer', backgroundColor: selectedCategory === cat ? '#FF5722' : 'transparent', borderBottom: '1px solid #444' }}>{cat}</div>
                            ))}
                        </div>
                        <div style={{ flex: 1, overflowY: 'auto', padding: '10px' }}>
                            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 10 }}><X cursor="pointer" onClick={() => setIsModalOpen(false)} /></div>
                            {products.filter(p => selectedCategory === 'Todos' || p.category?.name === selectedCategory).map(product => (
                                <div key={product.id} onClick={() => handleProductClick(product)} style={{ padding: '15px', borderBottom: '1px solid #EEE', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span>{product.name}</span>
                                    <strong>R$ {product.price.toFixed(2)}</strong>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            <QuantityModal
                isVisible={isQuantityModalVisible}
                product={selectedProductForQty}
                onConfirm={handleConfirmAddItem}
                onCancel={() => setIsQuantityModalVisible(false)}
                theme={theme}
            />

            {/* MODAL DE PAGAMENTO (NOVO) */}
            {isCloseTableModalOpen && (
                <CloseTableModal
                    onClose={() => setIsCloseTableModalOpen(false)}
                    onConfirm={handleCloseTable}
                    order={{ total: totalTable, items: [...existingItems, ...cart] }} // Passa tudo para o modal
                    tableNum={selectedTable}
                />
            )}
        </div>
    );
};
