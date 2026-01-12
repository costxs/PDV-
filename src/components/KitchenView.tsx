import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { toast } from 'sonner';
import { Order, OrderItem } from '../types';
import { printOrder } from '../utils/printer';

// Extended type for View with joined data
interface OrderWithItems extends Order {
  order_items: (OrderItem & {
    product: {
      name: string;
      price: number;
    }
  })[];
}

export const KitchenView = () => {
  const [orders, setOrders] = useState<OrderWithItems[]>([]);

  useEffect(() => {
    fetchOrders();

    // Configurar Realtime
    const subscription = supabase
      .channel('kitchen-orders')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'orders' },
        async (payload) => {
          // Fetch full data for the new order
          const { data, error } = await supabase
            .from('orders')
            .select('*, order_items(*, product:products(*))')
            .eq('id', payload.new.id)
            .single();

          if (!error && data) {
            setOrders((current) => [data as OrderWithItems, ...current]);
            playNotificationSound();
            toast.message(`🔔 Novo Pedido #${data.id}!`, {
              description: `Mesa ${data.table_number}`
            });
          }
        }
      )
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const fetchOrders = async () => {
    const { data, error } = await supabase
      .from('orders')
      .select('*, order_items(*, product:products(*))')
      .neq('status', 'completed') // Hide completed orders
      .order('created_at', { ascending: false });
    
    if (error) {
      console.error('Error fetching orders:', error);
    } else {
      setOrders(data as OrderWithItems[]);
    }
  };

  const playNotificationSound = () => {
    const audio = new Audio('https://cdn.freesound.org/previews/533/533869_5828667-lq.mp3');
    audio.play().catch(e => console.log('Audio play failed:', e));
  };

  const updateStatus = async (orderId: number, currentStatus: string) => {
    let newStatus = '';
    
    if (currentStatus === 'pending') newStatus = 'accepted';
    else if (currentStatus === 'accepted') newStatus = 'completed';
    else return;

    try {
      const { error } = await supabase
        .from('orders')
        .update({ status: newStatus })
        .eq('id', orderId);

      if (error) throw error;

      if (newStatus === 'completed') {
        // Remove from view
        setOrders(current => current.filter(o => o.id !== orderId));
        toast.success(`Pedido #${orderId} finalizado!`);
      } else {
        // Update local state
        setOrders(current => current.map(o => 
          o.id === orderId 
            ? { ...o, status: newStatus as any } 
            : o
        ));
        toast.success(`Pedido #${orderId} atualizado para: ${getStatusLabel(newStatus)}`);
      }
    } catch (error) {
      console.error('Error updating status:', error);
      toast.error('Erro ao atualizar status');
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'pending': return 'Pendente';
      case 'accepted': return 'Em Preparo';
      case 'completed': return 'Pronto / Entregue';
      default: return status;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'bg-yellow-500';
      case 'accepted': return 'bg-blue-500';
      case 'completed': return 'bg-green-500';
      default: return 'bg-slate-500';
    }
  };

  return (
    <div className="p-6 min-h-screen bg-slate-50">
      <header className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-slate-800 flex items-center gap-3">
          <span>👨‍🍳</span> Cozinha
        </h1>
        <div className="flex gap-4 text-sm font-medium">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-yellow-500"></span> Pendente
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-blue-500"></span> Em Preparo
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {orders.map((order) => (
          <div key={order.id} className="bg-white rounded-xl shadow-lg border border-slate-100 overflow-hidden flex flex-col">
            <div className={`${getStatusColor(order.status)} px-4 py-3 flex justify-between items-center text-white`}>
              <div className="font-bold text-lg">Mesa {order.table_number}</div>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => printOrder(order, order.order_items || [])}
                  className="bg-white/20 hover:bg-white/30 p-1.5 rounded-lg transition-colors text-white"
                  title="Imprimir Comanda"
                >
                  🖨️
                </button>
                <span className="text-white/80 text-sm">#{order.id}</span>
              </div>
            </div>
            
            <div className="p-4 flex-1">
              <div className="text-xs text-slate-400 mb-3 flex justify-between">
                <span>{new Date(order.created_at || '').toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
                <span>{order.order_items?.length} itens</span>
              </div>

              <ul className="space-y-3 mb-4">
                {order.order_items?.map((item, idx) => (
                  <li key={idx} className="flex justify-between items-start text-slate-700 text-sm border-b border-slate-50 pb-2 last:border-0 last:pb-0">
                    <div className="flex gap-2">
                      <span className="font-bold text-slate-900">{item.quantity}x</span>
                      <span className="">{item.product?.name}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-100">
              <button
                onClick={() => updateStatus(order.id, order.status)}
                className="w-full py-3 px-4 rounded-lg font-bold text-white shadow-md transition-all active:scale-95 flex justify-center items-center gap-2"
                style={{
                  backgroundColor: order.status === 'pending' ? '#eab308' : '#3b82f6'
                }}
              >
                {order.status === 'pending' ? 'Iniciar Preparo' : 'Finalizar Pedido'}
              </button>
            </div>
          </div>
        ))}

        {orders.length === 0 && (
          <div className="col-span-full flex flex-col items-center justify-center py-20 text-slate-400">
            <div className="text-6xl mb-4">✅</div>
            <p className="text-xl">Tudo limpo por aqui!</p>
            <p className="text-sm">Aguardando novos pedidos...</p>
          </div>
        )}
      </div>
    </div>
  );
};
