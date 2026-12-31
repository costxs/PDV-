import React, { useState, useEffect } from 'react';
import {
  Utensils, Search, 
  Truck, 
  Smartphone, ChevronRight,
  TrendingUp, Users, ExternalLink, Plus, X, Trash2, CheckSquare, Edit, Lock, Printer, Minus, UserPlus 
} from 'lucide-react';
import { onServerEvent } from '../lib/events';
import { CashierView } from './CashierView';
import { ProductsView } from './ProductsView';
import { KitchenMonitor } from './KitchenMonitor';
import { CashierStatusBadge } from '../components/CashierStatusBadge';
import { CloseTableModal } from '../components/CloseTableModal';
import { QuantityModal } from '../components/QuantityModal';
import { TableActionModal, type TableAction } from '../components/TableActionModal';
import { SubscriptionBar } from '../components/Subscription';
import { ReportsView } from './ReportsView';
import { FinancialAnalysisView } from './FinancialAnalysisView';
import { SettingsView } from './SettingsView';
import { printOrder, generateReceiptHtml, generateReceiptText, generateKitchenHTML, generateKitchenData, generatePosBillData, generatePosBillDataHTML } from '../utils/printer';
import { Order, OrderItem } from '../types';
import { useSettingsStore } from '../store/useSettingsStore';
import { AnimatedLogo } from '../components/AnimatedLogo';
import { useAlertStore } from '../store/useAlertStore';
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
  const [tableAction, setTableAction] = useState<TableAction | null>(null);
  const [settingsTab, setSettingsTab] = useState('printers');
  const [waiterNames, setWaiterNames] = useState<Record<string, string>>({});
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [currentUserName, setCurrentUserName] = useState<string>('');
  const [cashierOpen, setCashierOpen] = useState<boolean | null>(null); // null = ainda não consultado
  const { showConfirm, showAlert } = useAlertStore();

  const currentOrders = selectedTable ? openOrders.filter((o: any) => o.tableNum === selectedTable) : [];
  const isLocked = mode === 'waiter' && currentOrders.length > 0 && currentOrders[0].waiterId && currentOrders[0].waiterId !== currentUserId;

  // A mesa pode ter mais de um pedido aberto; os valores são a soma deles.
  const sumOrders = (field: string) => currentOrders.reduce((acc: number, o: any) => acc + (Number(o[field]) || 0), 0);
  const tableDiscount = sumOrders('discount');
  const canDiscount = mode === 'admin' || mode === 'cashier';

  // --- PRINTERS STATE ---
  const [printers, setPrinters] = useState<any[]>([]);
  const [isPrinterModalOpen, setIsPrinterModalOpen] = useState(false);

  // Tema
  const theme = {
    primary: '#5B2A86',
    primaryDark: '#2A1440',
    iconGray: '#757575',
    bgApp: '#F4F1F9',
    surface: '#FFFFFF',
    textMain: '#2A1440',
    textSecondary: '#757575',
    status: {
      free: '#FFFFFF',
      occupied: '#5B2A86',
      billing: '#C9D8C3',
      reserved: '#FFAB00',
    }
  };

  // Só entra aqui o que tem tela própria e funciona.
  const MENU = {
    pdv: 'Mesas', dash: 'Vendas', cash: 'Caixa', products: 'Produtos', kitchen: 'Cozinha',
    reports: 'Relatórios', calc: 'Financeiro', settings: 'Ajustes',
  };
  const allowed: (keyof typeof MENU)[] =
    mode === 'admin' ? ['pdv', 'dash', 'cash', 'products', 'kitchen', 'reports', 'calc', 'settings']
      : mode === 'cashier' ? ['pdv', 'dash', 'cash']
        : ['pdv'];
  const readyCount = openOrders.filter((o: any) => o.kitchenStatus === 'READY').length;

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
      if (Array.isArray(dataOrders)) setOpenOrders(dataOrders);

      const resCashier = await fetch(`${API_URL}/cashier/status${rid}`);
      if (resCashier.ok) setCashierOpen(!!(await resCashier.json()));
    } catch (error) {
      console.error("Erro ao carregar dados", error);
    }
  };

  // --- AÇÕES DO CARRINHO ---
  const savedItems = (id: number) => openOrders
    .filter((o: any) => o.tableNum === id)
    .flatMap((o: any) => o.items.map((item: any) => ({
      ...item.product,
      price: item.price, // Preço do lançamento, não o atual do cardápio
      quantity: item.quantity,
      observation: item.observation,
      orderItemId: item.id,
      tempId: item.id, // Fixo: a lista se atualiza sozinha e o item continua sendo o mesmo
      saved: true
    })));

  const handleSelectTable = (id: number) => {
    setSelectedTable(id);
    setHasUnsavedItems(false);
    setCart(savedItems(id));
  };

  // O garçom lançou, transferiu ou retirou algo da mesa aberta aqui: mostra na hora.
  // Itens ainda não confirmados neste computador são mantidos.
  useEffect(() => {
    if (selectedTable) setCart(current => [...savedItems(selectedTable), ...current.filter(i => !i.saved)]);
  }, [openOrders]);

  const handleTableActionDone = async (message: string, target?: number) => {
    const from = selectedTable;
    setTableAction(null);
    toast.success(message);
    if (target) {
      setBillingTables(prev => prev.filter(id => id !== from));
      setSelectedTable(target);
      setActiveZone(initialTables.find(t => t.id === target)?.zone ?? activeZone);
    }
    await loadData();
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

  const discardNewItems = () => {
    setCart(cart.filter(item => item.saved));
    setHasUnsavedItems(false);
  };

  // Item já lançado: o servidor tira uma unidade por vez e corrige o total.
  const cancelSentItem = (item: any) => {
    showConfirm(`Retirar 1x ${item.name} da mesa ${selectedTable}? A cozinha não é avisada pela impressora.`, async () => {
      try {
        const res = await fetch(`${API_URL}/orders/items/${item.orderItemId}`, { method: 'DELETE' });
        if (!res.ok) {
          const data = await res.json().catch(() => null);
          showAlert(data?.error || 'Não foi possível retirar o item.');
          return;
        }
        setCart(current => current.flatMap(i => i.tempId !== item.tempId ? [i] : i.quantity > 1 ? [{ ...i, quantity: i.quantity - 1 }] : []));
        toast.success(`1x ${item.name} retirado da mesa.`);
        loadData();
      } catch {
        showAlert('Sem conexão com o servidor. O item não foi retirado.');
      }
    });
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
            discount: tableDiscount,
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
    if (hasOrder && billingTables.includes(tableId)) {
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
    <div className="nao-imprimir" style={{ display: 'flex', flexDirection: 'column', height: '100vh', fontFamily: 'Figtree, sans-serif', backgroundColor: theme.bgApp }}>

      {/* 1. HEADER GLOBAL */}
      <header style={{ backgroundColor: theme.surface, height: '70px', display: 'flex', alignItems: 'center', borderBottom: '1px solid #E0E0E0', boxShadow: '0 2px 10px rgba(91, 42, 134, 0.1)' }}>
        <div style={{ width: '200px', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRight: '1px solid #EEEEEE', background: theme.surface }}>
          <AnimatedLogo />
        </div>
        <nav aria-label="Menu principal" style={{ display: 'flex', flex: 1, minWidth: 0, overflowX: 'auto', alignItems: 'center', gap: '2px', padding: '0 10px' }}>
          {allowed.map((id) => {
            const active = activeTopTab === id;
            return (
              <button
                key={id} type="button" onClick={() => { setSettingsTab('printers'); setActiveTopTab(id); }} aria-current={active ? 'page' : undefined}
                style={{ flex: 'none', height: '44px', padding: '0 clamp(8px, 1.1vw, 15px)', border: 'none', borderRadius: '16px 4px 16px 4px', backgroundColor: active ? '#E0D3F0' : 'transparent', color: '#2A1440', fontSize: 'clamp(14px, 1.22vw, 16px)', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}
              >
                {MENU[id]}
                {id === 'kitchen' && readyCount > 0 && (
                  <span title={`${readyCount} pronto(s) para servir`} style={{ backgroundColor: '#557550', color: 'white', fontSize: '13px', fontWeight: 700, padding: '1px 8px', borderRadius: '8px 2px 8px 2px' }}>{readyCount}</span>
                )}
              </button>
            );
          })}
        </nav>
        <div style={{ flex: 'none', padding: '0 20px 0 8px', display: 'flex', alignItems: 'center', gap: '16px' }}>
          {cashierOpen !== null && (
            <button
              type="button" disabled={!allowed.includes('cash')} onClick={() => setActiveTopTab('cash')}
              style={{ height: '38px', padding: '0 14px', border: 'none', borderRadius: '14px 4px 14px 4px', backgroundColor: cashierOpen ? '#C9D8C3' : '#F6D9D6', color: cashierOpen ? '#2F4A2B' : '#8C1D18', fontSize: '15px', fontWeight: 600, whiteSpace: 'nowrap', cursor: allowed.includes('cash') ? 'pointer' : 'default' }}
            >
              {cashierOpen ? 'Caixa aberto' : 'Caixa fechado'}
            </button>
          )}
          <span style={{ fontSize: '15px', fontWeight: 600, color: '#4A3560', whiteSpace: 'nowrap' }}>{currentUserName || 'Logado'}</span>
          <button
            type="button"
            onClick={() => {
              localStorage.removeItem('pdv_user');
              localStorage.removeItem('pdv_token');
              window.location.reload();
            }}
            style={{ height: '38px', padding: '0 14px', background: 'none', border: '1px solid #CFC3DE', borderRadius: '14px 4px 14px 4px', cursor: 'pointer', color: '#2A1440', fontSize: '15px', fontWeight: 600 }}
          >
            Sair
          </button>
        </div>
      </header>

      <SubscriptionBar onOpen={() => { setSettingsTab('subscription'); setActiveTopTab('settings'); }} />

      {/* --- CONTEÚDO DINÂMICO --- */}

      {activeTopTab === 'pdv' ? (
        // === VIEW 1: MESAS (PDV) ===
        <>
          <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
            <main style={{ flex: 1, padding: '24px', overflowY: 'auto', backgroundColor: '#F4F1F9' }}>
              <div style={{ marginBottom: '18px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '10px 24px' }}>
                <h1 style={{ margin: 0, fontSize: '34px', lineHeight: 1, color: '#2A1440' }}>{activeZone}</h1>
                <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                  <StatusLegend color={theme.status.free} label="Livre" />
                  <StatusLegend color={theme.status.occupied} label="Ocupada" />
                  <StatusLegend color={theme.status.billing} label="Pagando" />
                </div>
              </div>
              <div style={{ marginBottom: '20px', display: 'flex', gap: '10px' }}>
                <ZonePill label="Salão Principal" active={activeZone === 'Salão Principal'} count={getOccupiedCount('Salão Principal')} onClick={() => setActiveZone('Salão Principal')} theme={theme} />
                <ZonePill label="Área Externa" active={activeZone === 'Área Externa'} count={getOccupiedCount('Área Externa')} onClick={() => setActiveZone('Área Externa')} theme={theme} />
                <ZonePill label="Frente" active={activeZone === 'Frente'} count={getOccupiedCount('Frente')} onClick={() => setActiveZone('Frente')} theme={theme} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '16px' }}>
                {filteredTables.map((table) => (
                  <ModernTableCard key={table.id} data={table} theme={theme} isSelected={selectedTable === table.id} onClick={() => handleSelectTable(table.id)} />
                ))}
              </div>
            </main>
            <aside style={{ width: '400px', backgroundColor: '#FFFFFF', borderLeft: '1px solid #DDD3E8', display: 'flex', flexDirection: 'column', color: '#2A1440' }}>
              {selectedTable ? (
                <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>

                  {/* --- HEADER --- */}
                  <div style={{ padding: '24px 24px 10px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <h2 style={{ fontSize: '34px', lineHeight: 1, margin: '0 0 6px 0', color: '#5B2A86' }}>Mesa {selectedTable}</h2>
                      <div style={{ fontSize: '13px', color: '#5F5170' }}>
                        {currentOrders[0]
                          ? `${waiterNames[currentOrders[0].waiterId] || currentOrders[0].clientName || 'Atendente'}, aberta às ${new Date(currentOrders[0].createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
                          : 'Livre'}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <div style={{
                        width: '40px', height: '40px', borderRadius: '16px 4px 16px 4px',
                        backgroundColor: isLocked ? '#C62828' : '#557550',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                      }}>
                        {isLocked ? <Lock size={20} color="white" /> : <Smartphone size={20} color="white" />}
                      </div>
                      <button
                        onClick={() => setIsModalOpen(true)}
                        style={{
                          padding: '0 12px',
                          height: '40px',
                          background: '#5B2A86',
                          border: 'none',
                          borderRadius: '16px 4px 16px 4px',
                          color: 'white',
                          fontSize: '12px',
                          fontWeight: 'bold',
                          cursor: 'pointer',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        Novo pedido
                      </button>
                    </div>
                  </div>

                  {/* --- SEARCH --- */}
                  <div style={{ padding: '10px 24px 20px 24px' }}>
                    <div style={{
                      backgroundColor: '#F4F1F9', borderRadius: '16px 4px 16px 4px', padding: '0 15px', height: '48px',
                      display: 'flex', alignItems: 'center', gap: '10px', border: '1px solid #DDD3E8'
                    }}>
                      <Search size={20} color="#5F5170" />
                      <input
                        type="text"
                        placeholder="Buscar produto..."
                        onFocus={() => setIsModalOpen(true)}
                        style={{
                          background: 'transparent', border: 'none', color: '#2A1440', width: '100%',
                          height: '100%', fontSize: '14px', outline: 'none'
                        }}
                      />
                    </div>
                  </div>

                  {/* --- CURRENT ORDER TITLE --- */}
                  <div style={{ padding: '0 24px', marginBottom: '10px' }}>
                    <h3 style={{ fontSize: '20px', margin: 0, color: '#2A1440' }}>Pedido atual</h3>
                  </div>

                  {/* --- LIST HEADER --- */}
                  <div style={{
                    padding: '0 24px 10px 24px', display: 'grid', gridTemplateColumns: '2fr 1.5fr 1fr',
                    fontSize: '13px', color: '#5F5170', borderBottom: '1px solid #DDD3E8'
                  }}>
                    <div>Produto</div>
                    <div style={{ textAlign: 'center' }}>Quantidade</div>
                    <div style={{ textAlign: 'right' }}>Preço</div>
                  </div>

                  {/* --- LISTA DE ITENS --- */}
                  <div style={{ flex: 1, overflowY: 'auto', padding: '10px 24px' }}>
                    {cart.length === 0 ? (
                      <div style={{ textAlign: 'center', color: '#5F5170', marginTop: '50px' }}>Nenhum item na mesa</div>
                    ) : (
                      cart.map((item, index) => (
                        <div key={index} style={{
                          marginBottom: '15px', paddingBottom: '15px', borderBottom: '1px solid #E4DBEE'
                        }}>
                          {/* Top Row: Name and Price */}
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                            <div style={{ color: '#2A1440', fontWeight: '500', fontSize: '15px', maxWidth: '200px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {item.name}
                            </div>
                            <div style={{ color: '#2A1440', fontWeight: 'bold' }}>
                              R$ {(item.price * item.quantity).toFixed(2)}
                            </div>
                          </div>

                          {/* Bottom Row: Controls */}
                          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1.5fr 1fr', alignItems: 'center' }}>
                            <div style={{ fontSize: '12px', color: '#5F5170' }}>
                              {item.saved ? 'Enviado' : 'Novo'}{item.observation ? `, ${item.observation}` : ''}
                            </div>

                            {/* Quantity Controls */}
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                              {!item.saved ? (
                                <>
                                  <button onClick={() => updateQuantity(item.tempId, -1)} style={{
                                    width: '28px', height: '28px', backgroundColor: '#F4F1F9', border: '1px solid #DDD3E8',
                                    borderRadius: '6px', color: '#5B2A86', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center'
                                  }}><Minus size={14} /></button>
                                  <span style={{ fontWeight: 'bold', fontSize: '14px', minWidth: '20px', textAlign: 'center' }}>{item.quantity}</span>
                                  <button onClick={() => updateQuantity(item.tempId, 1)} style={{
                                    width: '28px', height: '28px', backgroundColor: '#F4F1F9', border: '1px solid #DDD3E8',
                                    borderRadius: '6px', color: '#5B2A86', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center'
                                  }}><Plus size={14} /></button>
                                </>
                              ) : (
                                <span style={{ color: '#5F5170', fontWeight: 'bold' }}>x{item.quantity}</span>
                              )}
                            </div>

                            <div style={{ textAlign: 'right' }}>
                              {(!item.saved || (item.orderItemId && !isLocked)) && (
                                <button
                                  type="button"
                                  onClick={() => item.saved ? cancelSentItem(item) : removeFromCart(item.tempId)}
                                  aria-label={item.saved ? `Retirar ${item.name}` : `Remover ${item.name}`}
                                  title={item.saved ? 'Retirar uma unidade já lançada' : 'Remover'}
                                  style={{
                                    background: 'transparent', border: '1px solid #C62828', borderRadius: '6px', width: '30px', height: '30px',
                                    color: '#C62828', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center'
                                  }}><Trash2 size={14} /></button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* --- FOOTER --- */}
                  <div style={{ backgroundColor: '#FFFFFF', borderTop: '1px solid #DDD3E8', padding: '24px' }}>

                    {/* Unsaved Total */}
                    {hasUnsavedItems && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '15px', color: '#5F5170', fontSize: '14px' }}>
                        <span>Total para confirmar:</span>
                        <span>R$ {cart.filter(i => !i.saved).reduce((acc, item) => acc + (item.price * item.quantity), 0).toFixed(2)}</span>
                      </div>
                    )}

                    {/* Ações da mesa: só com o pedido todo confirmado, para nada se perder na troca */}
                    {currentOrders.length > 0 && !hasUnsavedItems && !isLocked && (
                      <div style={{ display: 'flex', gap: '8px', marginBottom: '18px' }}>
                        {([['transfer', 'Transferir'], ['merge', 'Juntar'], ...(canDiscount ? [['discount', 'Desconto']] : [])] as [TableAction, string][]).map(([id, label]) => (
                          <button key={id} type="button" onClick={() => setTableAction(id)} style={{
                            flex: 1, height: '42px', backgroundColor: 'white', border: '1px solid #8D7BA3', borderRadius: '14px 4px 14px 4px',
                            color: '#2A1440', fontSize: '15px', fontWeight: 600, cursor: 'pointer'
                          }}>{label}</button>
                        ))}
                      </div>
                    )}

                    {tableDiscount > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px', color: '#2F4A2B', fontSize: '15px', fontWeight: 600 }}>
                        <span>Desconto{currentOrders[0]?.discountBy ? ` (${currentOrders[0].discountBy.split(' ')[0]})` : ''}</span>
                        <span>- R$ {tableDiscount.toFixed(2)}</span>
                      </div>
                    )}

                    {/* Main Total */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '20px' }}>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ color: '#5F5170', fontSize: '14px', marginBottom: '5px' }}>Total</span>
                        <span style={{ fontSize: '32px', fontWeight: 'bold', color: '#2A1440' }}>
                          R$ {Math.max(0, cart.reduce((acc, item) => acc + (item.price * item.quantity), 0) - tableDiscount).toFixed(2)}
                        </span>
                      </div>
                    </div>

                    {/* Actions */}
                    {hasUnsavedItems ? (
                      <div style={{ display: 'flex', gap: '15px' }}>
                        <button type="button" onClick={discardNewItems} style={{
                          flex: 1, height: '50px', backgroundColor: '#F4F1F9', border: '1px solid #DDD3E8', borderRadius: '16px 4px 16px 4px',
                          color: '#5B2A86', fontWeight: 'bold', cursor: 'pointer', fontSize: '14px'
                        }}>Descartar novos</button>
                        <button onClick={handleConfirmOrder} style={{
                          flex: 1, height: '50px', backgroundColor: '#5B2A86', border: 'none', borderRadius: '16px 4px 16px 4px',
                          color: 'white', fontWeight: 'bold', cursor: 'pointer', fontSize: '14px'
                        }}>Confirmar pedido</button>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', gap: '15px' }}>
                        <button
                          onClick={() => !isLocked && handleCloseTable()}
                          disabled={isLocked}
                          style={{
                            flex: 1, height: '50px', backgroundColor: '#5B2A86', border: 'none', borderRadius: '16px 4px 16px 4px',
                            color: 'white', fontWeight: 'bold', cursor: isLocked ? 'not-allowed' : 'pointer', fontSize: '14px',
                            opacity: isLocked ? 0.5 : 1
                          }}>
                          {isLocked ? 'Bloqueado' : 'Fechar mesa'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '24px', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
                  <div style={{ width: '80px', height: '80px', borderRadius: '50%', backgroundColor: '#F4F1F9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Utensils size={32} color="#5B2A86" />
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <h3 style={{ color: '#2A1440', margin: '0 0 10px 0' }}>Nenhuma mesa selecionada</h3>
                    <p style={{ color: '#5F5170', margin: 0 }}>Selecione uma mesa para ver os pedidos</p>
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
                  <div style={{ width: '250px', backgroundColor: '#2A1440', color: 'white', display: 'flex', flexDirection: 'column' }}>
                    <div style={{ padding: '20px', borderBottom: '1px solid rgba(255,255,255,0.14)', fontWeight: 'bold' }}>CATEGORIAS</div>
                    <div style={{ overflowY: 'auto', flex: 1 }}>
                      {categories.map(cat => (
                        <div
                          key={cat}
                          onClick={() => setSelectedCategory(cat)}
                          style={{
                            padding: '15px 20px', cursor: 'pointer',
                            backgroundColor: selectedCategory === cat ? '#5B2A86' : 'transparent',
                            borderBottom: '1px solid rgba(255,255,255,0.14)', transition: 'background 0.2s'
                          }}
                        >
                          {cat}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Direita: Lista de Produtos */}
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                    <div style={{ padding: '15px 20px', backgroundColor: '#5B2A86', color: 'white', fontWeight: 'bold', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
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
                  total: Math.max(0, cart.reduce((acc, item) => acc + (item.price * item.quantity), 0) - tableDiscount),
                  discount: tableDiscount,
                  alreadyPaid: sumOrders('paidCash') + sumOrders('paidPix') + sumOrders('paidCard'),
                  alreadyPaidTip: sumOrders('tip'),
                  items: cart
                }}
                onClose={() => setIsCloseTableModalOpen(false)}
                onConfirm={onConfirmPayment}
              />
            )}

            {tableAction && selectedTable && (
              <TableActionModal
                key={tableAction}
                action={tableAction}
                table={selectedTable}
                tables={initialTables}
                busy={new Map(openOrders.map((o: any) => [o.tableNum, o.total]))}
                order={{
                  total: sumOrders('total'), discount: tableDiscount, discountReason: currentOrders[0]?.discountReason,
                  paidCash: sumOrders('paidCash'), paidPix: sumOrders('paidPix'), paidCard: sumOrders('paidCard'),
                }}
                onClose={() => setTableAction(null)}
                onDone={handleTableActionDone}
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
        <SettingsView key={settingsTab} initialTab={settingsTab} />
            ) : activeTopTab === 'cash' ? (
        <DashboardRouter key="cash" theme={theme} defaultModule="cashier" />
      ) : (
        // === VIEW 2: HISTÓRICO DE VENDAS (NOVA TELA) ===
        <DashboardRouter key="sales" theme={theme} defaultModule="sales" />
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
                      <Printer size={20} color={p.isDefault ? '#5B2A86' : '#666'} />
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
              <button onClick={() => setIsPrinterModalOpen(false)} style={{ padding: '10px 20px', background: '#5B2A86', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>OK</button>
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
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, backgroundColor: '#F4F1F9' }}>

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

          <DashboardPillTab
            label="Gorjetas"
            isActive={activeModule === 'tips'}
            onClick={() => setActiveModule('tips')}
            theme={theme}
          />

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
              padding: '6px 15px', borderRadius: '12px 3px 12px 3px', border: '1px solid #DDD3E8', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold',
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
                padding: '6px 15px', borderRadius: '12px 3px 12px 3px', border: '1px solid #DDD3E8', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold',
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
      borderRadius: '16px 4px 16px 4px',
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



// Horário dentro da jornada. Aceita turnos que passam da meia-noite (ex.: 18:00 às 02:00).
const inShift = (createdAt: string, start: string, end: string) => {
  const minutes = (value: string) => { const [h, m] = value.split(':').map(Number); return h * 60 + m; };
  const date = new Date(createdAt);
  const now = date.getHours() * 60 + date.getMinutes();
  const first = minutes(start), last = minutes(end);
  return first <= last ? now >= first && now <= last : now >= first || now <= last;
};

// --- VIEW DE VENDAS (Atualizada com dados reais) ---
const SalesView = ({ theme }: any) => {
  const [loadedSales, setLoadedSales] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'done'>('all');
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
  }, []);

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
      const [cashierRes, salesRes] = await Promise.all([
        fetch(`${API_URL}/cashier/status${rid}`),
        fetch(`${API_URL}/cashier/active-sales${rid}`),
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
      setLoadedSales(data);
    } catch (error) {
      console.error("Erro ao buscar vendas", error);
    }
  };

  const formatItems = (items: any[]) => {
    if (!items || items.length === 0) return "-";
    return items.map(i => `${i.quantity}x ${i.product?.name}`).join(', ');
  };

  const sales = loadedSales.filter((s) =>
    (statusFilter === 'all' || (s.status === 'PENDENTE') === (statusFilter === 'open')) &&
    (!selectedShift || inShift(s.createdAt, selectedShift.startTime, selectedShift.endTime))
  );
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
          <label htmlFor="sale-status" style={{ fontSize: '14px', color: '#4A3560', fontWeight: 600 }}>Situação</label>
          <select id="sale-status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)} style={{ height: '40px', padding: '0 12px', border: '1px solid #8D7BA3', borderRadius: '14px 4px 14px 4px', backgroundColor: 'white', color: '#2A1440', fontSize: '15px' }}>
            <option value="all">Todas</option>
            <option value="open">Em andamento</option>
            <option value="done">Finalizadas</option>
          </select>
        </div>

        {/* SELETOR DE JORNADA */}
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <span style={{ fontSize: '12px', color: '#888', fontWeight: 'bold' }}>JORNADA:</span>
          <button
            onClick={() => setSelectedShift(null)}
            style={{
              padding: '6px 15px', borderRadius: '12px 3px 12px 3px', border: '1px solid #DDD3E8', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold',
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
                padding: '6px 15px', borderRadius: '12px 3px 12px 3px', border: '1px solid #DDD3E8', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold',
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
            <div style={{ padding: '40px', textAlign: 'center', color: '#999' }}>{loadedSales.length ? 'Nenhuma venda com esses filtros.' : 'Nenhuma venda neste caixa ainda.'}</div>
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
      <span style={{ color: '#3F6239', fontWeight: 'bold', fontSize: '13px' }}>
        Finalizado
      </span>
    );
  }
  return <span>{status}</span>;
}

const SummaryItem = ({ label, value, isBold }: any) => (
  <div style={{ backgroundColor: 'white', padding: '15px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
    <div style={{ fontSize: '12px', color: '#666' }}>{label}</div>
    <div style={{ fontSize: '18px', fontWeight: isBold ? '900' : '600', color: '#2A1440' }}>{value}</div>
  </div>
);

// (Componentes da tela anterior mantidos)
const ZonePill = ({ label, active, count, onClick }: any) => (
  <button onClick={onClick} style={{ padding: '10px 18px', borderRadius: '16px 4px 16px 4px', border: active ? '1px solid #2A1440' : '1px solid #CFC3DE', backgroundColor: active ? '#2A1440' : 'white', color: active ? 'white' : '#2A1440', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}>
    {label}
    {(count !== undefined && count > 0) && <span style={{ background: active ? 'white' : '#E0D3F0', color: '#2A1440', fontSize: '12px', fontWeight: '700', padding: '1px 7px', borderRadius: '6px' }}>{count}</span>}
  </button>
);
const StatusLegend = ({ color, label }: any) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
    <div style={{ width: 14, height: 14, borderRadius: '5px 1px 5px 1px', backgroundColor: color, border: '1px solid #8D7BA3' }} />
    <span style={{ fontSize: '13px', fontWeight: '500', color: '#2A1440' }}>{label}</span>
  </div>
);
// Mesa em formato de folha: livre em branco, ocupada em roxo, pagando em verde.
const TABLE_LOOK: Record<string, { bg: string; text: string; soft: string; border: string; label: string }> = {
  free: { bg: '#FFFFFF', text: '#2A1440', soft: '#5F5170', border: '#CFC3DE', label: 'Livre' },
  occupied: { bg: '#5B2A86', text: '#FFFFFF', soft: '#EBDFF7', border: '#5B2A86', label: 'Ocupada' },
  billing: { bg: '#C9D8C3', text: '#2A1440', soft: '#2F4A2B', border: '#557550', label: 'Pagando' },
  reserved: { bg: '#E0D3F0', text: '#2A1440', soft: '#4A3560', border: '#B79AD6', label: 'Reservada' },
};
const ModernTableCard = ({ data, isSelected, onClick }: any) => {
  const look = TABLE_LOOK[data.status] || TABLE_LOOK.free;
  const isOccupied = data.status === 'occupied' || data.status === 'billing';
  return (
    <button type="button" onClick={onClick} style={{ height: '136px', boxSizing: 'border-box', padding: '14px 16px', textAlign: 'left', backgroundColor: look.bg, color: look.text, border: `1px solid ${look.border}`, borderRadius: '28px 4px 28px 4px', outline: isSelected ? '3px solid #2A1440' : 'none', outlineOffset: '3px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', cursor: 'pointer', overflow: 'hidden' }}>
      <span style={{ fontFamily: "'Overlock', sans-serif", fontSize: '32px', fontWeight: 900, lineHeight: 1, paddingLeft: '2px' }}>{data.id}</span>
      <span style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0, width: '100%' }}>
        <span style={{ fontSize: '13px', fontWeight: 500, color: look.soft, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{isOccupied ? `${look.label}, ${data.userName}` : look.label}</span>
        {isOccupied && <span style={{ fontSize: '17px', fontWeight: 700, whiteSpace: 'nowrap' }}>{data.currentBill}</span>}
      </span>
    </button>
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
