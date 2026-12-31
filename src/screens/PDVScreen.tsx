import React, { useState, useEffect } from 'react';
import {
  Utensils, BarChart3, Calculator, Search, Receipt,
  Package, User, Truck, FileText, DollarSign,
  Monitor, Smartphone, Settings, Bell, ChevronRight,
  TrendingUp, Users, Filter, Calendar, ChevronDown, ExternalLink, Plus, X, Trash2, CheckSquare, Edit, Lock, Printer, Minus, UserPlus, LogOut
} from 'lucide-react';
import { onServerEvent } from '../lib/events';
import { CashierView } from './CashierView';
import { ProductsView } from './ProductsView';
import { KitchenMonitor } from './KitchenMonitor';
import { CashierStatusBadge } from '../components/CashierStatusBadge';
import { CloseTableModal } from '../components/CloseTableModal';
import { QuantityModal } from '../components/QuantityModal';
import { ReportsView } from './ReportsView';
import { FinancialAnalysisView } from './FinancialAnalysisView';
import { SettingsView } from './SettingsView';
import { printOrder, generateReceiptHtml, generateReceiptText, generateKitchenHTML, generateKitchenData, generatePosBillData, generatePosBillDataHTML } from '../utils/printer';
import { Order, OrderItem } from '../types';
import { useSettingsStore } from '../store/useSettingsStore';
import { AnimatedLogo } from '../components/AnimatedLogo';
import Dock from '../components/Dock';
import { toast } from 'sonner';
import { getRidParam } from '../utils/auth';
import { API_URL } from '../config';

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
  mode?: 'admin' | 'waiter' | 'cashier' | 'customer';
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
  const [billingTables, setBillingTables] = useState<number[]>([]);

  // States for Quantity Modal
  const [isQuantityModalVisible, setIsQuantityModalVisible] = useState(false);
  const [selectedProductForQty, setSelectedProductForQty] = useState<any | null>(null);

  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');
  const [openOrders, setOpenOrders] = useState<any[]>([]);
  const [hasUnsavedItems, setHasUnsavedItems] = useState(false);
  const [isCloseTableModalOpen, setIsCloseTableModalOpen] = useState(false);
  const [waiterNames, setWaiterNames] = useState<Record<string, string>>({});
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [currentUserName, setCurrentUserName] = useState<string>('');

  const currentOrders = selectedTable ? openOrders.filter((o: any) => o.tableNum === selectedTable) : [];
  const isLocked = mode === 'waiter' && currentOrders.length > 0 && currentOrders[0].waiterId && currentOrders[0].waiterId !== currentUserId;

  // --- PRINTERS STATE ---
  const [printers, setPrinters] = useState<any[]>([]);
  const [isPrinterModalOpen, setIsPrinterModalOpen] = useState(false);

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

  let topMenuItems: any[] = [];

  if (mode === 'admin') {
    topMenuItems = [
      { id: 'pdv', icon: <Utensils size={28} />, label: 'PDV' },
      { id: 'dash', icon: <BarChart3 size={24} />, label: 'Dashboard' },
      { id: 'calc', icon: <Calculator size={24} />, label: 'Calc' },
      { id: 'search', icon: <Search size={24} />, label: 'Preço' },
      { id: 'orders', icon: <Receipt size={24} />, label: 'Notas' },
      { id: 'products', icon: <Package size={24} />, label: 'Produtos' },
      { id: 'customers', icon: <User size={24} />, label: 'Clientes' },
      { id: 'reports', icon: <FileText size={24} />, label: 'Relat.' },
      { id: 'cash', icon: <DollarSign size={24} />, label: 'Caixa' },
      { id: 'kitchen', icon: <Monitor size={24} />, label: 'Cozinha' },
      { id: 'app', icon: <Smartphone size={24} />, label: 'App' },
      { id: 'settings', icon: <Settings size={24} />, label: 'Config' },
    ];
  } else if (mode === 'waiter') {
    topMenuItems = [
      { id: 'pdv', icon: <Utensils size={28} />, label: 'PDV' },
    ];
  } else if (mode === 'cashier') {
    topMenuItems = [
      { id: 'pdv', icon: <Utensils size={28} />, label: 'PDV' },
      { id: 'cash', icon: <DollarSign size={24} />, label: 'Caixa' },
      { id: 'orders', icon: <Receipt size={24} />, label: 'Notas' },
    ];
  } else {
    // Default / customer
    topMenuItems = [
      { id: 'pdv', icon: <Utensils size={28} />, label: 'PDV' },
    ];
  }
  // --- CARREGAMENTO E REALTIME ---
  useEffect(() => {
    loadData();

    // Atualiza na hora quando pedidos ou impressões do restaurante mudam
    const stopEvents = onServerEvent(() => loadData());

    // Polling de segurança (Plano B) a cada 10 segundos
    const pollInterval = setInterval(() => {
      loadData();
    }, 10000);

    return () => {
      stopEvents();
      clearInterval(pollInterval);
    };
  }, [activeTopTab, isModalOpen]);

  const loadData = async () => {
    try {
      const userStr = localStorage.getItem('pdv_user');
      let currentUserId = null;
      let restaurantId: number | null = null;

      if (userStr) {
        try {
          const user = JSON.parse(userStr);
          currentUserId = user.id;
          restaurantId = user.restaurantId;
          setCurrentUserName(user.name?.split(' ')[0] || user.username || 'Usuário');
        } catch (e) {
          console.error("Erro ao fazer parse do usuário local");
        }
      }

      setCurrentUserId(currentUserId);

      if (restaurantId) {
        try {
          const resUsers = await fetch(`${API_URL}/users/${restaurantId}`);
          if (resUsers.ok) {
            const users = await resUsers.json();
            const map: Record<string, string> = {};
            users.forEach((p: any) => map[p.id] = p.name);
            setWaiterNames(map);
          }
        } catch (e) {
          console.error("Erro ao carregar usuários da API", e);
        }
      }

      const rid = restaurantId ? `?rid=${restaurantId}` : '';

      const resProd = await fetch(`${API_URL}/products${rid}`);
      const dataProd = await resProd.json();

      if (Array.isArray(dataProd)) {
        setProducts(dataProd);
        const cats = ['Todos', ...new Set(dataProd.map((p: any) => p.category?.name || 'Geral'))];
        setCategories(cats as string[]);
      } else {
        console.error("Erro: API de produtos não retornou um array", dataProd);
        setProducts([]);
      }

      const resOrders = await fetch(`${API_URL}/orders/open${rid}&t=${Date.now()}`.replace('&t=', rid ? '&t=' : '?t='));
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

    const tableOrders = openOrders.filter((o: any) => o.tableNum === id);

    if (tableOrders.length > 0) {
      const formattedCart = tableOrders.flatMap((o: any) => o.items.map((item: any) => ({
        ...item.product,
        quantity: item.quantity,
        tempId: Math.random(),
        saved: true
      })));
      setCart(formattedCart);
    } else {
      setCart([]);
    }
  };

  // 1. Triggered when clicking a product in the list
  const handleProductClick = (product: any) => {
    setSelectedProductForQty(product);
    setIsQuantityModalVisible(true);
    // Observe: We do NOT close isModalOpen yet, so the list stays visible in background
  };

  // 2. Triggered when confirming quantity in the modal
  const handleConfirmAddItem = (quantity: number, observation?: string) => {
    if (!selectedProductForQty) return;

    const newItem = {
      ...selectedProductForQty,
      quantity,
      observation,
      tempId: Math.random(),
      saved: false
    };

    setCart([...cart, newItem]);
    setHasUnsavedItems(true);

    // Close Modals
    setIsQuantityModalVisible(false);
    setSelectedProductForQty(null);

    // If you want to close the product list as well:
    // setIsModalOpen(false); 
    // OR keep it open for "continue adding":
    // setIsModalOpen(true);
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

    // Separa apenas os itens novos (não salvos) para imprimir na comanda e salvar
    const newItems = cart.filter(i => !i.saved);
    if (newItems.length === 0) return;

    const totalNew = newItems.reduce((acc, item) => acc + (item.price * item.quantity), 0);

    const userStr = localStorage.getItem('pdv_user');
    const restaurantId = userStr ? JSON.parse(userStr).restaurantId : null;

    const savedRes = await fetch(`${API_URL}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tableNum: selectedTable,
        total: totalNew,
        // A observação vai junto para ficar salva (reimpressão, cozinha). O servidor aceita até 140.
        items: newItems.map(i => ({ id: i.id, quantity: i.quantity, price: i.price, observation: (i.observation || '').trim().slice(0, 140) })),
        waiterId: currentUserId,
        restaurantId,
        skipPrint: !!(window as any).electronAPI
      })
    });

    // O servidor devolve o pedido aberto da mesa: createdAt é a hora do primeiro lançamento.
    const savedOrder = savedRes.ok ? await savedRes.json().catch(() => null) : null;
    const openedAt = savedOrder?.createdAt || currentOrders[0]?.createdAt || new Date();

    // --- IMPRESSÃO DA COMANDA DE COZINHA ---
    if (newItems.length > 0 && (window as any).electronAPI) {
      const { printers } = useSettingsStore.getState();
      const kitchenPrinters = printers.filter((p: any) => p.tableControl);

      kitchenPrinters.forEach((printer: any) => {
        const is80 = printer.paperSize === '80mm';
        const options = {
          tableNum: selectedTable,
          items: newItems,
          waiterName: currentUserName || 'Atendente',
          openedAt,
          paperSize: printer.paperSize || '58mm'
        };

        if (is80) {
          const htmlStr = generateKitchenHTML(options as any);
          console.log(`[PRINT] Enviando comanda (NATIVA HTML) para impressora: ${printer.printerName}`);
          if ((window as any).electronAPI.print) {
            (window as any).electronAPI.print(htmlStr, printer.printerName, printer.paperSize || '80mm')
              .then((res: any) => {
                if (res.success) {
                  console.log('Comanda impressa:', res);
                } else {
                  console.error('Erro retornado pela impressora:', res.erro || res.error);
                  toast.error(`🖨️ Impressora Cozinha: ${res.erro || res.error}`, { duration: 6000 });
                }
              })
              .catch((err: any) => {
                console.error('Erro de execução ao imprimir:', err);
                toast.error('🖨️ Falha ao enviar comanda para a cozinha.', { duration: 6000 });
              });
          }
        } else {
          const dataToPrint = generateKitchenData(options as any);
          console.log(`[PRINT] Enviando comanda via biblioteca (electron-pos-printer) para: ${printer.printerName}`);
          if ((window as any).electronAPI.imprimirDadosPos) {
            (window as any).electronAPI.imprimirDadosPos(dataToPrint, printer.printerName, printer.paperSize || '58mm')
              .then((res: any) => {
                if (res.success) {
                  console.log('Comanda impressa:', res);
                } else {
                  console.error('Erro retornado pela impressora:', res.erro || res.error);
                  toast.error(`🖨️ Impressora Cozinha: ${res.erro || res.error}`, { duration: 6000 });
                }
              })
              .catch((err: any) => {
                console.error('Erro de execução ao imprimir:', err);
                toast.error('🖨️ Falha ao enviar comanda para a cozinha.', { duration: 6000 });
              });
          }
        }
      });
    }

    // Atualiza visualmente
    const newCart = cart.map(i => ({ ...i, saved: true }));
    setCart(newCart);
    setHasUnsavedItems(false);
    loadData();
  };


  const handleCloseTable = async () => {
    if (!selectedTable) return;

    // --- VISUAL FEEDBACK: Change table color to purple (billing) ---
    if (!billingTables.includes(selectedTable)) {
      setBillingTables(prev => [...prev, selectedTable]);
    }

    // --- LÓGICA DE IMPRESSÃO IMEDIATA (CONFERÊNCIA) ---
    console.log("Iniciando fechamento de mesa e impressão...");
    try {
      const { printers } = useSettingsStore.getState();
      const tablePrinters = printers.filter(p => p.tableControl);

      if (tablePrinters.length > 0 && (window as any).electronAPI) {
        tablePrinters.forEach(printer => {
          const is80 = printer.paperSize === '80mm';
          const options = {
            tableNum: selectedTable,
            items: cart.map((item: any) => ({
              name: item.name || 'Item',
              quantity: Number(item.quantity) || 1,
              price: Number(item.price) || 0
            })),
            orderId: currentOrders[0]?.id || selectedTable,
            waiterName: currentUserName || 'Atendente',
            createdDate: currentOrders[0]?.createdAt || currentOrders[0]?.created_at || new Date(),
            peopleCount: 1,
            paperSize: printer.paperSize || '58mm'
          };

          if (is80) {
            const htmlStr = generatePosBillDataHTML(options);
            console.log(`[PRINT] Enviando conta (NATIVA HTML) para impressora: ${printer.printerName}`);
            if ((window as any).electronAPI.print) {
              (window as any).electronAPI.print(htmlStr, printer.printerName, printer.paperSize || '80mm')
                .then((res: any) => {
                  if (!res.success) {
                    toast.error(`Erro na impressora '${printer.printerName}': ${res.erro || res.error}`);
                  }
                })
                .catch((err: any) => console.error("Erro IPC Print:", err));
            }
          } else {
            const dataToPrint = generatePosBillData(options);
            console.log(`[PRINT] Enviando conta via biblioteca (electron-pos-printer) para: ${printer.printerName}`);
            if ((window as any).electronAPI.imprimirDadosPos) {
              (window as any).electronAPI.imprimirDadosPos(dataToPrint, printer.printerName, printer.paperSize || '58mm')
                .then((res: any) => {
                  if (!res.success) {
                    toast.error(`Erro na impressora '${printer.printerName}': ${res.erro || res.error}`);
                  }
                })
                .catch((err: any) => console.error("Erro IPC Print:", err));
            }
          }
        });
      }
    } catch (err) {
      console.error("Erro no fluxo de impressão:", err);
    }

    // SEMPRE abre o modal de fechamento, mesmo se a impressora falhar
    setIsCloseTableModalOpen(true);
  };

  const onConfirmPayment = async (paymentData: any) => {
    const { printers } = useSettingsStore.getState();
    if (!selectedTable) return;

    const userStr = localStorage.getItem('pdv_user');
    const restaurantId = userStr ? JSON.parse(userStr).restaurantId : null;

    try {
      const res = await fetch(`${API_URL}/orders/close`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tableNum: selectedTable,
          restaurantId,
          ...paymentData
        })
      });

      if (res.ok) {
        const closedOrder = await res.json();

        // 1. Fecha o Modal de Pagamento
        setIsCloseTableModalOpen(false);

        // 2. LIMPEZA TOTAL (Isso impede a mesa de "voltar")
        setCart([]); // Zera os itens da lateral

        // Remove from billingTables since it's now closed/free
        setBillingTables(prev => prev.filter(id => id !== selectedTable));

        setSelectedTable(null); // Fecha a barra lateral
        setHasUnsavedItems(false); // Remove botão de confirmar

        // 3. Recarrega do zero (A mesa vai ficar verde aqui)
        await loadData();

        // 4. IMPRIMIR RECIBO
        const totalAmount = cart.reduce((acc, item) => acc + (item.price * item.quantity), 0);

        // IMPRESSÃO MOVIDA PARA handleCloseTable (Ao clicar em fechar)
        // A confirmação de pagamento apenas finaliza o pedido.

        // Mantém a impressão antiga como fallback ou para debug
        // const orderToPrint: Order = { ... };
        // printOrder(orderToPrint, itemsToPrint);

        // alert removido pois causava bug de congelamento do touch/ui
      } else {
        const err = await res.json();
        toast.error(`⚠️ ${err.error || 'Falha ao fechar mesa'}`, { duration: 6000 });
      }
    } catch (error) {
      console.error(error);
      toast.error('⚠️ Erro de conexão com o servidor.', { duration: 6000 });
    }
  };


  // Helpers de Visualização
  const getTableStatus = (tableId: number) => {
    const tableOrders = openOrders.filter((o: any) => o.tableNum === tableId);
    const hasOrder = tableOrders.length > 0;
    const totalOrders = tableOrders.reduce((acc: number, o: any) => acc + o.total, 0);
    const clientName = hasOrder ? tableOrders[0].clientName : '';

    // Check locally first for instant feedback
    if (billingTables.includes(tableId)) {
      return { status: 'billing', total: totalOrders, client: clientName };
    }

    if (hasOrder) return { status: 'occupied', total: totalOrders, client: clientName };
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
    <div className="nao-imprimir" style={{ display: 'flex', flexDirection: 'column', height: '100vh', fontFamily: 'Inter, sans-serif', backgroundColor: theme.bgApp }}>

      {/* 1. HEADER GLOBAL */}
      <header style={{ backgroundColor: theme.surface, height: '70px', display: 'flex', alignItems: 'center', borderBottom: '1px solid #E0E0E0', boxShadow: '0 2px 10px rgba(98, 0, 238, 0.1)' }}>
        <div style={{ width: '200px', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRight: '1px solid #EEEEEE', background: theme.surface }}>
          <AnimatedLogo />
        </div>
        <div style={{ display: 'flex', flex: 1, height: '100%', overflowX: 'auto', alignItems: 'center', paddingLeft: '10px' }}>
          <Dock
            items={topMenuItems.map((item) => {
              const hasNotification = item.id === 'kitchen' && openOrders.some((o: any) => o.kitchenStatus === 'READY');
              return {
                icon: (
                  <div style={{ position: 'relative' }}>
                    {item.icon}
                    {hasNotification && (
                      <span style={{ position: 'absolute', top: -5, right: -5, width: 8, height: 8, backgroundColor: '#FF5252', borderRadius: '50%' }} />
                    )}
                  </div>
                ),
                label: item.label,
                onClick: () => setActiveTopTab(item.id)
              };
            })}
            activeItem={topMenuItems.find(i => i.id === activeTopTab)?.label}
            panelHeight={60}
            baseItemSize={45}
            magnification={70}
          />
        </div>
        <div style={{ padding: '0 20px', display: 'flex', alignItems: 'center', gap: '20px', borderLeft: '1px solid #EEEEEE' }}>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '11px', color: theme.primary, fontWeight: 'bold' }}>{currentUserName || 'Logado'}</div>
          </div>
          <div style={{ position: 'relative', cursor: 'pointer' }}>
            <Bell size={20} color={theme.iconGray} />
            <span style={{ position: 'absolute', top: 0, right: 0, width: 8, height: 8, backgroundColor: theme.primary, borderRadius: '50%' }} />
          </div>
          <button
            onClick={() => {
              localStorage.removeItem('pdv_user');
              localStorage.removeItem('pdv_token');
              window.location.reload();
            }}
            title="Sair (Logout)"
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: theme.iconGray, display: 'flex', alignItems: 'center', transition: 'color 0.2s' }}
            onMouseEnter={e => e.currentTarget.style.color = '#FF5252'}
            onMouseLeave={e => e.currentTarget.style.color = theme.iconGray}
          >
            <LogOut size={20} />
          </button>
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
            <aside style={{ width: '400px', backgroundColor: '#1F1D2B', borderLeft: '1px solid #2D303E', display: 'flex', flexDirection: 'column', color: 'white' }}>
              {selectedTable ? (
                <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>

                  {/* --- HEADER --- */}
                  <div style={{ padding: '24px 24px 10px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <h2 style={{ fontSize: '28px', fontWeight: 'bold', margin: '0 0 4px 0', color: 'white', letterSpacing: '0.5px' }}>MESA {selectedTable}</h2>
                      <div style={{ fontSize: '13px', color: '#92909A' }}>
                        1 pessoas, {new Date().toLocaleDateString('pt-BR')} {new Date().toLocaleTimeString('pt-BR')}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <div style={{
                        width: '40px', height: '40px', borderRadius: '8px',
                        backgroundColor: isLocked ? '#FF5252' : '#25D366',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        boxShadow: '0 4px 12px rgba(37, 211, 102, 0.2)'
                      }}>
                        {isLocked ? <Lock size={20} color="white" /> : <Smartphone size={20} color="white" />}
                      </div>
                      <button
                        onClick={() => setIsModalOpen(true)}
                        style={{
                          padding: '0 12px',
                          height: '40px',
                          background: 'linear-gradient(135deg, #E2B568 0%, #C5A466 100%)',
                          border: 'none',
                          borderRadius: '8px',
                          color: '#1F1D2B',
                          fontSize: '12px',
                          fontWeight: 'bold',
                          cursor: 'pointer',
                          boxShadow: '0 4px 12px rgba(197, 164, 102, 0.2)',
                          textTransform: 'uppercase',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        NOVO PEDIDO
                      </button>
                    </div>
                  </div>

                  {/* --- SEARCH --- */}
                  <div style={{ padding: '10px 24px 20px 24px' }}>
                    <div style={{
                      backgroundColor: '#2D303E', borderRadius: '8px', padding: '0 15px', height: '48px',
                      display: 'flex', alignItems: 'center', gap: '10px', border: '1px solid #393C49'
                    }}>
                      <Search size={20} color="#ABBBC2" />
                      <input
                        type="text"
                        placeholder="Buscar produto..."
                        onFocus={() => setIsModalOpen(true)}
                        style={{
                          background: 'transparent', border: 'none', color: 'white', width: '100%',
                          height: '100%', fontSize: '14px', outline: 'none'
                        }}
                      />
                    </div>
                  </div>

                  {/* --- CURRENT ORDER TITLE --- */}
                  <div style={{ padding: '0 24px', marginBottom: '10px' }}>
                    <h3 style={{ fontSize: '18px', fontWeight: 'bold', margin: 0, color: 'white' }}>Current Order</h3>
                  </div>

                  {/* --- LIST HEADER --- */}
                  <div style={{
                    padding: '0 24px 10px 24px', display: 'grid', gridTemplateColumns: '2fr 1.5fr 1fr',
                    fontSize: '13px', color: '#92909A', borderBottom: '1px solid #393C49'
                  }}>
                    <div>Product</div>
                    <div style={{ textAlign: 'center' }}>Quantity</div>
                    <div style={{ textAlign: 'right' }}>Price</div>
                  </div>

                  {/* --- LISTA DE ITENS --- */}
                  <div style={{ flex: 1, overflowY: 'auto', padding: '10px 24px' }}>
                    {cart.length === 0 ? (
                      <div style={{ textAlign: 'center', color: '#555', marginTop: '50px' }}>Nenhum item na mesa</div>
                    ) : (
                      cart.map((item, index) => (
                        <div key={index} style={{
                          marginBottom: '15px', paddingBottom: '15px', borderBottom: '1px solid #2D303E'
                        }}>
                          {/* Top Row: Name and Price */}
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                            <div style={{ color: 'white', fontWeight: '500', fontSize: '15px', maxWidth: '200px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {item.name}
                            </div>
                            <div style={{ color: 'white', fontWeight: 'bold' }}>
                              R$ {(item.price * item.quantity).toFixed(2)}
                            </div>
                          </div>

                          {/* Bottom Row: Controls */}
                          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1.5fr 1fr', alignItems: 'center' }}>
                            <div style={{ fontSize: '12px', color: '#92909A' }}>
                              {item.saved ? 'Enviado' : 'Novo'}
                            </div>

                            {/* Quantity Controls */}
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                              {!item.saved ? (
                                <>
                                  <button onClick={() => updateQuantity(item.tempId, -1)} style={{
                                    width: '28px', height: '28px', backgroundColor: '#2D303E', border: '1px solid #393C49',
                                    borderRadius: '6px', color: 'white', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center'
                                  }}><Minus size={14} /></button>
                                  <span style={{ fontWeight: 'bold', fontSize: '14px', minWidth: '20px', textAlign: 'center' }}>{item.quantity}</span>
                                  <button onClick={() => updateQuantity(item.tempId, 1)} style={{
                                    width: '28px', height: '28px', backgroundColor: '#2D303E', border: '1px solid #393C49',
                                    borderRadius: '6px', color: 'white', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center'
                                  }}><Plus size={14} /></button>
                                </>
                              ) : (
                                <span style={{ color: '#92909A', fontWeight: 'bold' }}>x{item.quantity}</span>
                              )}
                            </div>

                            <div style={{ textAlign: 'right' }}>
                              {!item.saved && (
                                <button onClick={() => removeFromCart(item.tempId)} style={{
                                  background: 'transparent', border: '1px solid #FF5252', borderRadius: '6px', width: '28px', height: '28px',
                                  color: '#FF5252', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center'
                                }}><Trash2 size={14} /></button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* --- FOOTER --- */}
                  <div style={{ backgroundColor: '#1F1D2B', borderTop: '1px solid #393C49', padding: '24px' }}>

                    {/* Unsaved Total */}
                    {hasUnsavedItems && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '15px', color: '#ABBBC2', fontSize: '14px' }}>
                        <span>Total para confirmar:</span>
                        <span>R$ {cart.filter(i => !i.saved).reduce((acc, item) => acc + (item.price * item.quantity), 0).toFixed(2)}</span>
                      </div>
                    )}

                    {/* Main Total */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '20px' }}>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ color: '#ABBBC2', fontSize: '14px', marginBottom: '5px' }}>Total</span>
                        <span style={{ fontSize: '32px', fontWeight: 'bold', color: 'white' }}>
                          R$ {cart.reduce((acc, item) => acc + (item.price * item.quantity), 0).toFixed(2)}
                        </span>
                      </div>
                    </div>

                    {/* Actions */}
                    {hasUnsavedItems ? (
                      <div style={{ display: 'flex', gap: '15px' }}>
                        <button style={{
                          flex: 1, height: '50px', backgroundColor: '#2D303E', border: '1px solid #393C49', borderRadius: '8px',
                          color: '#EA7C69', fontWeight: 'bold', cursor: 'pointer', fontSize: '14px'
                        }}>Cancelar</button>
                        <button onClick={handleConfirmOrder} style={{
                          flex: 1, height: '50px', backgroundColor: '#EA7C69', border: 'none', borderRadius: '8px',
                          color: 'white', fontWeight: 'bold', cursor: 'pointer', fontSize: '14px', boxShadow: '0 8px 24px rgba(234, 124, 105, 0.3)'
                        }}>Confirmar Pedido</button>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', gap: '15px' }}>
                        <button style={{
                          width: '50px', height: '50px', backgroundColor: '#2D303E', border: '1px solid #393C49', borderRadius: '8px',
                          color: 'white', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center'
                        }}>%</button>
                        <button
                          onClick={() => !isLocked && handleCloseTable()}
                          disabled={isLocked}
                          style={{
                            flex: 1, height: '50px', backgroundColor: '#C5A466', border: 'none', borderRadius: '8px',
                            color: '#1F1D2B', fontWeight: 'bold', cursor: isLocked ? 'not-allowed' : 'pointer', fontSize: '14px', textTransform: 'uppercase',
                            opacity: isLocked ? 0.5 : 1
                          }}>
                          {isLocked ? 'Bloqueado' : 'Fechar Mesa'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '24px', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
                  <div style={{ width: '80px', height: '80px', borderRadius: '50%', backgroundColor: '#2D303E', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Utensils size={32} color="#C5A466" />
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <h3 style={{ color: 'white', margin: '0 0 10px 0' }}>Nenhuma Mesa Selecionada</h3>
                    <p style={{ color: '#92909A', margin: 0 }}>Selecione uma mesa para ver os pedidos</p>
                  </div>
                </div>
              )}
            </aside>

            {/* --- MODAL DE PRODUTOS --- */}
            {isModalOpen && (
              <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.7)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
                {/* ... existing modal code, but I'll replace the BLOCK start and end */}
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
                      {Array.isArray(products) && products
                        .filter(p => selectedCategory === 'Todos' || p.category?.name === selectedCategory)
                        .map(product => (
                          <div
                            key={product.id}
                            onClick={() => handleProductClick(product)}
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

            <QuantityModal
              isVisible={isQuantityModalVisible}
              product={selectedProductForQty}
              onConfirm={handleConfirmAddItem}
              onCancel={() => setIsQuantityModalVisible(false)}
              theme={theme}
            />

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
      ) : activeTopTab === 'settings' ? (
        <SettingsView />
      ) : activeTopTab === 'orders' ? (
        <DashboardRouter theme={theme} defaultModule="sales" />
      ) : activeTopTab === 'cash' ? (
        <DashboardRouter theme={theme} defaultModule="cashier" />
      ) : (
        // === VIEW 2: HISTÓRICO DE VENDAS (NOVA TELA) ===
        <DashboardRouter theme={theme} defaultModule="sales" />
      )}

      {/* --- MODAL DE IMPRESSORAS --- */}
      {isPrinterModalOpen && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.7)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1100 }}>
          <div style={{ width: '500px', backgroundColor: 'white', borderRadius: '8px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '15px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0 }}>Impressoras Disponíveis</h3>
              <button onClick={() => setIsPrinterModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}><X size={20} /></button>
            </div>

            <div style={{ maxHeight: '300px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {printers.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '20px', color: '#666' }}>Nenhuma impressora encontrada.</div>
              ) : (
                printers.map((p, idx) => (
                  <div key={idx} style={{ padding: '10px', border: '1px solid #EEE', borderRadius: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <Printer size={20} color={p.isDefault ? '#6200EE' : '#666'} />
                      <div>
                        <div style={{ fontWeight: 'bold' }}>{p.name}</div>
                        <div style={{ fontSize: '12px', color: '#888' }}>{p.description || 'Sem descrição'}</div>
                      </div>
                    </div>
                    {p.isDefault && <span style={{ background: '#E0E0E0', padding: '2px 6px', borderRadius: '4px', fontSize: '10px' }}>Padrão</span>}
                  </div>
                ))
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '10px', borderTop: '1px solid #EEE' }}>
              <button onClick={() => setIsPrinterModalOpen(false)} style={{ padding: '10px 20px', background: '#6200EE', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>OK</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// --- COMPONENTE ROTEADOR DO DASHBOARD (COM VISUAL PÍLULA) ---

const DashboardRouter = ({ theme, defaultModule = 'sales' }: { theme: any, defaultModule?: 'sales' | 'cashier' | 'tips' }) => {
  const [activeModule, setActiveModule] = useState<'sales' | 'cashier' | 'tips'>(defaultModule);

  useEffect(() => {
    setActiveModule(defaultModule);
  }, [defaultModule]);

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
            {activeModule === 'sales' ? 'Visão Geral' : activeModule === 'tips' ? 'Gorjetas' : 'Controle de Caixa'}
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
          <DashboardPillTab
            label="Gorjetas"
            isActive={activeModule === 'tips'}
            onClick={() => setActiveModule('tips')}
            theme={theme}
          />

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
        ) : activeModule === 'tips' ? (
          <TipsView theme={theme} />
        ) : (
          <CashierView theme={theme} />
        )}
      </div>
    </div>
  );
};

// --- VIEW DE GORJETAS ---
const TipsView = ({ theme }: any) => {
  const [tipsData, setTipsData] = useState<{ total: number, byWaiter: any[] }>({ total: 0, byWaiter: [] });
  const [loading, setLoading] = useState(true);
  const [shifts, setShifts] = useState<any[]>([]);
  const [selectedShift, setSelectedShift] = useState<any>(null);

  useEffect(() => {
    fetchShifts();
  }, []);

  useEffect(() => {
    fetchTips();
  }, [selectedShift]);

  const fetchShifts = async () => {
    try {
      const rid = getRidParam();
      const res = await fetch(`${API_URL}/shifts${rid}`);
      const data = await res.json();
      setShifts(data);
    } catch (error) {
      console.error("Erro ao buscar jornadas", error);
    }
  };

  const fetchTips = async () => {
    try {
      setLoading(true);
      const rid = getRidParam();
      const shiftParams = selectedShift ? `&start=${selectedShift.startTime}&end=${selectedShift.endTime}` : '';
      const res = await fetch(`${API_URL}/cashier/tips${rid}${shiftParams}`);
      const data = await res.json();
      setTipsData(data);
    } catch (error) {
      console.error("Erro ao buscar gorjetas", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '800px', margin: '0 auto' }}>
      {/* SELETOR DE JORNADA */}
      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', justifyContent: 'center', backgroundColor: 'white', padding: '15px', borderRadius: '8px', border: '1px solid #EEE' }}>
          <span style={{ fontSize: '12px', color: '#888', fontWeight: 'bold' }}>FILTRAR JORNADA:</span>
          <button
            onClick={() => setSelectedShift(null)}
            style={{
              padding: '6px 15px', borderRadius: '20px', border: '1px solid #DDD', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold',
              background: selectedShift === null ? theme.primary : 'white',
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
                padding: '6px 15px', borderRadius: '20px', border: '1px solid #DDD', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold',
                background: selectedShift?.id === s.id ? theme.primary : 'white',
                color: selectedShift?.id === s.id ? 'white' : '#666'
              }}
            >
              {s.name.toUpperCase()}
            </button>
          ))}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px', backgroundColor: 'white', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', border: '1px solid #EEE' }}>
        <div>
          <h2 style={{ margin: 0, color: theme.textMain }}>Controle de Gorjetas (10%)</h2>
          <p style={{ margin: '5px 0 0 0', color: theme.textSecondary, fontSize: '14px' }}>Acumulado do caixa atual</p>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '14px', color: '#666' }}>Total Arrecadado</div>
          <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#00C853' }}>R$ {tipsData.total.toFixed(2)}</div>
        </div>
      </div>

      <div style={{ backgroundColor: 'white', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', border: '1px solid #EEE', overflow: 'hidden' }}>
        <div style={{ padding: '15px 20px', backgroundColor: '#F9FAFB', borderBottom: '1px solid #EEE', display: 'grid', gridTemplateColumns: '2fr 1fr', fontWeight: 'bold', color: '#666', textTransform: 'uppercase', fontSize: '12px' }}>
          <div>Garçom</div>
          <div style={{ textAlign: 'right' }}>Valor Acumulado</div>
        </div>
        
        {loading ? (
           <div style={{ padding: '40px', textAlign: 'center', color: '#999' }}>Carregando dados...</div>
        ) : tipsData.byWaiter.length === 0 ? (
          <div style={{ padding: '40px', textAlign: 'center', color: '#999' }}>Nenhuma gorjeta registrada neste caixa ainda.</div>
        ) : (
          tipsData.byWaiter.map((waiter, idx) => (
            <div key={idx} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', padding: '15px 20px', borderBottom: '1px solid #F0F0F0', alignItems: 'center', transition: 'background-color 0.2s' }} onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#F5F5F5'} onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}>
              <div style={{ fontWeight: 'bold', color: '#333', display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '32px', height: '32px', borderRadius: '50%', backgroundColor: theme.primary + '20', color: theme.primary, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '14px' }}>
                  {waiter.name.charAt(0).toUpperCase()}
                </div>
                {waiter.name}
              </div>
              <div style={{ textAlign: 'right', fontWeight: 'bold', fontSize: '16px', color: '#00C853' }}>
                R$ {waiter.amount.toFixed(2)}
              </div>
            </div>
          ))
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
  const [selectedSale, setSelectedSale] = useState<any>(null);
  const [shifts, setShifts] = useState<any[]>([]);
  const [selectedShift, setSelectedShift] = useState<any>(null);

  useEffect(() => {
    fetchShifts();
  }, []);

  useEffect(() => {
    fetchSales();
    const interval = setInterval(fetchSales, 5000); // Atualiza a cada 5s
    return () => clearInterval(interval);
  }, [selectedShift]);

  const fetchShifts = async () => {
    try {
      const rid = getRidParam();
      const res = await fetch(`${API_URL}/shifts${rid}`);
      const data = await res.json();
      setShifts(data);
    } catch (error) {
      console.error("Erro ao buscar jornadas", error);
    }
  };

  const fetchSales = async () => {
    try {
      const rid = getRidParam();
      const shiftParams = selectedShift ? `&start=${selectedShift.startTime}&end=${selectedShift.endTime}` : '';
      const [cashierRes, salesRes] = await Promise.all([
        fetch(`${API_URL}/cashier/status${rid}`),
        fetch(`${API_URL}/cashier/active-sales${rid}${shiftParams}`),
      ]);
      if (!cashierRes.ok || !salesRes.ok) throw new Error('Resposta inválida da API');
      const openCashier = await cashierRes.json();
      let data: any[] = await salesRes.json();

      // A tela zera a cada fechamento de caixa. Com o caixa aberto, a API já manda só as vendas dele.
      // Com o caixa fechado ela manda as últimas 24h: fica só o que foi lançado depois do fechamento.
      if (!openCashier) {
        const historyRes = await fetch(`${API_URL}/cashier/history${rid}`);
        if (!historyRes.ok) throw new Error('Resposta inválida da API');
        const closed: any[] = await historyRes.json();
        const lastClosing = Math.max(0, ...closed.map((c) => (c.closedAt ? new Date(c.closedAt).getTime() : 0)));
        data = data.filter((s) => new Date(s.createdAt).getTime() > lastClosing);
      }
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

  const handlePrintReceipt = async (sale: any) => {
    if (!(window as any).electronAPI) {
      console.log("A impressão só funciona no aplicativo desktop (Electron).");
      return;
    }

    const { printers } = useSettingsStore.getState();
    const kitchenPrinters = printers.filter((p: any) => p.tableControl);
    const printersToUse = kitchenPrinters.length > 0 ? kitchenPrinters : [{ printerName: 'Cozinha' }];

    for (const printer of printersToUse) {
      const is80 = printer.paperSize === '80mm';
      const options = {
        tableNum: sale.tableNum || 'Balcao',
        items: (sale.items || []).map((item: any) => ({
          name: item.product?.name || item.name || 'Item',
          quantity: Number(item.quantity) || 1,
          observation: item.observation || item.notes
        })),
        waiterName: sale.waiterName || sale.clientName || 'Atendente',
        openedAt: sale.createdAt,
        paperSize: printer.paperSize || '58mm'
      };

      if (is80) {
        const htmlStr = generateKitchenHTML(options as any);
        console.log(`[PRINT] Reimpressão comanda (NATIVA HTML) para: ${printer.printerName}`);
        if ((window as any).electronAPI.print) {
          await (window as any).electronAPI.print(htmlStr, printer.printerName, printer.paperSize || '80mm');
        }
      } else {
        const dataToPrint = generateKitchenData(options as any);
        console.log(`[PRINT] Reimpressão comanda via biblioteca (electron-pos-printer) para: ${printer.printerName}`);
        if ((window as any).electronAPI.imprimirDadosPos) {
          await (window as any).electronAPI.imprimirDadosPos(dataToPrint, printer.printerName, printer.paperSize || '58mm');
        } else if ((window as any).electronAPI.imprimirTextoBruto) {
          const plainText = dataToPrint.map((d: any) => d.value.replace(/<[^>]+>/g, '')).join('\n');
          await (window as any).electronAPI.imprimirTextoBruto(plainText, printer.printerName, printer.paperSize || '58mm');
        }
      }
    }
  };


  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Filtros */}
      <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', border: '1px solid #EEE', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: '15px', flexWrap: 'wrap', alignItems: 'center' }}>
          <FilterButton icon={<Calendar size={18} />} label="Hoje" isActive />
          <FilterSelect label="Status da Venda" />
          <FilterSelect label="Tipo de venda" />
        </div>

        {/* SELETOR DE JORNADA */}
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <span style={{ fontSize: '12px', color: '#888', fontWeight: 'bold' }}>JORNADA:</span>
          <button
            onClick={() => setSelectedShift(null)}
            style={{
              padding: '6px 15px', borderRadius: '20px', border: '1px solid #DDD', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold',
              background: selectedShift === null ? theme.primary : 'white',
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
                padding: '6px 15px', borderRadius: '20px', border: '1px solid #DDD', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold',
                background: selectedShift?.id === s.id ? theme.primary : 'white',
                color: selectedShift?.id === s.id ? 'white' : '#666'
              }}
            >
              {s.name.toUpperCase()}
            </button>
          ))}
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
              <div
                key={sale.id}
                onClick={() => setSelectedSale(sale)}
                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#F5F5F5'}
                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                style={{ display: 'grid', gridTemplateColumns: '1fr 0.8fr 2fr 1fr 1fr 1fr', padding: '15px 20px', borderBottom: '1px solid #F0F0F0', alignItems: 'center', fontSize: '13px', color: '#333', cursor: 'pointer', transition: 'background-color 0.2s' }}
              >
                <div style={{ fontWeight: 'bold' }}>{new Date(sale.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</div>
                <div style={{ fontWeight: '600' }}>{sale.tableNum || 'Balcão'}</div>
                <div style={{ color: '#555', fontSize: '12px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{formatItems(sale.items)}</div>
                <div><StatusBadge status={sale.status === 'PENDENTE' ? 'Em andamento' : 'Finalizado'} /></div>
                <div>{sale.clientName || '-'}</div>
                <div style={{ textAlign: 'right', fontWeight: 'bold', fontSize: '14px', color: theme.primary }}>R$ {sale.total.toFixed(2)}</div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Modal de Detalhes da Venda */}
      {selectedSale && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1200 }}>
          <div style={{ backgroundColor: 'white', width: '500px', borderRadius: '12px', overflow: 'hidden', display: 'flex', flexDirection: 'column', boxShadow: '0 10px 30px rgba(0,0,0,0.2)' }}>

            <div style={{ padding: '20px', borderBottom: '1px solid #EEE', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#FAFAFA' }}>
              <h3 style={{ margin: 0, fontSize: '18px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                <ExternalLink size={20} color={theme.primary} />
                Detalhes da Venda #{selectedSale.id}
              </h3>
              <button onClick={() => setSelectedSale(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#888' }}><X size={24} /></button>
            </div>

            <div style={{ padding: '20px', flex: 1, overflowY: 'auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px', fontSize: '14px', color: '#555' }}>
                <div><strong>Mesa/Local:</strong> {selectedSale.tableNum || 'Balcão'}</div>
                <div><strong>Cliente:</strong> {selectedSale.clientName || 'Não informado'}</div>
                <div><strong>Hora:</strong> {new Date(selectedSale.createdAt).toLocaleTimeString('pt-BR')}</div>
              </div>

              <div style={{ marginBottom: '10px', fontWeight: 'bold', fontSize: '12px', color: '#888', textTransform: 'uppercase' }}>Itens Consumidos</div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {selectedSale.items?.map((item: any, idx: number) => (
                  <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '10px', borderBottom: '1px dashed #EEE', fontSize: '14px' }}>
                    <div><span style={{ fontWeight: 'bold', color: theme.primary }}>{item.quantity}x</span> {item.product?.name}</div>
                    <div style={{ fontWeight: '600' }}>R$ {(item.price * item.quantity).toFixed(2)}</div>
                  </div>
                ))}
              </div>

              <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'space-between', fontSize: '18px', fontWeight: 'bold' }}>
                <span>Total:</span>
                <span style={{ color: theme.primary }}>R$ {selectedSale.total.toFixed(2)}</span>
              </div>
            </div>

            <div style={{ padding: '20px', borderTop: '1px solid #EEE', display: 'flex', justifyContent: 'flex-end', gap: '10px', backgroundColor: '#FAFAFA' }}>
              <button
                onClick={() => handlePrintReceipt(selectedSale)}
                style={{ padding: '10px 20px', border: '1px solid #DDD', borderRadius: '6px', background: 'white', color: '#333', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 'bold' }}
              >
                <Printer size={18} /> Re-imprimir Comanda
              </button>
              <button onClick={() => setSelectedSale(null)} style={{ padding: '10px 20px', border: 'none', borderRadius: '6px', background: theme.primary, color: 'white', cursor: 'pointer', fontWeight: 'bold' }}>Fechar</button>
            </div>

          </div>
        </div>
      )}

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
