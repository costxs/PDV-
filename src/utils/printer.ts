import { Order, OrderItem } from '../types';
import { useSettingsStore } from '../store/useSettingsStore';

// Cabeçalho e rodapé vêm de Configurações > Cabeçalho e Rodapé (vazio = não imprime a linha).
const printTexts = () => {
  const options = useSettingsStore.getState().printOptions;
  return { header: (options?.restaurantName || '').trim(), footer: (options?.footerMessage || '').trim() };
};

// Hora em que a mesa foi aberta (primeiro pedido lançado): só HH:MM.
export const formatOpenedTime = (value: unknown) => {
  if (!value) return '';
  const date = new Date(value as string);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
};

export interface KitchenTicketOptions {
  tableNum: number | string;
  items: any[];
  waiterName: string;
  openedAt?: Date | string | null;
  paperSize?: '58mm' | '80mm';
}

/**
 * Formats a currency value to BRL
 */
const formatCurrency = (value: number) => {
  return 'R$ ' + value.toFixed(2).replace('.', ',');
};

// Texto vindo do app (nome, garçom, observação) não pode virar HTML.
const escapeHtml = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

/**
 * Gera HTML de comanda de cozinha: apenas mesa, hora e items (sem preço)
 */
export const generateKitchenHTML = (data: KitchenTicketOptions) => {
  const { tableNum, items, waiterName = '', paperSize = '58mm' } = data;
  const { header } = printTexts();
  const opened = formatOpenedTime(data.openedAt);
  const is80 = paperSize === '80mm';
  const width = is80 ? '72mm' : '58mm';

  const fzTitle = is80 ? '30px' : '24px';
  const fzItem = is80 ? '26px' : '22px';
  const fzObs = is80 ? '20px' : '16px';

  const itemsHtml = items.map(i => {
    let html = `<div style="font-size: ${fzItem}; font-weight: 900; margin-top: 10px; text-transform: uppercase; line-height: 1.3;">${escapeHtml(i.quantity)}X ${escapeHtml(i.name)}</div>`;
    if (i.observation) {
      html += `<div style="font-size: ${fzObs}; margin-top: 2px; font-style: italic; font-weight: 900;">OBS: ${escapeHtml(i.observation)}</div>`;
    }
    html += `<div style="height: 15px;"></div>`;
    return html;
  }).join('');

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  @page { margin: 0; }
  body { 
    margin: 0; 
    padding: 10px 20px 10px 5px; 
    font-family: 'Courier New', Courier, monospace; 
    font-weight: bold; 
    width: ${width};
    box-sizing: border-box;
  }
</style>
</head>
<body>
  <div style="height: 40px; width: 100%;"></div>
  ${header ? `<div style="font-size: ${fzObs}; font-weight: 900; margin-bottom: 6px; text-align: center; text-transform: uppercase;">${escapeHtml(header)}</div>` : ''}
  <div style="-webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; background-color: #000 !important; color: #fff !important; font-size: ${fzTitle}; font-weight: 900; padding: 8px 0; margin-bottom: 10px; width: 100%; display: block; text-align: center;">MESA ${escapeHtml(tableNum)}</div>
  <div style="font-size: ${fzObs}; font-weight: bold; margin-bottom: 10px; text-align: center;">GARÇOM: ${escapeHtml(waiterName)}</div>
  ${opened ? `<div style="font-size: ${fzObs}; font-weight: bold; margin-bottom: 10px; text-align: center;">MESA ABERTA ÀS ${opened}</div>` : ''}
  <div style="border-bottom: 2px dashed #000; margin-bottom: 10px;"></div>
  ${itemsHtml}
  <div style="border-bottom: 2px dashed #000; margin-top: 15px;"></div>
</body>
</html>`;
};

export const generateKitchenData = (data: KitchenTicketOptions) => {
  const { header } = printTexts();
  const opened = formatOpenedTime(data.openedAt);
  const sanitizeName = (str: string) => str.normalize('NFD').replace(/[\u0300-\u036f]/g, "");
  const is80 = data.paperSize === '80mm';
  const fzTitle = is80 ? '30px' : '24px';
  const fzItem = is80 ? '26px' : '22px';
  const fzObs = is80 ? '20px' : '16px';
  
  let res: any[] = [
    { type: 'text', value: '--------------------------------', style: { textAlign: 'center', fontFamily: 'monospace' } },
    ...(header ? [{ type: 'text', value: sanitizeName(header).toUpperCase(), style: { textAlign: 'center', fontWeight: '900', fontSize: '16px', margin: '2px 0' } }] : []),
    { type: 'text', value: `MESA ${data.tableNum}`, style: { backgroundColor: '#000', color: '#fff', WebkitPrintColorAdjust: 'exact', textAlign: 'center', fontWeight: 'bold', fontSize: fzTitle, padding: '6px 0', margin: '5px 0' } },
    { type: 'text', value: `GARCOM: ${sanitizeName(data.waiterName || '')}`, style: { textAlign: 'center', fontSize: '14px', margin: '2px 0' } },
    ...(opened ? [{ type: 'text', value: `MESA ABERTA AS ${opened}`, style: { textAlign: 'center', fontSize: '14px', fontWeight: 'bold', margin: '2px 0' } }] : []),
    { type: 'text', value: '--------------------------------', style: { textAlign: 'center', fontFamily: 'monospace' } },
  ];

  data.items.forEach(i => {
    res.push({ type: 'text', value: `${i.quantity}X ${sanitizeName(i.name)}`, style: { fontSize: fzItem, fontWeight: '900', margin: '5px 0' } });
    if (i.observation) {
      res.push({ type: 'text', value: `OBS: ${sanitizeName(i.observation)}`, style: { fontSize: fzObs, fontStyle: 'italic', fontWeight: '900', margin: '2px 0' } });
    }
    res.push({ type: 'text', value: ' ', style: { margin: '5px 0' } });
  });

  res.push({ type: 'text', value: '--------------------------------', style: { textAlign: 'center', fontFamily: 'monospace' } });
  return res;
};

// O estilo "nuclear" que força o comportamento do cupom em impressoras térmicas
const cupomCSS = `
  @page {
    size: 58mm auto;
    margin: 0;
  }

  html, body {
    width: 58mm !important;
    height: auto !important;
    margin: 0 !important;
    padding: 0 !important;
    background-color: white !important;
  }

  /* O SEGREDO ESTÁ AQUI: O asterisco (*) afeta TUDO dentro do cupom */
  .cupom-container, 
  .cupom-container * {
    margin: 0 !important;
    padding: 0 !important;
    box-sizing: border-box !important;
    line-height: 1.1 !important; /* Linhas bem coladas umas nas outras */
    height: auto !important;     /* Mata qualquer height fixo */
    min-height: 0 !important;
  }

  /* Força o container a se comportar como um bloco rígido (mata o flexbox que estica) */
  .cupom-container {
    width: 48mm !important;
    margin: 0 auto !important; /* Centraliza na bobina */
    display: block !important; 
    font-family: 'Courier New', Courier, monospace !important;
    font-size: 11px !important;
    color: black !important;
    text-align: left !important;
  }

  /* Garante que divs internas não tentem usar flex e espalhar os itens */
  .cupom-container div {
    display: block !important;
  }

  /* Devolve um respiro de apenas 2px para os tracejados */
  .cupom-container hr {
    border: none !important;
    border-top: 1px dashed black !important;
    margin: 2px 0 !important; 
  }

  /* Esconde o resto do sistema */
  .nao-imprimir {
    display: none !important;
  }
`;

export const generateReceiptHtml = (data: { tableNum: number; items: any[]; total: number; date: Date; paperSize?: '58mm' | '80mm' }) => {
  const { tableNum, items, total, date } = data;
  const dateStr = date.toLocaleString('pt-BR');

  const itemsHtml = items.map(item => `
    <div style="display: flex; justify-content: space-between;">
      <span>${item.quantity}x ${item.name}</span>
      <span>${formatCurrency(item.price * item.quantity)}</span>
    </div>
  `).join('');

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
${cupomCSS}
</style>
</head>
<body>
    <div class="cupom-container">
        ${printTexts().header ? `<div style="text-align: center;">${escapeHtml(printTexts().header.toUpperCase())}</div>` : ''}
        <div>Mesa: ${tableNum}</div>
        <div>Data: ${dateStr}</div>
        <hr />
        
        ${itemsHtml}
        
        <hr />
        <div style="display: flex; justify-content: space-between; font-weight: bold; font-size: 13px;">
          <span>TOTAL:</span>
          <span>${formatCurrency(total)}</span>
        </div>
        
        <div style="text-align: center; margin-top: 5px;">Obrigado pela</div>
        <div style="text-align: center;">preferencia!</div>
    </div>
</body>
</html>`;
};

export interface PosBillDataOptions {
  tableNum: number | string;
  items: Array<{ name: string; quantity: number; price: number }>;
  orderId?: number | string;
  waiterName?: string;
  createdDate?: Date | string;
  peopleCount?: number;
  tipPercent?: number;
  tipAmount?: number;
  phone?: string;
  version?: string;
  paperSize?: '58mm' | '80mm';
}

/**
 * Formats order bill / conference receipt for electron-pos-printer
 */
export const generatePosBillDataHTML = (options: PosBillDataOptions): string => {
  const {
    tableNum,
    items,
    orderId = '1',
    waiterName = 'Operador',
    createdDate = new Date(),
    peopleCount = 1,
    tipPercent = 10,
    tipAmount,
    paperSize = '58mm'
  } = options;

  const is80 = paperSize === '80mm';
  const { header, footer } = printTexts();
  const fzSmall = is80 ? '12px' : '12px';
  const fzNormal = is80 ? '13px' : '14px';
  const fzTitle = is80 ? '18px' : '18px';
  const fzHeader = is80 ? '15px' : '16px';

  const sanitize = (str: string) => (str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const formatMoney = (val: number) => Number(val || 0).toFixed(2).replace('.', ',');

  const movDate = new Date(createdDate);
  const impDate = new Date();

  const movStr = `MOV:${movDate.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' })}`;
  const impStr = `IMP:${impDate.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' })} ${impDate.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}H`;

  const subtotal = items.reduce((acc, item) => acc + (Number(item.price) * Number(item.quantity)), 0);

  let calculatedTip = 0;
  if (typeof tipAmount === 'number') {
    calculatedTip = tipAmount;
  } else if (typeof tipPercent === 'number') {
    calculatedTip = subtotal * (tipPercent / 100);
  }

  const total = subtotal + calculatedTip;
  const totalPerPerson = total / Math.max(1, peopleCount);

  // WE ARE SWITCHING TO NATIVE HTML PRINTING FOR THE BILL!
  // This completely bypasses electron-pos-printer and uses the native Chromium spooler which is robust.

  const itemsHtml = items.map(item => {
    const itemTotal = Number(item.price) * Number(item.quantity);
    return `
      <div style="display: flex; justify-content: space-between; font-weight: bold; font-size: ${fzNormal};">
        <span>${item.quantity}x ${sanitize(item.name || 'Item').toUpperCase()}</span>
        <span>${formatMoney(itemTotal)}</span>
      </div>
    `;
  }).join('');

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  @page { margin: 0; }
  body { 
    margin: 0; 
    padding: 10px 20px 10px 5px; /* Mais padding na direita, menos na esquerda para mover o conteúdo */
    font-family: 'Courier New', Courier, monospace; 
    font-weight: bold; /* Deixa tudo em negrito */
    width: ${is80 ? '72mm' : '58mm'}; /* Reduz de 76 para 72mm na bobina de 80 para garantir margem de segurança na direita */
    box-sizing: border-box;
  }
</style>
</head>
<body>
  <!-- Espaçador inicial essencial para impressoras térmicas (evita que a guilhotina ou a margem cega corte o cabeçalho) -->
  <div style="height: 40px; width: 100%;"></div>
  
  <div style="text-align: center; font-weight: bold; font-size: ${fzTitle}; margin: 5px 0;">MESA: ${tableNum}</div>
  <div style="text-align: center; font-size: ${fzSmall}; margin-bottom: 2px;">USUARIO: ${sanitize(waiterName)}</div>
  <div style="text-align: center; font-size: ${fzSmall}; margin-bottom: 2px;">${movStr} ${impStr}</div>
  ${header ? `<div style="text-align: center; font-weight: bold; font-size: ${fzNormal}; margin-bottom: 8px;">${escapeHtml(sanitize(header).toUpperCase())}</div>` : ''}
  
  <div style="text-align: center; font-weight: bold; font-size: ${fzNormal};">* * * C O N F E R E N C I A * * *</div>
  <div style="text-align: center; font-size: ${fzSmall}; margin-bottom: 6px;">* * NAO E DOCUMENTO FISCAL * *</div>
  
  <hr style="border-top: 1px dashed #000; margin: 8px 0;" />
  <div style="display: flex; justify-content: space-between; font-weight: bold; font-size: ${fzNormal};">
    <span>QTD DESC</span>
    <span>VALOR</span>
  </div>
  ${itemsHtml}
  
  <hr style="border-top: 1px dashed #000; margin: 8px 0;" />
  <div style="display: flex; justify-content: space-between; font-weight: bold; font-size: ${fzNormal};">
    <span>SUBTOTAL:</span>
    <span>${formatMoney(subtotal)}</span>
  </div>
  ${calculatedTip > 0 ? `
  <div style="display: flex; justify-content: space-between; font-weight: bold; font-size: ${fzNormal};">
    <span>10% GARCOM:</span>
    <span>${formatMoney(calculatedTip)}</span>
  </div>
  ` : ''}
  ${peopleCount > 1 ? `
  <div style="display: flex; justify-content: space-between; font-weight: bold; font-size: ${fzNormal};">
    <span>PESSOAS:</span>
    <span>${peopleCount}</span>
  </div>
  <div style="display: flex; justify-content: space-between; font-weight: bold; font-size: ${fzNormal};">
    <span>TOTAL / PESSOA:</span>
    <span>${formatMoney(totalPerPerson)}</span>
  </div>
  ` : ''}
  
  <hr style="border-top: 1px dashed #000; margin: 8px 0;" />
  <div style="display: flex; justify-content: space-between; font-weight: bold; font-size: ${fzTitle};">
    <span>TOTAL:</span>
    <span>${formatMoney(total)}</span>
  </div>
  ${footer ? `<hr style="border-top: 1px dashed #000; margin: 8px 0;" />
  <div style="text-align: center; font-size: ${fzNormal}; margin-bottom: 10px;">${escapeHtml(sanitize(footer).toUpperCase())}</div>` : ''}
</body>
</html>`;
};

/**
 * Formats order bill / conference receipt for electron-pos-printer (Array format for 58mm)
 */
export const generatePosBillData = (options: PosBillDataOptions): any[] => {
  const {
    tableNum,
    items,
    orderId = '1',
    waiterName = 'Operador',
    createdDate = new Date(),
    peopleCount = 1,
    tipPercent = 10,
    tipAmount,
    paperSize = '58mm'
  } = options;

  const is80 = paperSize === '80mm';
  const { header, footer } = printTexts();
  const fzSmall = is80 ? '24px' : '12px';
  const fzNormal = is80 ? '26px' : '14px';
  const fzTitle = is80 ? '34px' : '18px';
  
  const WIDTH = is80 ? 48 : 32;
  const SEPARATOR = '-'.repeat(WIDTH);

  const formatLineStr = (left: string, right: string) => {
      const padding = Math.max(1, WIDTH - left.length - right.length);
      return left + ' '.repeat(padding) + right;
  };

  const sanitize = (str: string) => (str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const formatMoney = (val: number) => Number(val || 0).toFixed(2).replace('.', ',');

  const movDate = new Date(createdDate);
  const impDate = new Date();

  const movStr = `MOV:${movDate.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' })}`;
  const impStr = `IMP:${impDate.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' })} ${impDate.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}H`;

  const subtotal = items.reduce((acc, item) => acc + (Number(item.price) * Number(item.quantity)), 0);

  let calculatedTip = 0;
  if (typeof tipAmount === 'number') {
    calculatedTip = tipAmount;
  } else if (typeof tipPercent === 'number') {
    calculatedTip = subtotal * (tipPercent / 100);
  }

  const total = subtotal + calculatedTip;
  const totalPerPerson = total / Math.max(1, peopleCount);

  const dataToPrint: any[] = [];
  
  const addLine = () => {
    dataToPrint.push({ type: 'text', value: SEPARATOR, style: { textAlign: 'center', fontFamily: 'monospace', fontWeight: 'bold' } });
  };

  // ESPAÇO INICIAL
  addLine();

  // TARJA MESA
  dataToPrint.push({ type: 'text', value: `MESA: ${tableNum}`, style: { backgroundColor: '#000', color: '#fff', WebkitPrintColorAdjust: 'exact', textAlign: 'center', fontWeight: 'bold', fontSize: fzTitle, padding: '6px 0', margin: '5px 0' } });

  // INFORMAÇÕES
  dataToPrint.push({ type: 'text', value: `USUARIO: ${sanitize(waiterName)}`, style: { textAlign: 'center', fontSize: fzSmall, margin: '2px 0' } });
  dataToPrint.push({ type: 'text', value: `${movStr} ${impStr}`, style: { textAlign: 'center', fontSize: fzSmall, margin: '2px 0' } });
  if (header) dataToPrint.push({ type: 'text', value: sanitize(header).toUpperCase(), style: { textAlign: 'center', fontWeight: 'bold', fontSize: fzNormal, margin: '2px 0' } });

  // AVISOS CENTRAIS
  dataToPrint.push({ type: 'text', value: '* * * C O N F E R E N C I A * * *', style: { textAlign: 'center', fontWeight: 'bold', fontSize: fzNormal, margin: '2px 0' } });
  dataToPrint.push({ type: 'text', value: '* * NAO E DOCUMENTO FISCAL * *', style: { textAlign: 'center', fontSize: fzSmall, marginBottom: '6px' } });
  
  addLine();

  // CABEÇALHO ITENS
  dataToPrint.push({ type: 'text', value: formatLineStr('QTD DESC', 'VALOR'), style: { fontFamily: "'Courier New', Courier, monospace", fontSize: fzNormal, fontWeight: 'bold', textAlign: 'left', whiteSpace: 'pre' } });
  
  // ITEMS
  items.forEach(item => {
      const qtyStr = Number(item.quantity).toString();
      const name = sanitize(item.name || 'Item').toUpperCase();
      const itemTotal = Number(item.price) * Number(item.quantity);
      
      let leftPart = `${qtyStr}x ${name}`;
      const rightPart = formatMoney(itemTotal);
      
      if (leftPart.length + rightPart.length >= WIDTH) {
          const maxNameLen = WIDTH - qtyStr.length - rightPart.length - 4;
          leftPart = `${qtyStr}x ${name.substring(0, maxNameLen)}..`;
      }
      
      dataToPrint.push({ type: 'text', value: formatLineStr(leftPart, rightPart), style: { fontFamily: "'Courier New', Courier, monospace", fontSize: fzNormal, fontWeight: 'bold', textAlign: 'left', whiteSpace: 'pre' } });
  });

  addLine();

  // SUBTOTAL
  dataToPrint.push({ type: 'text', value: formatLineStr('SUBTOTAL:', formatMoney(subtotal)), style: { fontFamily: "'Courier New', Courier, monospace", fontSize: fzNormal, fontWeight: 'bold', textAlign: 'left', whiteSpace: 'pre' } });
  
  // TAXA DE SERVIÇO 10%
  if (calculatedTip > 0) {
      dataToPrint.push({ type: 'text', value: formatLineStr('10% GARCOM:', formatMoney(calculatedTip)), style: { fontFamily: "'Courier New', Courier, monospace", fontSize: fzNormal, fontWeight: 'bold', textAlign: 'left', whiteSpace: 'pre' } });
  }

  // PESSOAS
  if (peopleCount > 1) {
      dataToPrint.push({ type: 'text', value: formatLineStr('PESSOAS:', peopleCount.toString()), style: { fontFamily: "'Courier New', Courier, monospace", fontSize: fzNormal, fontWeight: 'bold', textAlign: 'left', whiteSpace: 'pre' } });
      dataToPrint.push({ type: 'text', value: formatLineStr('TOTAL / PESSOA:', formatMoney(totalPerPerson)), style: { fontFamily: "'Courier New', Courier, monospace", fontSize: fzNormal, fontWeight: 'bold', textAlign: 'left', whiteSpace: 'pre' } });
  }

  addLine();
  
  // TOTAL
  dataToPrint.push({ type: 'text', value: formatLineStr('TOTAL:', formatMoney(total)), style: { fontFamily: "'Courier New', Courier, monospace", fontSize: fzTitle, fontWeight: 'bold', textAlign: 'left', whiteSpace: 'pre' } });

  if (footer) {
    addLine();
    dataToPrint.push({ type: 'text', value: sanitize(footer).toUpperCase(), style: { textAlign: 'center', fontSize: fzNormal, margin: '4px 0 10px 0' } });
  }

  return dataToPrint;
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
 * Formats an order for thermal printer
 * 58mm = approx 32 cols
 * 80mm = approx 48 cols
 */
export const generateReceiptText = (
  order: Order,
  items: OrderItem[],
  paperSize: '58mm' | '80mm' = '58mm'
): string => {
  const WIDTH = paperSize === '80mm' ? 48 : 32;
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
    centerText(`=== ${(printTexts().header || 'SAVORA').toUpperCase()} ===`, WIDTH),
    ' ',
    `Mesa: ${order.table_number} `,
    `Data: ${date} `,
    `Pedido: #${orderId} `,
    SEPARATOR,
  ];

  items.forEach((item) => {
    // Format: "1x Nome do Produto        10,00"
    const qty = `${item.quantity} x`;
    const priceStr = formatCurrency(item.price * item.quantity);

    // Left side: "1x Product Name"
    const availableForName = WIDTH - qty.length - 1 - priceStr.length - 1;

    let name = item.product?.name || 'Item';
    if (name.length > availableForName) {
      name = name.substring(0, availableForName);
    }

    const leftPart = `${qty} ${name} `;
    lines.push(formatLine(leftPart, priceStr, WIDTH));

    if (item.notes) {
      const noteStr = `(${item.notes})`;
      lines.push('  ' + noteStr.substring(0, WIDTH - 2));
    }
  });

  lines.push(SEPARATOR);

  // Deixa o total mais destacado preenchendo com espaços ou usando formato limpo
  lines.push(formatLine('TOTAL A PAGAR:', formatCurrency(order.total_amount), WIDTH));
  lines.push(' ');

  // Em impressoras RAW puras (Genérico somente texto), não temos ESC/POS negrito simples,
  // mas adicionar marcações de traços ajuda no peso visual
  lines.push(centerText('------------------------', WIDTH));
  lines.push(centerText('Obrigado pela!', WIDTH));
  lines.push(centerText('preferencia!', WIDTH));
  lines.push(centerText('------------------------', WIDTH));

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

/**
 * Formats a Cashier Closing Report for thermal printer using single HTML block
 */
export const generateCashierReportHTML = (cashier: any, system: any, paperSize: '58mm' | '80mm' = '58mm'): string => {
  const sanitize = (str: string) => (str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const dateStr = (d: string) => d ? new Date(d).toLocaleString('pt-BR', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '-';
  const safeMoney = (val: number) => 'R$ ' + Number(val || 0).toFixed(2).replace('.', ',');

  const is80 = paperSize === '80mm';
  const width = is80 ? '72mm' : '58mm';
  
  const fzSmall = '12px';
  const fzNormal = '14px';
  const fzTitle = '18px';

  const flexRowHtml = (label: string, value: string, bold = false) => {
    const fz = bold ? fzTitle : fzNormal;
    return `<div style="display: flex; justify-content: space-between; font-size: ${fz}; width: 100%; margin: 0 auto; box-sizing: border-box; line-height: 1.3;">
        <div style="flex: 1; text-align: left; padding-right: 5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${label}</div>
        <div>${value}</div>
    </div>`;
  };

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  @page { margin: 0; }
  body { 
    margin: 0; 
    padding: 10px 20px 10px 5px; 
    font-family: 'Courier New', Courier, monospace; 
    font-weight: bold; 
    width: ${width};
    box-sizing: border-box;
    color: #000;
  }
</style>
</head>
<body>
  <div style="height: 40px; width: 100%;"></div>
  <div style="width: 100%; margin: 6px auto; border-top: 2px dashed #000;"></div>
  <div style="text-align: center; font-size: ${fzTitle};">${sanitize('RELATORIO DE FECHAMENTO')}</div>
  <div style="width: 100%; margin: 6px auto; border-top: 2px dashed #000;"></div>
  
  <div style="text-align: center; font-size: ${fzSmall};">Operador: ${sanitize(cashier.operator).substring(0, 20)}</div>
  <div style="text-align: center; font-size: ${fzSmall};">Abertura: ${dateStr(cashier.openedAt)}</div>
  ${cashier.closedAt ? `<div style="text-align: center; font-size: ${fzSmall};">Fechamento: ${dateStr(cashier.closedAt)}</div>` : ''}

  <div style="width: 100%; margin: 6px auto; border-top: 2px dashed #000;"></div>
  <div style="text-align: center; font-size: ${fzNormal};">${sanitize('DADOS DO SISTEMA')}</div>
  <div style="width: 100%; margin: 6px auto; border-top: 2px dashed #000;"></div>

  ${flexRowHtml('Fundo Inicial:', safeMoney(cashier.initialVal))}
  ${flexRowHtml('Total Vendas:', safeMoney(system.totalSales))}
  ${flexRowHtml('Total Gorjetas:', safeMoney(system.totalTips))}
  <div style="width: 100%; margin: 6px auto; border-top: 2px dashed #000;"></div>
  ${flexRowHtml('Dinheiro:', safeMoney(system.expectedCash))}
  ${flexRowHtml('Pix:', safeMoney(system.expectedPix))}
  ${flexRowHtml('Cartao:', safeMoney(system.expectedCard))}

  <div style="width: 100%; margin: 6px auto; border-top: 2px dashed #000;"></div>
  <div style="text-align: center; font-size: ${fzNormal};">${sanitize('DADOS INFORMADOS')}</div>
  <div style="width: 100%; margin: 6px auto; border-top: 2px dashed #000;"></div>
  ${flexRowHtml('Dinheiro:', safeMoney(cashier.finalCash || 0))}
  ${flexRowHtml('Pix:', safeMoney(cashier.finalPix || 0))}
  ${flexRowHtml('Cartao:', safeMoney(cashier.finalCard || 0))}

  <div style="width: 100%; margin: 6px auto; border-top: 2px dashed #000;"></div>
  <div style="text-align: center; font-size: ${fzNormal};">${sanitize('DIFERENCA (QUEBRA)')}</div>
  <div style="width: 100%; margin: 6px auto; border-top: 2px dashed #000;"></div>
  ${flexRowHtml('Dinheiro:', safeMoney((cashier.finalCash || 0) - system.expectedCash))}
  ${flexRowHtml('Pix:', safeMoney((cashier.finalPix || 0) - system.expectedPix))}
  ${flexRowHtml('Cartao:', safeMoney((cashier.finalCard || 0) - system.expectedCard))}

  <div style="width: 100%; margin: 6px auto; border-top: 2px dashed #000;"></div>
  ${flexRowHtml('Total Esperado:', safeMoney(system.expectedCash + system.expectedPix + system.expectedCard), true)}
  ${flexRowHtml('Total Contado:', safeMoney((cashier.finalCash || 0) + (cashier.finalPix || 0) + (cashier.finalCard || 0)), true)}
</body>
</html>`;
};

export const generateCashierReportData = (cashier: any, system: any, paperSize: '58mm' | '80mm' = '58mm'): any[] => {
  const sanitize = (str: string) => (str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const dateStr = (d: string) => d ? new Date(d).toLocaleString('pt-BR', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '-';
  const safeMoney = (val: number) => 'R$ ' + Number(val || 0).toFixed(2).replace('.', ',');

  const fzSmall = '10px';
  const fzNormal = '11px';
  const fzTitle = '13px';

  const flexRowHtml = (label: string, value: string, bold = false) => {
    const fw = bold ? '900' : '900';
    const fz = bold ? fzTitle : fzNormal;
    return `<div style="display: flex; justify-content: space-between; font-size: ${fz}; font-family: 'Courier New', Courier, monospace; width: 100%; margin: 0 auto; font-weight: ${fw}; box-sizing: border-box; line-height: 1.3;">
        <div style="flex: 1; text-align: left; padding-right: 5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${label}</div>
        <div>${value}</div>
    </div>`;
  };

  const fullHtml = `
<div style="width: 90%; font-family: 'Courier New', Courier, monospace; color: #000; box-sizing: border-box; display: block; font-weight: 900; margin: 0 auto;">
  <div style="width: 100%; margin: 6px auto; border-top: 2px dashed #000;"></div>
  <div style="text-align: center; font-weight: 900; font-size: ${fzTitle};">${sanitize('RELATORIO DE FECHAMENTO')}</div>
  <div style="width: 100%; margin: 6px auto; border-top: 2px dashed #000;"></div>
  
  <div style="text-align: center; font-size: ${fzSmall};">Operador: ${sanitize(cashier.operator).substring(0, 20)}</div>
  <div style="text-align: center; font-size: ${fzSmall};">Abertura: ${dateStr(cashier.openedAt)}</div>
  ${cashier.closedAt ? `<div style="text-align: center; font-size: ${fzSmall};">Fechamento: ${dateStr(cashier.closedAt)}</div>` : ''}

  <div style="width: 100%; margin: 6px auto; border-top: 2px dashed #000;"></div>
  <div style="text-align: center; font-weight: 900; font-size: ${fzNormal};">${sanitize('DADOS DO SISTEMA')}</div>
  <div style="width: 100%; margin: 6px auto; border-top: 2px dashed #000;"></div>

  ${flexRowHtml('Fundo Inicial:', safeMoney(cashier.initialVal))}
  ${flexRowHtml('Total Vendas:', safeMoney(system.totalSales))}
  ${flexRowHtml('Total Gorjetas:', safeMoney(system.totalTips))}
  <div style="width: 100%; margin: 6px auto; border-top: 2px dashed #000;"></div>
  ${flexRowHtml('Dinheiro:', safeMoney(system.expectedCash))}
  ${flexRowHtml('Pix:', safeMoney(system.expectedPix))}
  ${flexRowHtml('Cartao:', safeMoney(system.expectedCard))}

  <div style="width: 100%; margin: 6px auto; border-top: 2px dashed #000;"></div>
  <div style="text-align: center; font-weight: 900; font-size: ${fzNormal};">${sanitize('DADOS INFORMADOS')}</div>
  <div style="width: 100%; margin: 6px auto; border-top: 2px dashed #000;"></div>
  ${flexRowHtml('Dinheiro:', safeMoney(cashier.finalCash || 0))}
  ${flexRowHtml('Pix:', safeMoney(cashier.finalPix || 0))}
  ${flexRowHtml('Cartao:', safeMoney(cashier.finalCard || 0))}

  <div style="width: 100%; margin: 6px auto; border-top: 2px dashed #000;"></div>
  <div style="text-align: center; font-weight: 900; font-size: ${fzNormal};">${sanitize('DIFERENCA (QUEBRA)')}</div>
  <div style="width: 100%; margin: 6px auto; border-top: 2px dashed #000;"></div>
  ${flexRowHtml('Dinheiro:', safeMoney((cashier.finalCash || 0) - system.expectedCash))}
  ${flexRowHtml('Pix:', safeMoney((cashier.finalPix || 0) - system.expectedPix))}
  ${flexRowHtml('Cartao:', safeMoney((cashier.finalCard || 0) - system.expectedCard))}

  <div style="width: 100%; margin: 6px auto; border-top: 2px dashed #000;"></div>
  ${flexRowHtml('Total Esperado:', safeMoney(system.expectedCash + system.expectedPix + system.expectedCard), true)}
  ${flexRowHtml('Total Contado:', safeMoney((cashier.finalCash || 0) + (cashier.finalPix || 0) + (cashier.finalCard || 0)), true)}
</div>
`.trim();

  return [{ type: 'text', value: fullHtml, style: { width: '100%' } }];
};

/**
 * Formats a Cashier Closing Report for thermal printer
 */
export const generateCashierReportText = (
  cashier: any,
  system: any,
  paperSize: '58mm' | '80mm' = '58mm'
): string => {
  const WIDTH = paperSize === '80mm' ? 48 : 32;
  const SEPARATOR = '-'.repeat(WIDTH);
  
  const sanitize = (str: string) => str.normalize('NFD').replace(/[\u0300-\u036f]/g, "");
  
  const dateStr = (d: string) => {
    if (!d) return '-';
    return new Date(d).toLocaleString('pt-BR', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
  };
  
  const money = (val: number) => 'R$ ' + Number(val).toFixed(2).replace('.', ',');

  let lines = [
    SEPARATOR,
    centerText(sanitize('RELATORIO DE FECHAMENTO'), WIDTH),
    SEPARATOR,
    `Operador: ${sanitize(cashier.operator).substring(0, WIDTH - 10)}`,
    `Abertura: ${dateStr(cashier.openedAt)}`,
    `Fecham.:  ${dateStr(cashier.closedAt)}`,
    SEPARATOR,
    centerText(sanitize('DADOS DO SISTEMA (ESPERADO)'), WIDTH),
    SEPARATOR,
    formatLine('Fundo Inicial:', money(cashier.initialVal), WIDTH),
    formatLine('Total Vendas:', money(system.totalSales), WIDTH),
    formatLine('Total Gorjetas:', money(system.totalTips), WIDTH),
    '- - - - - - - - - - - - - - - - '.substring(0, WIDTH),
    formatLine('Dinheiro:', money(system.expectedCash), WIDTH),
    formatLine('Pix:', money(system.expectedPix), WIDTH),
    formatLine('Cartao:', money(system.expectedCard), WIDTH),
    SEPARATOR,
    centerText(sanitize('DADOS INFORMADOS (REALIZADO)'), WIDTH),
    SEPARATOR,
    formatLine('Dinheiro:', money(cashier.finalCash || 0), WIDTH),
    formatLine('Pix:', money(cashier.finalPix || 0), WIDTH),
    formatLine('Cartao:', money(cashier.finalCard || 0), WIDTH),
    SEPARATOR,
    centerText(sanitize('DIFERENCA (QUEBRA)'), WIDTH),
    SEPARATOR,
    formatLine('Dinheiro:', money((cashier.finalCash || 0) - system.expectedCash), WIDTH),
    formatLine('Pix:', money((cashier.finalPix || 0) - system.expectedPix), WIDTH),
    formatLine('Cartao:', money((cashier.finalCard || 0) - system.expectedCard), WIDTH),
    SEPARATOR,
    formatLine('Total Esperado:', money(system.expectedCash + system.expectedPix + system.expectedCard), WIDTH),
    formatLine('Total Contado:', money((cashier.finalCash || 0) + (cashier.finalPix || 0) + (cashier.finalCard || 0)), WIDTH),
    SEPARATOR
  ];

  return lines.join('\n');
};
