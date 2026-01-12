import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { toast } from 'sonner';
import { Product, OrderItem } from '../types';

export const CustomerView = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<OrderItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [tableNumber, setTableNumber] = useState('');
  const [isTableSet, setIsTableSet] = useState(false);

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .order('name');
    
    if (error) {
      console.error('Error fetching products:', error);
      toast.error('Erro ao carregar cardápio');
    } else {
      setProducts(data || []);
    }
  };

  const addToCart = (product: Product) => {
    setCart(currentCart => {
      const existingItem = currentCart.find(item => item.product_id === product.id);
      
      if (existingItem) {
        return currentCart.map(item => 
          item.product_id === product.id 
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [...currentCart, {
        product_id: product.id,
        quantity: 1,
        price: product.price,
        status: 'pending',
        order_id: 0, // Placeholder, will be set on submission
        notes: '',
        product: product
      }];
    });
    toast.success(`${product.name} adicionado!`);
  };

  const removeFromCart = (productId: number) => {
    setCart(currentCart => currentCart.filter(item => item.product_id !== productId));
  };

  const total = cart.reduce((acc, item) => acc + (item.price * item.quantity), 0);

  const placeOrder = async () => {
    if (cart.length === 0) {
      toast.error('O carrinho está vazio!');
      return;
    }

    if (!tableNumber) {
      toast.error('Por favor, informe o número da mesa!');
      return;
    }

    setLoading(true);
    try {
      // 1. Create Order
      const { data: orderData, error: orderError } = await supabase
        .from('orders')
        .insert([
          {
            table_number: tableNumber,
            total_amount: total,
            status: 'pending'
          }
        ])
        .select()
        .single();

      if (orderError) throw orderError;

      // 2. Create Order Items
      const orderItems = cart.map(item => ({
        order_id: orderData.id,
        product_id: item.product_id,
        quantity: item.quantity,
        price: item.price,
        notes: item.notes,
        status: 'pending'
      }));

      const { error: itemsError } = await supabase
        .from('order_items')
        .insert(orderItems);

      if (itemsError) throw itemsError;

      toast.success('Pedido enviado para a cozinha! 🍳');
      setCart([]);
    } catch (error) {
      console.error('Error sending order:', error);
      toast.error('Erro ao enviar pedido.');
    } finally {
      setLoading(false);
    }
  };

  if (!isTableSet) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white p-8 rounded-2xl shadow-xl max-w-sm w-full text-center">
          <div className="text-6xl mb-6">🍽️</div>
          <h2 className="text-2xl font-bold text-slate-800 mb-2">Bem-vindo!</h2>
          <p className="text-slate-500 mb-6">Por favor, informe o número da sua mesa para começar.</p>
          
          <input
            type="number"
            value={tableNumber}
            onChange={(e) => setTableNumber(e.target.value)}
            className="w-full text-center text-3xl font-bold p-4 rounded-xl border-2 border-slate-200 focus:border-violet-500 focus:outline-none mb-6 text-slate-800 placeholder:text-slate-300"
            placeholder="0"
            autoFocus
          />

          <button
            onClick={() => {
              if (tableNumber) setIsTableSet(true);
              else toast.error('Informe o número da mesa');
            }}
            className="w-full bg-violet-600 hover:bg-violet-700 text-white font-bold py-4 rounded-xl transition-all shadow-lg shadow-violet-200"
          >
            Ver Cardápio
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-md mx-auto min-h-screen bg-slate-50 pb-32">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold text-slate-800">Cardápio</h1>
        <div className="bg-white px-3 py-1 rounded-full shadow-sm text-sm font-medium text-slate-500 border border-slate-100">
          Mesa {tableNumber}
        </div>
      </div>
      
      <div className="space-y-4">
        {products.map((product) => (
          <div 
            key={product.id}
            onClick={() => addToCart(product)}
            className="bg-white p-4 rounded-xl shadow-sm border border-slate-100 flex justify-between items-center cursor-pointer active:scale-95 transition-transform group hover:border-violet-200"
          >
            <div>
              <h3 className="font-semibold text-lg text-slate-800 group-hover:text-violet-700 transition-colors">{product.name}</h3>
              <p className="text-slate-400 text-sm">{product.category}</p>
            </div>
            <div className="text-right">
              <span className="font-bold text-violet-600 block">
                R$ {product.price.toFixed(2)}
              </span>
              <span className="text-xs text-slate-400">Adicionar +</span>
            </div>
          </div>
        ))}
      </div>

      {cart.length > 0 && (
        <div className="fixed bottom-6 left-0 right-0 px-6 max-w-md mx-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden mb-4 max-h-60 overflow-y-auto">
            {cart.map((item) => (
               <div key={item.product_id} className="p-3 border-b border-slate-50 flex justify-between items-center last:border-0">
                 <div className="flex items-center gap-3">
                   <div className="bg-violet-50 text-violet-700 w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm">
                     {item.quantity}x
                   </div>
                   <span className="text-slate-700 font-medium">{item.product?.name}</span>
                 </div>
                 <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    removeFromCart(item.product_id);
                  }}
                  className="text-red-400 hover:text-red-600 p-1"
                >
                  ✕
                </button>
               </div>
            ))}
          </div>

          <button
            onClick={placeOrder}
            disabled={loading}
            className="w-full bg-violet-600 hover:bg-violet-700 text-white font-bold py-4 px-6 rounded-xl shadow-lg shadow-violet-300 flex justify-between items-center disabled:opacity-70 disabled:cursor-not-allowed transition-all active:scale-95"
          >
            <span className="flex items-center gap-2">
              {loading ? 'Enviando...' : 'Fazer Pedido'}
            </span>
            <span className="bg-white/20 px-2 py-1 rounded-lg text-sm">
              R$ {total.toFixed(2)}
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
