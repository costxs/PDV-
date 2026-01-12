import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '../lib/supabase';
import { Order } from '../types';

export const useRealtimeOrders = () => {
  const [orders, setOrders] = useState<Order[]>([]);

  useEffect(() => {
    // 1. Fetch initial orders
    const fetchOrders = async () => {
      const { data, error } = await supabase
        .from('orders')
        .select('*, items:order_items(*, product:products(*))')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching orders:', error);
      } else {
        setOrders(data || []);
      }
    };

    fetchOrders();

    // 2. Subscribe to realtime changes
    const channel = supabase
      .channel('orders-channel')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'orders',
        },
        async (payload) => {
          console.log('New order received!', payload);
          
          // Play Sound
          const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
          audio.play().catch(e => console.log('Audio play failed:', e));

          // Show Toast
          toast.success('Novo pedido recebido!', {
            description: `Mesa ${payload.new.table_number} - R$ ${payload.new.total}`,
            duration: 5000,
          });

          // Fetch the full order with items to ensure we have complete data
          const { data: newOrder, error } = await supabase
            .from('orders')
            .select('*, items:order_items(*, product:products(*))')
            .eq('id', payload.new.id)
            .single();

          if (!error && newOrder) {
            setOrders((prevOrders) => [newOrder, ...prevOrders]);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  return { orders };
};
