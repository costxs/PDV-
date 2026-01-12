import { Order, OrderItem } from '../types';

/**
 * Formats a currency value to BRL
 */
const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
};

/**
 * Centers text within a specific width
 */
const centerText = (text: string, width: number = 32) => {
  const padding = Math.max(0, width - text.length);
  const leftPad = Math.floor(padding / 2);
  return ' '.repeat(leftPad) + text;
};

/**
 * Formats a line with left and right execution
 */
const formatLine = (left: string, right: string, width: number = 32) => {
  const padding = Math.max(1, width - left.length - right.length);
  return left + ' '.repeat(padding) + right;
};

/**
 * Formats an order for 58mm thermal printer (approx 32 cols)
 */
export const generateReceiptText = (order: Order, items: OrderItem[]): string => {
  const WIDTH = 32;
  const SEPARATOR = '-'.repeat(WIDTH);
  
  // Format date: DD/MM HH:mm
  const dateObj = new Date(order.created_at || new Date());
  const date = dateObj.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

  // Safe ID handling (last 4 chars)
  const orderId = String(order.id).slice(-4);

  let lines = [
    centerText('RESTAURANTE NYPH', WIDTH),
    ' ', // Empty line for spacing
    `Mesa: ${order.table_number}`,
    `Data: ${date}`,
    `Pedido: #${orderId}`,
    SEPARATOR,
    // Header for items
    // "Qtd x Nome" takes left space, "Valor" takes right
    // We won't use a strict header line like "QTD ITEM VALOR" because space is tight, 
    // but the prompt asked for "Items: 'Qtd x Nome do Produto' na esquerda, 'Valor' na direita."
    // We can infer a simple listing is preferred.
  ];

  items.forEach((item) => {
    // Format: "1x Nome do Produto        10,00"
    const qty = `${item.quantity}x`;
    // Removed unused price variable
    // "R$ 1.234,56" is 11 chars. 
    const priceStr = formatCurrency(item.price * item.quantity);
    
    // Left side: "1x Product Name"
    // Available for name = WIDTH - qty.length - 1 (space) - priceStr.length - 1 (space)
    const availableForName = WIDTH - qty.length - 1 - priceStr.length - 1;
    
    let name = item.product?.name || 'Item';
    if (name.length > availableForName) {
      name = name.substring(0, availableForName);
    }
    
    const leftPart = `${qty} ${name}`;
    lines.push(formatLine(leftPart, priceStr, WIDTH));
    
    // Notes on next line if present
    if (item.notes) {
       // Indent notes slightly
       const noteStr = `(${item.notes})`;
       // Truncate if too long to avoid wrapping uglily or just let it wrap? 
       // Printer usually wraps automatically. Let's substring to be safe.
       lines.push('  ' + noteStr.substring(0, WIDTH - 2));
    }
  });

  lines.push(SEPARATOR);
  
  // Total in bold? RawBT supports markdown-like bold with brackets [b]...[/b] or similar, 
  // but prompt asked for "ascii simples" mostly, but mentioned "Valor final em negrito".
  // RawBT tags: ESC/POS commands are complex in plain text mode.
  // Standard plain text usually doesn't support bold unless using ESC/POS codes.
  // RawBT allows basic formatting tags if enabled, but safest is just CAPS or spacing.
  // We will surround with * to indicate emphasis or just print clearly.
  // Let's just output text. If user configured RawBT generic, *Total* might work.
  // For now, simple text.
  
  lines.push(formatLine('TOTAL:', formatCurrency(order.total_amount), WIDTH));
  lines.push(' ');
  lines.push(centerText('Obrigado pela preferência!', WIDTH));
  lines.push('\n\n'); // Cut paper feed

  return lines.join('\n');
};

/**
 * Encodes text to Base64 avoiding issues with unicode
 */
const utf8_to_b64 = (str: string) => {
  return window.btoa(unescape(encodeURIComponent(str)));
};

/**
 * Orchestrates the printing process via RawBT
 */
export const printOrder = (order: Order, items: OrderItem[]) => {
  const formattedText = generateReceiptText(order, items);
  const base64Text = utf8_to_b64(formattedText);
  
  // Construct RawBT URL
  // rawbt:data:text/plain;base64,
  const url = `rawbt:data:text/plain;base64,${base64Text}`;
  
  // Use location.href to "navigate" to the app scheme
  window.location.href = url;
};
