import React, { useState, useEffect } from 'react';
import {
  Utensils, BarChart3, Calculator, Search, Receipt,
  Package, User, Truck, FileText, DollarSign,
  Monitor, Smartphone, Settings, Bell, ChevronRight,
  TrendingUp, Users, Filter, Calendar, ChevronDown, ExternalLink, Plus, X, Trash2, CheckSquare, Edit, Lock
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { CashierView } from './CashierView';
import { ProductsView } from './ProductsView';
import { KitchenMonitor } from './KitchenMonitor';
import { CashierStatusBadge } from '../components/CashierStatusBadge';
import { CloseTableModal } from '../components/CloseTableModal';
import { ReportsView } from './ReportsView';
import { FinancialAnalysisView } from './FinancialAnalysisView';
import TeamManagementView from '../views/TeamManagementView';
import { printOrder } from '../utils/printer';
import { Order, OrderItem } from '../types';

// --- Tipagem ---
type TableStatus = 'free' | 'occupied' | 'reserved' | 'billing';
type TableShape = 'square' | 'circle';
type ZoneType = 'Salão Principal' | 'Área Externa' | 'Frente';
type OrderStatus = 'Em andamento' | 'Finalizado' | 'Cancelado';

// Dados das Mesas
interface TableData {
  id: number;
  zone: ZoneType;
  status: TableStatus;
  shape: TableShape;
  userName?: string;
  timeSeated?: string;
  currentBill?: string;
}


// --- CONFIGURAÇÃO DE MESAS ---

// --- CONFIGURAÇÃO DE MESAS ---
// (Em um cenário real, isso viria de uma tabela 'Tables' no banco)
const getTableConfig = () => {
  const tables: TableData[] = [];
  let idCounter = 1;

  // Salão Principal: 12 mesas (1-12)
  for (let i = 0; i < 12; i++) {
    tables.push({ id: idCounter++, zone: 'Salão Principal', status: 'free', shape: 'square' });
  }

  // Área Externa: 12 mesas (13-24)
  for (let i = 0; i < 12; i++) {
    tables.push({ id: idCounter++, zone: 'Área Externa', status: 'free', shape: 'square' });
  }

  // Frente: 12 mesas (25-36)
  for (let i = 0; i < 12; i++) {
    tables.push({ id: idCounter++, zone: 'Frente', status: 'free', shape: 'square' });
  }

  return tables;
};

const initialTables: TableData[] = getTableConfig();

// mockSales removido - usando dados reais da API na SalesView

interface PDVScreenProps {
  mode?: 'admin' | 'waiter' | 'customer';
  onOpenSettings?: () => void;
}

const PDVMainScreen: React.FC<PDVScreenProps> = ({ mode = 'customer', onOpenSettings }) => {
  // Controle de Navegação
  const [activeTopTab, setActiveTopTab] = useState('pdv'); // 'pdv' = Mesas, 'dash' = Vendas

  // Controle Mesas
  const [activeSubTab, setActiveSubTab] = useState('Mesas');
  const [activeZone, setActiveZone] = useState<ZoneType>('Salão Principal');
  const [selectedTable, setSelectedTable] = useState<number | null>(null);

  // --- ESTADOS DO PEDIDO ---
  const [cart, setCart] = useState<any[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');
  const [openOrders, setOpenOrders] = useState<any[]>([]);
  const [hasUnsavedItems, setHasUnsavedItems] = useState(false);
  const [isCloseTableModalOpen, setIsCloseTableModalOpen] = useState(false);
  const [waiterNames, setWaiterNames] = useState<Record<string, string>>({});
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  const currentOrder = selectedTable ? openOrders.find((o: any) => o.tableNum === selectedTable) : null;
  const isLocked = mode === 'waiter' && currentOrder?.waiterId && currentOrder.waiterId !== currentUserId;

  // Tema
  const theme = {
    primary: '#6200EE',
    primaryDark: '#3700B3',
    iconGray: '#757575',
    bgApp: '#F4F6F8',
    surface: '#FFFFFF',
    textMain: '#212121',
    textSecondary: '#757575',
    status: {
      free: '#00C853',
      occupied: '#FFC107',
      billing: '#6200EE',
      reserved: '#FFAB00',
    }
  };

  const topMenuItems = [
    { id: 'pdv', icon: <Utensils size={28} />, label: 'PDV' },
    { id: 'dash', icon: <BarChart3 size={24} />, label: 'Dashboard' },
    { id: 'calc', icon: <Calculator size={24} />, label: 'Calc' },
    { id: 'search', icon: <Search size={24} />, label: 'Preço' },
    { id: 'orders', icon: <Receipt size={24} />, label: 'Notas' },
    { id: 'products', icon: <Package size={24} />, label: 'Produtos' },
    { id: 'customers', icon: <User size={24} />, label: 'Clientes' },
    { id: 'delivery', icon: <Truck size={24} />, label: 'Delivery' },
    { id: 'reports', icon: <FileText size={24} />, label: 'Relat.' },
    { id: 'cash', icon: <DollarSign size={24} />, label: 'Caixa' },
    { id: 'kitchen', icon: <Monitor size={24} />, label: 'Cozinha' },
    { id: 'app', icon: <Smartphone size={24} />, label: 'App' },
    { id: 'settings', icon: <Settings size={24} />, label: 'Config' },
  ];

  if (mode === 'admin') {
    topMenuItems.push({ id: 'team', icon: <Users size={24} />, label: 'Equipe' });
  }
  // --- CARREGAMENTO ---
  // --- CARREGAMENTO ---
  useEffect(() => {
    loadData();
  }, [activeTopTab, isModalOpen]);

  const loadData = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      setCurrentUserId(session?.user.id || null);

      const { data: profiles } = await supabase.from('profiles').select('id, name');
      if (profiles) {
        const map: Record<string, string> = {};
        profiles.forEach(p => map[p.id] = p.name);
        setWaiterNames(map);
      }

      const resProd = await fetch('http://localhost:3001/products');
      const dataProd = await resProd.json();
      setProducts(dataProd);

      const cats = ['Todos', ...new Set(dataProd.map((p: any) => p.category?.name || 'Geral'))];
      setCategories(cats as string[]);

      // Adiciona timestamp para evitar cache
      const resOrders = await fetch(`http://localhost:3001/orders/open?t=${Date.now()}`);
      const dataOrders = await resOrders.json();
      setOpenOrders(dataOrders);
    } catch (error) {
      console.error("Erro ao carregar dados", error);
    }
  };

  // --- AÇÕES DO CARRINHO ---
  const handleSelectTable = (id: number) => {
    setSelectedTable(id);
    setHasUnsavedItems(false);

    const existingOrder = openOrders.find((o: any) => o.tableNum === id);

    if (existingOrder) {
      const formattedCart = existingOrder.items.map((item: any) => ({
        ...item.product,
        quantity: item.quantity,
        tempId: Math.random(),
        saved: true
      }));
      setCart(formattedCart);
    } else {
      setCart([]);
    }
  };

  const addToCart = (product: any) => {
    const newItem = { ...product, quantity: 1, tempId: Math.random(), saved: false };
    setCart([...cart, newItem]);
    setHasUnsavedItems(true);
    setIsModalOpen(false);
  };

  const removeFromCart = (tempId: number) => {
    setCart(cart.filter(item => item.tempId !== tempId));
    setHasUnsavedItems(true);
  };

  const updateQuantity = (tempId: number, delta: number) => {
    setCart(cart.map(item => {
      if (item.tempId === tempId) {
        const newQty = Math.max(1, item.quantity + delta);
        return { ...item, quantity: newQty, saved: false };
      }
      return item;
    }));
    setHasUnsavedItems(true);
  };

  const handleConfirmOrder = async () => {
    if (!selectedTable) return;
    const total = cart.reduce((acc, item) => acc + (item.price * item.quantity), 0);

    await fetch('http://localhost:3001/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        tableNum: selectedTable, 
        total,
        items: cart.map(i => ({ id: i.id, quantity: i.quantity, price: i.price })),
        waiterId: currentUserId 
      })
    });

    // Atualiza visualmente
    const newCart = cart.map(i => ({ ...i, saved: true }));
    setCart(newCart);
    setHasUnsavedItems(false);
    loadData();
  };

  const handleCloseTable = () => {
    setIsCloseTableModalOpen(true);
  };

  const onConfirmPayment = async (paymentData: any) => {
    if (!selectedTable) return;

    try {
      const res = await fetch('http://localhost:3001/orders/close', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tableNum: selectedTable,
          ...paymentData
        })
      });

      if (res.ok) {
        const closedOrder = await res.json();
        
        // 1. Fecha o Modal de Pagamento
        setIsCloseTableModalOpen(false);

        // 2. LIMPEZA TOTAL (Isso impede a mesa de "voltar")
        setCart([]); // Zera os itens da lateral
        setSelectedTable(null); // Fecha a barra lateral
        setHasUnsavedItems(false); // Remove botão de confirmar

        // 3. Recarrega do zero (A mesa vai ficar verde aqui)
        await loadData();

        // 4. IMPRIMIR RECIBO
        const totalAmount = cart.reduce((acc, item) => acc + (item.price * item.quantity), 0);
        
        const orderToPrint: Order = {
          id: closedOrder.id,
          table_number: String(selectedTable),
          status: 'completed',
          total_amount: totalAmount,
          created_at: closedOrder.created_at || new Date().toISOString()
        };

        const itemsToPrint: OrderItem[] = cart.map(item => ({
          order_id: closedOrder.id,
          product_id: item.id,
          quantity: item.quantity,
          price: item.price,
          status: 'delivered', // Assumed since paying
          product: {
            id: item.id,
            name: item.name,
            price: item.price,
            category: item.category?.name || 'Geral'
          }
        }));

        printOrder(orderToPrint, itemsToPrint);

        alert("Mesa fechada e valor enviado ao caixa!");
      } else {
        const err = await res.json();
        alert(`Erro: ${err.error || 'Falha ao fechar mesa'}`);
      }
    } catch (error) {
      console.error(error);
      alert("Erro de conexão com o servidor.");
    }
  };


  // Helpers de Visualização
  const getTableStatus = (tableId: number) => {
    const order = openOrders.find((o: any) => o.tableNum === tableId);
    if (order) return { status: 'occupied', total: order.total, client: order.clientName };
    return { status: 'free', total: 0, client: '' };
  };

  const filteredTables = initialTables.map(t => {
    const info = getTableStatus(t.id);
    return {
      ...t,
      status: info.status as TableStatus,
      currentBill: `R$ ${info.total.toFixed(2)}`,
      userName: info.client || 'Cliente'
    };
  }).filter(table => table.zone === activeZone);

  const getOccupiedCount = (zone: ZoneType) => {
    return initialTables.filter(t => {
      const info = getTableStatus(t.id);
      return t.zone === zone && (info.status === 'occupied' || info.status === 'billing');
    }).length;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', fontFamily: 'Inter, sans-serif', backgroundColor: theme.bgApp }}>

      {/* 1. HEADER GLOBAL */}
      <header style={{ backgroundColor: theme.surface, height: '70px', display: 'flex', alignItems: 'center', borderBottom: '1px solid #E0E0E0', boxShadow: '0 2px 10px rgba(98, 0, 238, 0.1)' }}>
        <div style={{ width: '140px', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRight: '1px solid #EEEEEE', background: theme.primary }}>
          <span style={{ fontFamily: 'Arial, sans-serif', fontSize: '24px', fontWeight: '900', color: 'white', letterSpacing: '1px' }}>PDV</span>
        </div>
        <div style={{ display: 'flex', flex: 1, height: '100%', overflowX: 'auto' }}>
          {topMenuItems.map((item) => {
            const isActive = activeTopTab === item.id;
            return (
              <button
                key={item.id} onClick={() => setActiveTopTab(item.id)}
                style={{
                  border: 'none', background: isActive ? 'rgba(98, 0, 238, 0.1)' : 'transparent',
                  width: isActive ? '80px' : '70px', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  cursor: 'pointer', color: isActive ? theme.primary : theme.iconGray, transition: 'all 0.2s', borderRight: '1px solid #F5F5F5', position: 'relative'
                }}
              >
                {item.icon}
                {isActive && <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 3, background: theme.primary }} />}
              </button>
            );
          })}
        </div>
        <div style={{ padding: '0 20px', display: 'flex', alignItems: 'center', gap: '15px', borderLeft: '1px solid #EEEEEE' }}>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '12px', fontWeight: 'bold', color: theme.textMain }}>21:22</div>
            <div style={{ fontSize: '11px', color: theme.primary }}>Douglas</div>
          </div>
          <div style={{ position: 'relative', cursor: 'pointer' }}>
            <Bell size={20} color={theme.iconGray} />
            <span style={{ position: 'absolute', top: 0, right: 0, width: 8, height: 8, backgroundColor: theme.primary, borderRadius: '50%' }} />
          </div>
        </div>
      </header>

      {/* --- CONTEÚDO DINÂMICO --- */}

      {activeTopTab === 'pdv' ? (
        // === VIEW 1: MESAS (PDV) ===
        <>
          <div style={{ backgroundColor: '#2D2D2D', padding: '0 24px', height: '45px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', height: '100%' }}>
              <DarkTab label="Mesas" active={activeSubTab === 'Mesas'} onClick={() => setActiveSubTab('Mesas')} theme={theme} />
              <DarkTab label="Balcão" active={activeSubTab === 'Balcão'} onClick={() => setActiveSubTab('Balcão')} theme={theme} />
              <DarkTab label="Delivery" active={activeSubTab === 'Delivery'} onClick={() => setActiveSubTab('Delivery')} theme={theme} />
            </div>
            <div style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
              <StatusLegend color={theme.status.free} label="Livre" />
              <StatusLegend color={theme.status.occupied} label="Ocupada" />
              <StatusLegend color={theme.status.billing} label="Pagando" />
            </div>
          </div>

          <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
            <main style={{ flex: 1, padding: '24px', overflowY: 'auto', backgroundColor: '#F4F6F8' }}>
              <div style={{ marginBottom: '20px', display: 'flex', gap: '10px' }}>
                <ZonePill label="Salão Principal" active={activeZone === 'Salão Principal'} count={getOccupiedCount('Salão Principal')} onClick={() => setActiveZone('Salão Principal')} theme={theme} />
                <ZonePill label="Área Externa" active={activeZone === 'Área Externa'} count={getOccupiedCount('Área Externa')} onClick={() => setActiveZone('Área Externa')} theme={theme} />
                <ZonePill label="Frente" active={activeZone === 'Frente'} onClick={() => setActiveZone('Frente')} theme={theme} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: '20px' }}>
                {filteredTables.map((table) => (
                  <ModernTableCard key={table.id} data={table} theme={theme} isSelected={selectedTable === table.id} onClick={() => handleSelectTable(table.id)} />
                ))}
              </div>
            </main>
            <aside style={{ width: '400px', backgroundColor: 'white', borderLeft: '1px solid #E0E0E0', display: 'flex', flexDirection: 'column' }}>
              {selectedTable ? (
                <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
                  {/* Header da Mesa (VERMELHO) */}
                  <div style={{ padding: '15px 20px', backgroundColor: isLocked ? '#607D8B' : (cart.length > 0 ? '#FFC107' : '#4CAF50'), color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <button onClick={() => setSelectedTable(null)} style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: 'white' }}><ChevronRight style={{ transform: 'rotate(180deg)' }} /></button>
                      <div>
                        <h2 style={{ fontSize: '20px', fontWeight: 'bold', margin: 0 }}>MESA {selectedTable}</h2>
                        {isLocked && (
                          <div style={{ fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                            <Lock size={12} />
                            Atendido por {waiterNames[currentOrder?.waiterId] || 'Outro Garçom'}
                          </div>
                        )}
                        {!isLocked && currentOrder?.waiterId && (
                           <div style={{ fontSize: '11px', opacity: 0.8 }}>
                             Garçom: {waiterNames[currentOrder.waiterId] || '...'}
                           </div>
                        )}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '10px' }}>
                      <button style={{ background: 'rgba(255,255,255,0.2)', border: 'none', padding: '8px', borderRadius: '4px', color: 'white', cursor: 'pointer' }}><Smartphone size={18} /></button>
                      <button style={{ background: 'rgba(255,255,255,0.2)', border: 'none', padding: '8px', borderRadius: '4px', color: 'white', cursor: 'pointer' }}><CheckSquare size={18} /></button>
                    </div>
                  </div>

                  {/* Info Cliente */}
                  <div style={{ padding: '10px 20px', borderBottom: '1px solid #EEE', fontSize: '13px', color: '#666' }}>
                    1 pessoas, {new Date().toLocaleDateString('pt-BR')} {new Date().toLocaleTimeString('pt-BR')}
                  </div>

                  {/* Botão Adicionar */}
                  {!isLocked ? (
                    <div style={{ padding: '15px', backgroundColor: '#9E9E9E', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <div style={{ color: 'white', fontWeight: 'bold', fontSize: '14px' }}>ADICIONAR</div>
                      <div style={{ display: 'flex', gap: '10px' }}>
                        <button
                          onClick={() => setIsModalOpen(true)}
                          style={{
                            backgroundColor: '#FF9800', color: 'white', border: 'none', borderRadius: '4px',
                            width: '40px', height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer'
                          }}
                        >
                          <Plus size={24} />
                        </button>
                        <div style={{ flex: 1, backgroundColor: 'white', borderRadius: '4px', display: 'flex', alignItems: 'center', padding: '0 10px' }}>
                          <input
                            type="text"
                            placeholder="Buscar produto..."
                            style={{ border: 'none', outline: 'none', width: '100%', fontSize: '14px' }}
                            onFocus={() => setIsModalOpen(true)}
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div style={{ padding: '15px', backgroundColor: '#CFD8DC', color: '#546E7A', fontSize: '13px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                       <Lock size={16} />
                       Você não pode adicionar itens nesta mesa.
                    </div>
                  )}

                  {/* Lista de Itens (AMARELO) */}
                  <div style={{ flex: 1, overflowY: 'auto', padding: '0' }}>
                    {cart.length === 0 ? (
                      <div style={{ textAlign: 'center', color: '#999', marginTop: '50px' }}>Nenhum item na mesa</div>
                    ) : (
                      cart.map((item, index) => (
                        <div key={index} style={{
                          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                          padding: '12px 20px',
                          backgroundColor: item.saved ? 'white' : '#FFF9C4', // Branco se salvo, Amarelo se novo
                          borderBottom: '1px solid #EEE',
                          marginBottom: '1px'
                        }}>

                          {/* Controles de Qtd (Só aparece se não estiver salvo) */}
                          {item.saved ? (
                            <div style={{ fontWeight: 'bold', color: '#333', width: '60px' }}>{item.quantity}x</div>
                          ) : (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                              <button onClick={() => updateQuantity(item.tempId, -1)} style={{ width: '25px', height: '25px', border: '1px solid #CCC', background: 'transparent', cursor: 'pointer', borderRadius: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#666' }}>-</button>
                              <span style={{ fontWeight: 'bold', width: '20px', textAlign: 'center', color: '#333' }}>{item.quantity}</span>
                              <button onClick={() => updateQuantity(item.tempId, 1)} style={{ width: '25px', height: '25px', border: '1px solid #CCC', background: 'transparent', cursor: 'pointer', borderRadius: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#666' }}>+</button>
                            </div>
                          )}

                          <div style={{ flex: 1, marginLeft: '15px' }}>
                            <div style={{ fontWeight: 'bold', fontSize: '14px', color: '#333' }}>{item.name}</div>
                          </div>

                          <div style={{ textAlign: 'right', display: 'flex', alignItems: 'center', gap: '15px' }}>
                            <div style={{ fontWeight: 'bold', color: '#333' }}>R$ {(item.price * item.quantity).toFixed(2)}</div>
                            {!item.saved && (
                              <button onClick={() => removeFromCart(item.tempId)} style={{ background: 'none', border: 'none', color: '#AAA', cursor: 'pointer' }}><Trash2 size={16} /></button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Total para confirmar */}
                  <div style={{ padding: '10px 20px', backgroundColor: '#F5F5F5', borderTop: '1px solid #DDD', fontSize: '14px', color: '#333' }}>
                    Total para confirmar: R${cart.filter(i => !i.saved).reduce((acc, item) => acc + (item.price * item.quantity), 0).toFixed(2)}
                  </div>

                  {/* Botões de Ação (Confirmar / Cancelar) */}
                  {hasUnsavedItems && (
                    <div style={{ padding: '15px 20px', display: 'flex', justifyContent: 'flex-end', gap: '10px', backgroundColor: 'white' }}>
                      <button style={{ padding: '10px 20px', border: '1px solid #DDD', background: 'white', borderRadius: '4px', cursor: 'pointer' }}>Cancelar</button>
                      <button onClick={handleConfirmOrder} style={{ padding: '10px 20px', border: 'none', background: '#FF9800', color: 'white', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>Confirme</button>
                    </div>
                  )}

                  {/* Rodapé Total e Fechar Mesa */}
                  <div style={{ backgroundColor: '#545454', color: 'white', padding: '0' }}>
                    <div style={{ padding: '15px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #666' }}>
                      <span style={{ fontSize: '16px' }}>Total:</span>
                      <span style={{ fontSize: '24px', fontWeight: 'bold' }}>R$ {cart.reduce((acc, item) => acc + (item.price * item.quantity), 0).toFixed(2)}</span>
                    </div>
                    <div style={{ padding: '15px 20px', display: 'flex', gap: '10px' }}>
                      <button style={{ width: '50px', height: '40px', background: '#9E9E9E', border: 'none', borderRadius: '4px', color: 'white', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>%</button>
                      <button
                        onClick={() => !isLocked && handleCloseTable()}
                        style={{
                          flex: 1, height: '40px',
                          background: isLocked ? '#CFD8DC' : '#424242',
                          color: isLocked ? '#90A4AE' : 'white',
                          border: 'none', borderRadius: '4px', cursor: isLocked ? 'not-allowed' : 'pointer', fontWeight: 'bold', textTransform: 'uppercase',
                          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px'
                        }}
                        disabled={isLocked}
                      >
                        {isLocked && <Lock size={16} />}
                        {isLocked ? 'Bloqueado' : 'Fechar mesa'}
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', backgroundColor: '#F5F5F5', borderRadius: '8px', padding: '10px 16px', border: '1px solid #E0E0E0' }}>
                    <Search size={18} color="#9E9E9E" />
                    <input type="text" placeholder="Buscar mesa..." style={{ background: 'transparent', border: 'none', color: theme.textMain, marginLeft: '10px', width: '100%', outline: 'none', fontSize: '14px' }} />
                  </div>
                  <div>
                    <h3 style={{ fontSize: '13px', fontWeight: '700', color: theme.textSecondary, marginBottom: '12px', textTransform: 'uppercase' }}>Resumo {activeZone}</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      <StatCard icon={<TrendingUp size={18} color={theme.status.free} />} label="Vendas" value="R$ 4.2k" />
                      <StatCard icon={<Users size={18} color={theme.status.occupied} />} label="Pessoas" value={filteredTables.filter(t => t.status === 'occupied').length * 3} />
                    </div>
                  </div>
                </div>
              )}
            </aside>

            {/* --- MODAL DE PRODUTOS --- */}
            {isModalOpen && (
              <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.7)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
                <div style={{ width: '900px', height: '600px', backgroundColor: 'white', borderRadius: '8px', display: 'flex', overflow: 'hidden', boxShadow: '0 20px 50px rgba(0,0,0,0.5)' }}>

                  {/* Esquerda: Categorias */}
                  <div style={{ width: '250px', backgroundColor: '#333', color: 'white', display: 'flex', flexDirection: 'column' }}>
                    <div style={{ padding: '20px', borderBottom: '1px solid #444', fontWeight: 'bold' }}>CATEGORIAS</div>
                    <div style={{ overflowY: 'auto', flex: 1 }}>
                      {categories.map(cat => (
                        <div
                          key={cat}
                          onClick={() => setSelectedCategory(cat)}
                          style={{
                            padding: '15px 20px', cursor: 'pointer',
                            backgroundColor: selectedCategory === cat ? '#FF5722' : 'transparent', // Laranja se selecionado
                            borderBottom: '1px solid #444', transition: 'background 0.2s'
                          }}
                        >
                          {cat}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Direita: Lista de Produtos */}
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                    <div style={{ padding: '15px', backgroundColor: '#444', color: 'white', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>ADICIONAR ITEM</span>
                      <button onClick={() => setIsModalOpen(false)} style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer' }}><X /></button>
                    </div>

                    <div style={{ flex: 1, padding: '0', overflowY: 'auto' }}>
                      {products
                        .filter(p => selectedCategory === 'Todos' || p.category?.name === selectedCategory)
                        .map(product => (
                          <div
                            key={product.id}
                            onClick={() => addToCart(product)}
                            style={{
                              padding: '15px 20px', borderBottom: '1px solid #EEE', cursor: 'pointer',
                              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                              transition: 'background 0.1s'
                            }}
                            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#F5F5F5'}
                            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'white'}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                              <div style={{ width: '40px', height: '40px', borderRadius: '50%', backgroundColor: '#EEE', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#888' }}>
                                <Utensils size={20} />
                              </div>
                              <span style={{ fontSize: '16px', color: '#333' }}>{product.name}</span>
                            </div>
                            <span style={{ fontWeight: 'bold', color: '#333' }}>R$ {product.price.toFixed(2)}</span>
                          </div>
                        ))
                      }
                    </div>

                    <div style={{ padding: '15px', borderTop: '1px solid #DDD', textAlign: 'right' }}>
                      <button onClick={() => setIsModalOpen(false)} style={{ padding: '10px 20px', border: '1px solid #DDD', background: 'white', borderRadius: '4px', cursor: 'pointer' }}>Cancelar</button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* --- MODAL DE FECHAR MESA --- */}
            {isCloseTableModalOpen && selectedTable && (
              <CloseTableModal
                tableNum={selectedTable}
                order={{
                  total: cart.reduce((acc, item) => acc + (item.price * item.quantity), 0),
                  items: cart
                }}
                onClose={() => setIsCloseTableModalOpen(false)}
                onConfirm={onConfirmPayment}
              />
            )}

          </div>
        </>
      ) : activeTopTab === 'products' ? (
        <ProductsView />
      ) : activeTopTab === 'kitchen' ? (
        <KitchenMonitor />
      ) : activeTopTab === 'reports' ? (
        <ReportsView theme={theme} />
      ) : activeTopTab === 'calc' ? (
        <FinancialAnalysisView />
      ) : activeTopTab === 'team' ? (
        <TeamManagementView />
      ) : (
        // === VIEW 2: HISTÓRICO DE VENDAS (NOVA TELA) ===
        <DashboardRouter theme={theme} />
      )}
    </div>
  );
};

// --- COMPONENTE ROTEADOR DO DASHBOARD (COM VISUAL PÍLULA) ---

const DashboardRouter = ({ theme }: { theme: any }) => {
  const [activeModule, setActiveModule] = useState<'sales' | 'cashier'>('sales');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, backgroundColor: '#F0F2F5' }}>

      {/* BARRA DE NAVEGAÇÃO TIPO PÍLULA (Visual Limpo) */}
      <div style={{
        backgroundColor: theme.surface, // Agora é branca
        height: '70px', // Um pouco mais alta para as pílulas respirarem
        display: 'flex',
        alignItems: 'center',
        padding: '0 24px',
        borderBottom: '1px solid #E0E0E0', // Borda sutil
        justifyContent: 'space-between'
      }}>
        {/* Lado Esquerdo: Navegação */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '15px', height: '100%' }}>
          {/* Título da Seção Atual */}
          <div style={{ fontSize: '22px', fontWeight: 'bold', marginRight: '15px', color: theme.textMain }}>
            {activeModule === 'sales' ? 'Visão Geral' : 'Controle de Caixa'}
          </div>

          {/* Abas de Pílula */}
          <DashboardPillTab
            label="Vendas"
            isActive={activeModule === 'sales'}
            onClick={() => setActiveModule('sales')}
            theme={theme}
          />

          <CashierStatusBadge
            theme={theme}
            onClick={() => setActiveModule('cashier')}
            isActive={activeModule === 'cashier'}
          />

          <DashboardPillTab label="Movimentação" isActive={false} onClick={() => { }} theme={theme} />
          <DashboardPillTab label="Gorjetas" isActive={false} onClick={() => { }} theme={theme} />

        </div>

        {/* Lado Direito: Ações Globais */}
        <div style={{ display: 'flex', gap: '10px' }}>
          <button style={{
            backgroundColor: 'white',
            color: theme.textMain,
            border: '1px solid #DDD',
            padding: '10px 20px',
            borderRadius: '30px', // Botão arredondado também
            cursor: 'pointer',
            fontSize: '13px',
            fontWeight: '600',
            display: 'flex', alignItems: 'center', gap: '8px',
            boxShadow: '0 2px 5px rgba(0,0,0,0.05)'
          }}>
            Fechar o caixa atual
            <ExternalLink size={16} color={theme.primary} />
          </button>
        </div>
      </div>

      {/* CONTEÚDO DO MÓDULO */}
      <div style={{ padding: '24px', flex: 1, overflowY: 'auto' }}>
        {activeModule === 'sales' ? (
          <SalesView theme={theme} />
        ) : (
          <CashierView theme={theme} />
        )}
      </div>
    </div>
  );
};

// --- NOVO COMPONENTE DE ABA TIPO PÍLULA ---
const DashboardPillTab = ({ label, isActive, onClick, badge, theme }: any) => (
  <button
    onClick={onClick}
    style={{
      padding: '10px 20px',
      borderRadius: '30px', // Borda bem arredondada (Pílula)
      border: isActive ? `2px solid ${theme.primary}` : '1px solid #E0E0E0',
      backgroundColor: isActive ? 'white' : '#F5F5F5',
      color: isActive ? theme.primary : theme.textSecondary,
      fontWeight: isActive ? 'bold' : '500',
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      gap: '10px',
      fontSize: '14px',
      transition: 'all 0.2s',
      boxShadow: isActive ? `0 4px 10px ${theme.primary}20` : 'none'
    }}
  >
    {label}
    {badge && (
      <span style={{
        backgroundColor: isActive ? theme.primary : '#DDD',
        color: 'white',
        fontSize: '11px',
        fontWeight: 'bold',
        padding: '4px 10px',
        borderRadius: '12px',
        textTransform: 'uppercase'
      }}>
        {badge}
      </span>
    )}
  </button>
);



// --- VIEW DE VENDAS (Atualizada com dados reais) ---
const SalesView = ({ theme }: any) => {
  const [sales, setSales] = useState<any[]>([]);

  useEffect(() => {
    fetchSales();
    const interval = setInterval(fetchSales, 5000); // Atualiza a cada 5s
    return () => clearInterval(interval);
  }, []);

  const fetchSales = async () => {
    try {
      const res = await fetch('http://localhost:3001/cashier/active-sales');
      const data = await res.json();
      setSales(data);
    } catch (error) {
      console.error("Erro ao buscar vendas", error);
    }
  };

  const formatItems = (items: any[]) => {
    if (!items || items.length === 0) return "-";
    return items.map(i => `${i.quantity}x ${i.product?.name}`).join(', ');
  };

  const totalSales = sales.reduce((acc, s) => acc + s.total, 0);
  const totalItems = sales.reduce((acc, s) => acc + (s.items?.length || 0), 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Filtros */}
      <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', border: '1px solid #EEE' }}>
        <div style={{ display: 'flex', gap: '15px', flexWrap: 'wrap', alignItems: 'center' }}>
          <FilterButton icon={<Calendar size={18} />} label="Hoje" isActive />
          <FilterSelect label="Status da Venda" />
          <FilterSelect label="Tipo de venda" />
        </div>
      </div>

      {/* Cards KPI */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1px', backgroundColor: '#E0E0E0', border: '1px solid #E0E0E0', borderRadius: '8px', overflow: 'hidden' }}>
        <SummaryItem label="Vendas Totais" value={sales.length} />
        <SummaryItem label="Ticket Médio" value={`R$ ${sales.length ? (totalSales / sales.length).toFixed(2) : '0.00'}`} />
        <SummaryItem label="Itens Vendidos" value={totalItems} />
        <SummaryItem label="Faturamento Bruto" value={`R$ ${totalSales.toFixed(2)}`} isBold />
      </div>

      {/* Tabela de Vendas */}
      <div style={{ backgroundColor: 'white', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', border: '1px solid #EEE' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 0.8fr 2fr 1fr 1fr 1fr', padding: '15px 20px', backgroundColor: '#F9FAFB', borderBottom: '1px solid #EEE', color: '#999', fontSize: '12px', fontWeight: 'bold', textTransform: 'uppercase' }}>
          <div>Horário</div>
          <div>Mesa</div>
          <div>Pedido</div>
          <div>Status</div>
          <div>Cliente</div>
          <div style={{ textAlign: 'right' }}>Total</div>
        </div>
        <div style={{ overflowY: 'auto', flex: 1 }}>
          {sales.length === 0 ? (
            <div style={{ padding: '40px', textAlign: 'center', color: '#999' }}>Nenhuma venda neste caixa ainda.</div>
          ) : (
            sales.map((sale) => (
              <div key={sale.id} style={{ display: 'grid', gridTemplateColumns: '1fr 0.8fr 2fr 1fr 1fr 1fr', padding: '15px 20px', borderBottom: '1px solid #F0F0F0', alignItems: 'center', fontSize: '13px', color: '#333' }}>
                <div style={{ fontWeight: 'bold' }}>{new Date(sale.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</div>
                <div style={{ fontWeight: '600' }}>{sale.tableNum || 'Balcão'}</div>
                <div style={{ color: '#555', fontSize: '12px' }}>{formatItems(sale.items)}</div>
                <div><StatusBadge status={sale.status === 'PENDENTE' ? 'Em andamento' : 'Finalizado'} /></div>
                <div>{sale.clientName || '-'}</div>
                <div style={{ textAlign: 'right', fontWeight: 'bold', fontSize: '14px', color: theme.primary }}>R$ {sale.total.toFixed(2)}</div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

// --- Modal Removido (Usando Importado) ---

// --- COMPONENTES AUXILIARES ---

const StatusBadge = ({ status }: { status: OrderStatus }) => {
  if (status === 'Em andamento') {
    return (
      <span style={{ border: '1px solid #EF5350', color: '#EF5350', padding: '4px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold' }}>
        Em andamento
      </span>
    );
  }
  if (status === 'Finalizado') {
    return (
      <span style={{ color: '#00C853', fontWeight: 'bold', fontSize: '12px' }}>
        Finalizado
      </span>
    );
  }
  return <span>{status}</span>;
}

const SummaryItem = ({ label, value, isBold }: any) => (
  <div style={{ backgroundColor: 'white', padding: '15px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
    <div style={{ fontSize: '12px', color: '#666' }}>{label}</div>
    <div style={{ fontSize: '18px', fontWeight: isBold ? '900' : '600', color: '#212121' }}>{value}</div>
  </div>
);

const FilterButton = ({ icon, label }: any) => (
  <button style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 12px', border: '1px solid #DDD', backgroundColor: 'white', borderRadius: '4px', cursor: 'pointer', color: '#444' }}>
    {icon}
    <span style={{ fontSize: '13px' }}>{label}</span>
  </button>
);

const FilterSelect = ({ label }: any) => (
  <button style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 12px', border: '1px solid #DDD', backgroundColor: '#FAFAFA', borderRadius: '4px', cursor: 'pointer', color: '#444' }}>
    <Filter size={14} color="#888" />
    <span style={{ fontSize: '13px' }}>{label}</span>
    <ChevronDown size={14} color="#888" />
  </button>
);

// (Componentes da tela anterior mantidos)
const DarkTab = ({ label, active, onClick, theme }: any) => (
  <button onClick={onClick} style={{ padding: '0 20px', height: '100%', border: 'none', backgroundColor: active ? 'rgba(255,255,255,0.05)' : 'transparent', color: active ? theme.primary : '#BDBDBD', fontWeight: active ? '600' : '500', cursor: 'pointer', fontSize: '14px', borderBottom: active ? `3px solid ${theme.primary}` : '3px solid transparent', transition: 'all 0.2s' }}>{label}</button>
);
const ZonePill = ({ label, active, count, theme, onClick }: any) => (
  <button onClick={onClick} style={{ padding: '8px 16px', borderRadius: '4px', border: active ? `1px solid ${theme.primary}` : '1px solid #DDD', backgroundColor: active ? 'white' : 'white', color: active ? theme.primary : '#757575', fontWeight: active ? 'bold' : 'normal', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', boxShadow: active ? `0 2px 4px rgba(98, 0, 238, 0.2)` : '0 1px 2px rgba(0,0,0,0.05)' }}>
    {label}
    {(count !== undefined && count > 0) && <span style={{ background: active ? theme.primary : '#EEE', color: active ? 'white' : '#757575', fontSize: '10px', padding: '2px 6px', borderRadius: '4px' }}>{count}</span>}
  </button>
);
const StatusLegend = ({ color, label }: any) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
    <div style={{ width: 10, height: 10, borderRadius: '2px', backgroundColor: color }} />
    <span style={{ fontSize: '12px', color: '#BDBDBD' }}>{label}</span>
  </div>
);
const ModernTableCard = ({ data, theme, isSelected, onClick }: any) => {
  let statusColor = theme.status.free;
  if (data.status === 'occupied') statusColor = theme.status.occupied;
  if (data.status === 'billing') statusColor = theme.status.billing;
  if (data.status === 'reserved') statusColor = theme.status.reserved;
  const isOccupied = data.status === 'occupied' || data.status === 'billing';
  return (
    <div onClick={onClick} style={{ height: '130px', backgroundColor: 'white', borderRadius: data.shape === 'circle' ? '50%' : '8px', border: isSelected ? `2px solid ${theme.primary}` : '1px solid transparent', boxShadow: isSelected ? `0 0 0 4px rgba(98, 0, 238, 0.2)` : '0 2px 5px rgba(0,0,0,0.08)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', position: 'relative', overflow: 'hidden' }}>
      {data.shape === 'square' && <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '6px', background: statusColor }} />}
      {data.shape === 'circle' && <div style={{ position: 'absolute', inset: 0, border: `4px solid ${statusColor}`, borderRadius: '50%', opacity: 0.2 }} />}
      <span style={{ fontSize: '24px', fontWeight: '800', color: theme.textMain }}>{data.id}</span>
      {isOccupied ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', marginTop: '6px' }}>
          <div style={{ fontSize: '11px', color: theme.textSecondary }}>{data.userName}</div>
          <div style={{ fontSize: '12px', fontWeight: '700', color: statusColor }}>{data.currentBill}</div>
        </div>
      ) : (
        <span style={{ fontSize: '12px', color: '#BDBDBD', marginTop: '4px' }}>Livre</span>
      )}
    </div>
  );
};
const StatCard = ({ icon, label, value }: any) => (
  <div style={{ backgroundColor: '#FAFAFA', padding: '12px', borderRadius: '8px', border: '1px solid #EEE', display: 'flex', flexDirection: 'column', gap: '8px' }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
      <span style={{ fontSize: '11px', color: '#757575', fontWeight: '600' }}>{label}</span>
      {icon}
    </div>
    <span style={{ fontSize: '16px', fontWeight: 'bold', color: '#424242' }}>{value}</span>
  </div>
);

export default PDVMainScreen;
