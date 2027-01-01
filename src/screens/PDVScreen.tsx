import React, { useState, useEffect, useRef } from 'react';
import { Plus, Trash2, Minus, Printer } from 'lucide-react';
import { onServerEvent } from '../lib/events';
import { CashierView } from './CashierView';
import { SalesView } from './SalesView';
import { ProductsView } from './ProductsView';
import { KitchenMonitor } from './KitchenMonitor';
import { CloseTableModal } from '../components/CloseTableModal';
import { QuantityModal } from '../components/QuantityModal';
import { ProductPicker } from '../components/ProductPicker';
import { SalviaSymbol } from '../components/SalviaLogo';
import { brl, hour } from '../components/ui';
import { TableActionModal, type TableAction } from '../components/TableActionModal';
import { SubscriptionBar } from '../components/Subscription';
import { ReportsView } from './ReportsView';
import { FinancialAnalysisView } from './FinancialAnalysisView';
import { SettingsView } from './SettingsView';
import { generateKitchenHTML, generateKitchenData, generatePosBillData, generatePosBillDataHTML } from '../utils/printer';
import { useSettingsStore } from '../store/useSettingsStore';
import { AnimatedLogo } from '../components/AnimatedLogo';
import { useAlertStore } from '../store/useAlertStore';
import { toast } from 'sonner';
import { API_URL } from '../config';
import { api } from '../lib/api';

// --- Tipagem ---
type TableStatus = 'free' | 'occupied' | 'reserved' | 'billing';
type TableShape = 'square' | 'circle';
type ZoneType = 'Salão Principal' | 'Área Externa' | 'Frente';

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

const PDVMainScreen: React.FC<PDVScreenProps> = ({ mode = 'customer' }) => {
  // Controle de Navegação
  const [activeTopTab, setActiveTopTab] = useState('pdv'); // 'pdv' = Mesas, 'dash' = Vendas

  // Controle Mesas
  const [activeZone, setActiveZone] = useState<ZoneType>('Salão Principal');
  const [selectedTable, setSelectedTable] = useState<number | null>(null);

  // --- ESTADOS DO PEDIDO ---
  const [cart, setCart] = useState<any[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  // Mesas que foram para o pagamento. A chave leva pedido e total: se a mesa mudar, ela volta a Ocupada.
  const [billingTables, setBillingTables] = useState<string[]>([]);
  const billingKey = (table: number) => {
    const orders = openOrders.filter((o: any) => o.tableNum === table);
    return orders.length ? `${orders[0].id}:${table}:${orders.reduce((sum: number, o: any) => sum + o.total, 0).toFixed(2)}` : '';
  };
  const markBilling = (table: number) => {
    const key = billingKey(table);
    if (key) setBillingTables(prev => prev.includes(key) ? prev : [...prev.slice(-99), key]);
  };
  const markBillingRef = useRef(markBilling);
  markBillingRef.current = markBilling;
  useEffect(() => {
    // O PrintListener avisa quando o controle pedido pelo app do garçom chega para imprimir.
    const onBilling = (e: Event) => markBillingRef.current((e as CustomEvent).detail.tableNum);
    window.addEventListener('table-billing', onBilling);
    return () => window.removeEventListener('table-billing', onBilling);
  }, []);
  const [printingBill, setPrintingBill] = useState(false);
  const printedBills = useRef(new Set<string>()); // pedido:mesa com controle já impresso neste computador

  // States for Quantity Modal
  const [selectedProductForQty, setSelectedProductForQty] = useState<any | null>(null);

  const [products, setProducts] = useState<any[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [openOrders, setOpenOrders] = useState<any[]>([]);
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

  const newItems = cart.filter((i) => !i.saved);
  const sentItems = cart.filter((i) => i.saved);
  const tableTotal = Math.max(0, cart.reduce((sum, i) => sum + i.price * i.quantity, 0) - tableDiscount);
  const tablePaid = sumOrders('paidCash') + sumOrders('paidPix') + sumOrders('paidCard');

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
    setCart(savedItems(id));
  };

  // O garçom lançou, transferiu ou retirou algo da mesa aberta aqui: mostra na hora.
  // Itens ainda não confirmados neste computador são mantidos.
  useEffect(() => {
    if (selectedTable) setCart(current => [...savedItems(selectedTable), ...current.filter(i => !i.saved)]);
  }, [openOrders]);

  const handleTableActionDone = async (message: string, target?: number) => {
    setTableAction(null);
    toast.success(message);
    if (target) {
      setSelectedTable(target);
      setActiveZone(initialTables.find(t => t.id === target)?.zone ?? activeZone);
    }
    await loadData();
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

    setSelectedProductForQty(null);
  };

  const removeFromCart = (tempId: number) => {
    setCart(cart.filter(item => item.tempId !== tempId));
  };

  const discardNewItems = () => {
    setCart(cart.filter(item => item.saved));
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
  };

  const handleConfirmOrder = async () => {
    if (!selectedTable) return;

    // Só os itens novos vão para o servidor e para a cozinha.
    if (newItems.length === 0 || isSending) return;

    let openedAt: any = currentOrders[0]?.createdAt || new Date();
    setIsSending(true);
    try {
      const savedOrder = await api('/orders', 'POST', {
        tableNum: selectedTable,
        // A observação vai junto para ficar salva (reimpressão, cozinha). O servidor aceita até 140.
        items: newItems.map(i => ({ id: i.id, quantity: i.quantity, observation: (i.observation || '').trim().slice(0, 140) })),
        skipPrint: !!(window as any).electronAPI
      });
      // O servidor devolve o pedido aberto da mesa: createdAt é a hora do primeiro lançamento.
      openedAt = savedOrder?.createdAt || openedAt;
    } catch (e) {
      // Não salvou: não imprime e os itens continuam em "Falta confirmar".
      showAlert((e as Error).message, 'O pedido não foi enviado');
      return;
    } finally {
      setIsSending(false);
    }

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
                  toast.error(`Impressora Cozinha: ${res.erro || res.error}`, { duration: 6000 });
                }
              })
              .catch((err: any) => {
                console.error('Erro de execução ao imprimir:', err);
                toast.error('Falha ao enviar comanda para a cozinha.', { duration: 6000 });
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
                  toast.error(`Impressora Cozinha: ${res.erro || res.error}`, { duration: 6000 });
                }
              })
              .catch((err: any) => {
                console.error('Erro de execução ao imprimir:', err);
                toast.error('Falha ao enviar comanda para a cozinha.', { duration: 6000 });
              });
          }
        }
      });
    }

    // Atualiza visualmente
    const newCart = cart.map(i => ({ ...i, saved: true }));
    setCart(newCart);
    toast.success(`Pedido da mesa ${selectedTable} enviado à cozinha.`);
    loadData();
  };


  // O controle de mesa (a conta) sai uma vez só. Para outra via, só pelo botão Controle de mesa, aqui ou no app.
  const billKey = `${currentOrders[0]?.id}:${selectedTable}`;
  const billPrint: { status: string; at: string; changed: boolean } | null | undefined = currentOrders[0]?.billPrint;
  const billPrinted = !!billPrint || printedBills.current.has(billKey);

  const printBill = async (asked: boolean) => {
    const order = currentOrders[0];
    if (!order || !selectedTable || printingBill) return;
    const electron = (window as any).electronAPI;
    const tablePrinters = useSettingsStore.getState().printers.filter((p) => p.tableControl);
    setPrintingBill(true);
    try {
      if (!electron) {
        // No navegador quem imprime é o computador com o programa instalado.
        if (!asked) return;
        await api('/print-requests', 'POST', { tableNum: selectedTable, orderId: order.id, type: 'bill', reprint: true });
        toast.success('Controle de mesa enviado para o computador da impressora.');
        loadData();
        return;
      }
      if (!tablePrinters.length) {
        if (asked) showAlert('Escolha uma impressora em Ajustes, Impressoras.', 'Nenhuma impressora para o controle de mesa');
        return;
      }
      printedBills.current.add(billKey);
      const results = await Promise.all(tablePrinters.map(async (printer) => {
        const options = {
          tableNum: selectedTable,
          items: cart.map((item: any) => ({ name: item.name || 'Item', quantity: Number(item.quantity) || 1, price: Number(item.price) || 0 })),
          orderId: order.id,
          waiterName: currentUserName || 'Atendente',
          createdDate: order.createdAt || order.created_at || new Date(),
          peopleCount: 1,
          discount: tableDiscount,
          paperSize: printer.paperSize || '58mm'
        };
        try {
          const res = printer.paperSize === '80mm'
            ? await electron.print(generatePosBillDataHTML(options), printer.printerName, '80mm')
            : await electron.imprimirDadosPos(generatePosBillData(options), printer.printerName, options.paperSize);
          if (!res.success) toast.error(`A impressora ${printer.printerName} não imprimiu: ${res.erro || res.error}`);
          return !!res.success;
        } catch (err) {
          console.error('Falha ao imprimir o controle de mesa:', err);
          toast.error(`A impressora ${printer.printerName} não respondeu.`);
          return false;
        }
      }));
      if (!results.some(Boolean)) {
        printedBills.current.delete(billKey); // Não saiu: o próximo Fechar mesa tenta de novo.
        return;
      }
      markBilling(selectedTable);
      if (asked) toast.success(`Controle da mesa ${selectedTable} impresso.`);
      // Avisa o app do garçom que já saiu. Servidor anterior à 1.9.3 não manda billPrint e imprimiria outra via.
      if (order.billPrint !== undefined) {
        await api('/print-requests', 'POST', { tableNum: selectedTable, orderId: order.id, type: 'bill', printed: true });
        loadData();
      }
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setPrintingBill(false);
    }
  };

  const handleCloseTable = async () => {
    if (!selectedTable) return;

    markBilling(selectedTable);
    if (!billPrinted) printBill(false);

    // SEMPRE abre o modal de fechamento, mesmo se a impressora falhar
    setIsCloseTableModalOpen(true);
  };

  const onConfirmPayment = async (paymentData: any) => {
    if (!selectedTable) return;

    try {
      const res = await fetch(`${API_URL}/orders/close`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tableNum: selectedTable,
          ...paymentData
        })
      });

      if (res.ok) {
        // 1. Fecha o Modal de Pagamento
        setIsCloseTableModalOpen(false);

        // 2. LIMPEZA TOTAL (Isso impede a mesa de "voltar")
        setCart([]); // Zera os itens da lateral

        setSelectedTable(null); // Fecha a barra lateral

        // 3. Recarrega do zero (A mesa vai ficar verde aqui)
        await loadData();

        toast.success('Mesa fechada e liberada.');
      } else {
        const err = await res.json();
        toast.error(err.error || 'Não foi possível fechar a mesa.', { duration: 6000 });
      }
    } catch (error) {
      console.error(error);
      toast.error('Sem conexão com o servidor. A mesa não foi fechada.', { duration: 6000 });
    }
  };


  // Helpers de Visualização
  const getTableStatus = (tableId: number) => {
    const tableOrders = openOrders.filter((o: any) => o.tableNum === tableId);
    const hasOrder = tableOrders.length > 0;
    const totalOrders = tableOrders.reduce((acc: number, o: any) => acc + o.total, 0);
    const clientName = hasOrder ? tableOrders[0].clientName : '';

    // Pagando: o controle de mesa saiu e nada mudou depois, ou alguém abriu o pagamento neste computador.
    const bill = tableOrders[0]?.billPrint;
    if (hasOrder && ((bill && !bill.changed) || billingTables.includes(billingKey(tableId)))) {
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
      currentBill: brl(info.total),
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
            <aside className="sv-panel" aria-label={selectedTable ? `Comanda da mesa ${selectedTable}` : 'Comanda'}>
              {selectedTable ? (
                <>
                  <header>
                    <h2>Mesa {selectedTable}</h2>
                    <p>
                      {!currentOrders[0] ? 'Livre'
                        : isLocked ? `Aberta por ${waiterNames[currentOrders[0].waiterId] || 'outro garçom'}. Só quem abriu pode mexer.`
                          : `${waiterNames[currentOrders[0].waiterId] || currentOrders[0].clientName || 'Atendente'}, aberta às ${hour(currentOrders[0].createdAt)}`}
                    </p>
                    <button type="button" className="sv-btn wide" disabled={isLocked} onClick={() => setIsModalOpen(true)}><Plus size={20} /> Adicionar produto</button>
                  </header>

                  <div className="sv-order">
                    {newItems.length > 0 && (
                      <section className="new">
                        <h3>Falta confirmar</h3>
                        <ul>
                          {newItems.map((item) => (
                            <li key={item.tempId}>
                              <span className="name">{item.name}</span>
                              <span className="price">{brl(item.price * item.quantity)}</span>
                              {item.observation && <span className="obs">{item.observation}</span>}
                              <span className="sv-step">
                                <button type="button" className="sv-icon" aria-label={`Diminuir ${item.name}`} disabled={item.quantity === 1} onClick={() => updateQuantity(item.tempId, -1)}><Minus size={18} /></button>
                                <b>{item.quantity}</b>
                                <button type="button" className="sv-icon" aria-label={`Aumentar ${item.name}`} onClick={() => updateQuantity(item.tempId, 1)}><Plus size={18} /></button>
                              </span>
                              <button type="button" className="sv-icon danger" aria-label={`Remover ${item.name}`} onClick={() => removeFromCart(item.tempId)}><Trash2 size={18} /></button>
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}
                    {sentItems.length > 0 && (
                      <section>
                        {newItems.length > 0 && <h3>Já na mesa</h3>}
                        <ul>
                          {sentItems.map((item) => (
                            <li key={item.tempId} style={{ alignItems: 'center' }}>
                              <span className="name"><b>{item.quantity}x</b> {item.name}</span>
                              <span className="price" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                {brl(item.price * item.quantity)}
                                {!isLocked && item.orderItemId && <button type="button" className="sv-icon danger" aria-label={`Retirar ${item.name}`} title="Retirar uma unidade já lançada" onClick={() => cancelSentItem(item)}><Trash2 size={18} /></button>}
                              </span>
                              {item.observation && <span className="obs">{item.observation}</span>}
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}
                    {cart.length === 0 && <p className="sv-muted" style={{ padding: '36px 12px', textAlign: 'center' }}>Mesa livre. Toque em Adicionar produto para abrir a comanda.</p>}
                  </div>

                  {cart.length > 0 && (
                    <footer>
                      {/* Ações da mesa: só com o pedido todo confirmado, para nada se perder na troca */}
                      {currentOrders.length > 0 && newItems.length === 0 && !isLocked && (
                        <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
                          {([['transfer', 'Transferir'], ['merge', 'Juntar'], ...(canDiscount ? [['discount', 'Desconto']] : [])] as [TableAction, string][]).map(([id, label]) => (
                            <button key={id} type="button" className="sv-btn plain" style={{ flex: 1, padding: '0 6px' }} onClick={() => setTableAction(id)}>{label}</button>
                          ))}
                        </div>
                      )}
                      {tableDiscount > 0 && (
                        <div className="sv-total sv-plus" style={{ fontWeight: 600 }}><span>Desconto{currentOrders[0]?.discountBy ? ` (${currentOrders[0].discountBy.split(' ')[0]})` : ''}</span><span>- {brl(tableDiscount)}</span></div>
                      )}
                      {tablePaid > 0 && <div className="sv-total sv-plus" style={{ fontWeight: 600 }}><span>Já pago</span><span>- {brl(tablePaid)}</span></div>}
                      <div className="sv-total" style={{ marginBottom: 14 }}><span>{tablePaid > 0 ? 'Falta pagar' : 'Total'}</span><strong>{brl(Math.max(0, tableTotal - tablePaid))}</strong></div>
                      {newItems.length > 0 ? (
                        <div style={{ display: 'flex', gap: 10 }}>
                          <button type="button" className="sv-btn plain big" onClick={discardNewItems}>Descartar</button>
                          <button type="button" className="sv-btn big" style={{ flex: 1 }} disabled={isSending} onClick={handleConfirmOrder}>{isSending ? 'Enviando...' : 'Enviar à cozinha'}</button>
                        </div>
                      ) : (
                        <>
                          <div style={{ display: 'flex', gap: 10 }}>
                            <button type="button" className="sv-btn plain big" style={{ flex: 1, padding: '0 8px', gap: 8 }} disabled={isLocked || printingBill} onClick={() => printBill(true)}><Printer size={20} aria-hidden="true" />Controle de mesa</button>
                            <button type="button" className="sv-btn big" style={{ flex: 1, padding: '0 8px' }} disabled={isLocked} onClick={handleCloseTable}>Fechar mesa</button>
                          </div>
                          {billPrint && (
                            <p className="sv-muted" style={{ margin: '10px 0 0', fontSize: 14 }}>
                              {billPrint.status === 'printed' ? `Controle impresso às ${hour(billPrint.at)}.` : `Controle pedido às ${hour(billPrint.at)}, ainda não impresso.`}
                              {billPrint.changed && <b style={{ color: '#8C1D18' }}> A mesa mudou depois. Imprima de novo.</b>}
                            </p>
                          )}
                        </>
                      )}
                    </footer>
                  )}
                </>
              ) : (
                <div style={{ margin: 'auto', padding: 32, textAlign: 'center' }}>
                  <SalviaSymbol height={88} style={{ display: 'block', margin: '0 auto' }} />
                  <h3 style={{ margin: '18px 0 6px', fontSize: 24 }}>Escolha uma mesa</h3>
                  <p className="sv-muted">A comanda dela aparece aqui.</p>
                </div>
              )}
            </aside>

            {isModalOpen && selectedTable && (
              <ProductPicker table={selectedTable} products={products} added={newItems.reduce((n, i) => n + i.quantity, 0)} onPick={setSelectedProductForQty} onClose={() => setIsModalOpen(false)} />
            )}
            {selectedProductForQty && (
              <QuantityModal key={selectedProductForQty.id} product={selectedProductForQty} onConfirm={handleConfirmAddItem} onCancel={() => setSelectedProductForQty(null)} />
            )}

            {/* --- MODAL DE FECHAR MESA --- */}
            {isCloseTableModalOpen && selectedTable && (
              <CloseTableModal
                tableNum={selectedTable}
                order={{
                  total: tableTotal,
                  discount: tableDiscount,
                  alreadyPaid: tablePaid,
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
        <ReportsView />
      ) : activeTopTab === 'calc' ? (
        <FinancialAnalysisView />
      ) : activeTopTab === 'settings' ? (
        <SettingsView key={settingsTab} initialTab={settingsTab} />
            ) : activeTopTab === 'cash' ? (
        <CashierView onChange={loadData} />
      ) : (
        <SalesView />
      )}

    </div>
  );
};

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
export default PDVMainScreen;
