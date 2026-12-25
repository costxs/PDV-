export type PrinterDestination = 'kitchen' | 'bar';
export type ItemStatus = 'pending' | 'preparing' | 'ready' | 'delivered';
export type OrderStatus = 'pending' | 'accepted' | 'completed';

export interface Product {
  id: number; // Changed to number to match typically auto-incrementing id or maintain compatibility if string using uuid
  name: string;
  price: number;
  category: string;
  // printerDestination might not be in db yet based on prompt, but keeping for compatibility if needed, making optional
  printerDestination?: PrinterDestination; 
}

export interface OrderItem {
  id?: number; // Optional for new items before insert
  order_id: number;
  product_id: number;
  quantity: number;
  notes?: string;
  price: number; // Snapshot of price at time of order
  status: ItemStatus;
  product?: Product;
}

export interface Order {
  id: number;
  table_number: string;
  status: OrderStatus;
  total_amount: number;
  created_at?: string;
  order_items?: OrderItem[];
}

export interface CartItem extends Product {
  quantity: number;
  status: 'draft' | 'confirmed';
  notes?: string;
}
