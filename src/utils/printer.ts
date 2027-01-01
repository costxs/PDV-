import { Order, OrderItem } from '../types';
import { useSettingsStore, type PrintOptions } from '../store/useSettingsStore';
import { printLogo, printSymbol } from './brandPaths';
import { formatCnpj } from './cnpj';
import { PRINT_FONT } from './printFont';

// Espaço em branco no topo, em mm (Ajustes > Dados da impressão). Entre a cabeça e a guilhotina a impressora
// já deixa cerca de 1 cm em branco, então o padrão é zero; serve só para quem tiver o cabeçalho cortado.
const topSpace = (options: PrintOptions | undefined = useSettingsStore.getState().printOptions) => Math.min(20, Math.max(0, Number(options?.topSpace) || 0));
// Linha vazia com essa altura, para a bobina de 58mm.
const topLine = () => topSpace() ? [{ type: 'text', value: ' ', style: { height: `${topSpace()}mm` } }] : [];

// Cabeçalho e rodapé vêm de Configurações > Cabeçalho e Rodapé (vazio = não imprime a linha).
const printTexts = (options: PrintOptions | undefined = useSettingsStore.getState().printOptions) => ({
  header: (options?.restaurantName || '').trim(),
  footer: (options?.footerMessage || '').trim(),
  cnpj: options?.cnpj ? formatCnpj(options.cnpj) : '',
  top: topSpace(options),
});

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
 * Comanda da cozinha (bobina de 80mm e prévia em Ajustes): mesa, hora e itens, sem preço.
 * Letras grandes e só preto no branco, para ler de longe; a observação vai numa caixa.
 */
export const generateKitchenHTML = (data: KitchenTicketOptions, texts?: PrintOptions) => {
  const { tableNum, items, waiterName = '', paperSize = '58mm' } = data;
  const { header, top } = printTexts(texts);
  const opened = formatOpenedTime(data.openedAt);
  const is80 = paperSize === '80mm';

  const itemsHtml = items.map((item) => `<div class="item"><b>${escapeHtml(item.quantity)}x</b><span>${escapeHtml(item.name)}${item.observation ? `<em>${escapeHtml(item.observation)}</em>` : ''}</span></div>`).join('');

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<style>
  @font-face { font-family: 'Overlock'; font-weight: 900; src: url(${PRINT_FONT}) format('woff2'); }
  @page { margin: 0; }
  body { margin: 0; padding: ${1 + top}mm 20px 4px 5px; width: ${is80 ? '72mm' : '58mm'}; box-sizing: border-box; color: #000; font: 600 15px/1.25 'Segoe UI', Arial, sans-serif; }
  .center { text-align: center; }
  .head { display: flex; align-items: center; justify-content: center; gap: 8px; font-weight: 800; }
  .head svg { flex: none; }
  .info { display: flex; flex-wrap: wrap; justify-content: space-between; column-gap: 12px; }
  .table { margin: 4px 0; padding: 2px 0 5px; border-top: 4px solid #000; border-bottom: 4px solid #000; text-align: center; font: 900 ${is80 ? 50 : 40}px/1 'Overlock', 'Segoe UI', Arial, sans-serif; }
  .item { display: flex; gap: 10px; padding: 6px 0; border-bottom: 1px dashed #000; font-size: ${is80 ? 25 : 21}px; line-height: 1.2; font-weight: 800; }
  .item b { flex: none; }
  .item span { min-width: 0; overflow-wrap: anywhere; }
  .item em { display: block; margin-top: 3px; padding: 3px 8px 4px; border: 2px solid #000; border-radius: 10px 2px 10px 2px; font-style: normal; font-size: ${is80 ? 21 : 18}px; }
</style>
</head>
<body>
  <div class="head">${printSymbol(30)}${header ? `<span>${escapeHtml(header)}</span>` : ''}</div>
  <div class="table">Mesa ${escapeHtml(tableNum)}</div>
  <div class="info">${waiterName ? `<span>Garçom: ${escapeHtml(waiterName)}</span>` : ''}${opened ? `<span>Aberta ${opened}</span>` : ''}</div>
  <div style="margin-top: 4px; border-top: 2px solid #000;">${itemsHtml}</div>
  <div class="center" style="margin-top: 4px; font-size: 14px;">Enviada em ${printedAt()}</div>
</body>
</html>`;
};

/** A mesma comanda para a bobina de 58mm (electron-pos-printer). */
export const generateKitchenData = (data: KitchenTicketOptions): any[] => {
  const { header } = printTexts();
  const opened = formatOpenedTime(data.openedAt);
  const SANS = "'Segoe UI', Arial, sans-serif";
  const text = (value: string, style: Record<string, string>) => ({ type: 'text', value, style: { fontFamily: SANS, ...style } });
  const centered = (value: string, fontSize = '14px', fontWeight = '600') => text(value, { textAlign: 'center', fontSize, fontWeight, margin: '1px 0' });

  return [
    ...topLine(),
    { type: 'marca', value: 'simboloMenor' }, // Desenhado pelo Electron (brand-print.cjs)
    ...(header ? [centered(header, '14px', '800')] : []),
    text(`Mesa ${data.tableNum}`, { textAlign: 'center', fontSize: '34px', fontWeight: '900', lineHeight: '1.1', padding: '1px 0 4px', margin: '3px 0', borderTop: '3px solid #000', borderBottom: '3px solid #000' }),
    ...(data.waiterName ? [centered(`Garçom: ${data.waiterName}`)] : []),
    ...(opened ? [centered(`Mesa aberta às ${opened}`)] : []),
    ...data.items.flatMap((item) => [
      text(`${item.quantity}x ${item.name}`, { fontSize: '20px', fontWeight: '800', lineHeight: '1.2', margin: '4px 0 0', padding: '4px 0 0', borderTop: '1px dashed #000' }),
      ...(item.observation ? [text(item.observation, { fontSize: '17px', fontWeight: '800', lineHeight: '1.2', margin: '4px 0 0', padding: '2px 6px 3px', border: '2px solid #000' })] : []),
    ]),
    centered(`Enviada em ${printedAt()}`, '12px'),
  ];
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
  discount?: number;
  phone?: string;
  version?: string;
  paperSize?: '58mm' | '80mm';
}

/** Valores da conta, iguais nas duas bobinas. */
const billTotals = ({ items, peopleCount = 1, tipPercent = 10, tipAmount, discount: given = 0 }: PosBillDataOptions) => {
  const subtotal = items.reduce((acc, item) => acc + (Number(item.price) * Number(item.quantity)), 0);
  const discount = Math.min(subtotal, Math.max(0, Number(given) || 0));
  const due = subtotal - discount; // A gorjeta é calculada sobre o que será cobrado.
  const tip = typeof tipAmount === 'number' ? tipAmount : due * (tipPercent / 100);
  const total = due + tip;
  // "10%" só aparece quando a gorjeta é mesmo 10%.
  const tipLabel = Math.abs(tip - due * 0.1) < 0.006 ? 'Gorjeta (10%)' : 'Gorjeta';
  return { subtotal, discount, tip, tipLabel, total, perPerson: total / Math.max(1, peopleCount) };
};

const billMoney = (value: number) => Number(value || 0).toFixed(2).replace('.', ',');
const printedAt = () => new Date().toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });

/**
 * Conta da mesa com a identidade Sálvia (bobina de 80mm e prévia em Configurações).
 * Só preto no branco e sem fundos: é o que a impressora térmica reproduz bem.
 * `texts` troca o cabeçalho salvo pelo que está sendo digitado, para a prévia.
 */
export const generatePosBillDataHTML = (options: PosBillDataOptions, texts?: PrintOptions): string => {
  const { tableNum, items, waiterName = 'Operador', createdDate = new Date(), peopleCount = 1, paperSize = '58mm' } = options;
  const { header, footer, cnpj, top } = printTexts(texts);
  const { subtotal, discount, tip, tipLabel, total, perPerson } = billTotals(options);
  const opened = formatOpenedTime(createdDate);

  const row = (left: string, right: string, cls = '') => `<div class="row ${cls}"><span>${left}</span><b>${right}</b></div>`;
  const itemsHtml = items.map(item =>
    row(`${escapeHtml(item.quantity)}x ${escapeHtml(item.name || 'Item')}`, billMoney(Number(item.price) * Number(item.quantity)))
  ).join('');

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<style>
  @font-face { font-family: 'Overlock'; font-weight: 900; src: url(${PRINT_FONT}) format('woff2'); }
  @page { margin: 0; }
  body {
    margin: 0;
    padding: ${1 + top}mm 20px 4px 5px; /* Mais padding na direita, menos na esquerda para mover o conteúdo */
    font-family: 'Segoe UI', Arial, sans-serif;
    font-size: 14px;
    line-height: 1.25;
    font-weight: 600;
    color: #000;
    width: ${paperSize === '80mm' ? '72mm' : '58mm'}; /* 72mm na bobina de 80 garante margem de segurança na direita */
    box-sizing: border-box;
  }
  .center { text-align: center; }
  .strong { font-weight: 800; }
  .row { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; }
  .row span { min-width: 0; overflow-wrap: anywhere; }
  .row b { font-weight: 700; white-space: nowrap; }
  .items .row { margin-bottom: 2px; }
  .table { margin: 6px 0; padding: 3px 0 5px; border-top: 2px solid #000; border-bottom: 2px solid #000; }
  .table span { font: 900 32px/1 'Overlock', 'Segoe UI', Arial, sans-serif; }
  .total { margin-top: 2px; font-weight: 800; font-size: 15px; }
  .total b { font-size: 26px; line-height: 1.15; font-weight: 800; }
  .dash { border-top: 1px dashed #000; margin: 5px 0; }
</style>
</head>
<body>
  <div class="center">${printSymbol(44)}</div>
  ${header ? `<div class="center strong" style="font-size: 16px; margin-top: 2px; text-transform: uppercase;">${escapeHtml(header)}</div>` : ''}
  ${cnpj ? `<div class="center">CNPJ ${escapeHtml(cnpj)}</div>` : ''}
  <div class="center">Conferência de mesa</div>

  <div class="row table"><span>Mesa ${escapeHtml(tableNum)}</span>${opened ? `<b>Aberta ${opened}</b>` : ''}</div>

  <div class="items">${itemsHtml}</div>

  <div class="dash"></div>
  ${row('Subtotal', billMoney(subtotal))}
  ${discount > 0 ? row('Desconto', `-${billMoney(discount)}`) : ''}
  ${tip > 0 ? row(tipLabel, billMoney(tip)) : ''}
  ${row('TOTAL', `R$ ${billMoney(total)}`, 'total')}
  ${peopleCount > 1 ? row(`Por pessoa (${escapeHtml(peopleCount)})`, billMoney(perPerson)) : ''}

  <div class="dash"></div>
  <div class="center">Garçom: ${escapeHtml(waiterName)}</div>
  <div class="center">Impressa em ${printedAt()}</div>
  <div class="center strong">Não é documento fiscal</div>
  ${footer ? `<div class="center" style="margin-top: 4px;">${escapeHtml(footer)}</div>` : ''}
  <div class="center" style="margin-top: 5px;">${printLogo(26)}</div>
</body>
</html>`;
};

/**
 * Formats order bill / conference receipt for electron-pos-printer (Array format for 58mm)
 */
export const generatePosBillData = (options: PosBillDataOptions): any[] => {
  const { tableNum, items, waiterName = 'Operador', createdDate = new Date(), peopleCount = 1, paperSize = '58mm' } = options;

  const is80 = paperSize === '80mm';
  const { header, footer, cnpj } = printTexts();
  const { subtotal, discount, tip, tipLabel, total, perPerson } = billTotals(options);
  const opened = formatOpenedTime(createdDate);
  const fzSmall = is80 ? '24px' : '12px';
  const fzNormal = is80 ? '26px' : '14px';
  const WIDTH = is80 ? 48 : 32;
  const SANS = "'Segoe UI', Arial, sans-serif";

  const data: any[] = [];
  const centered = (value: string, fontSize: string, fontWeight = '600', margin = '1px 0') =>
    data.push({ type: 'text', value, style: { textAlign: 'center', fontFamily: SANS, fontSize, fontWeight, margin } });
  const line = () =>
    data.push({ type: 'text', value: '-'.repeat(WIDTH), style: { textAlign: 'center', fontFamily: 'monospace', fontWeight: 'bold' } });
  // Colunas alinhadas por espaços: precisa de letra de largura fixa.
  const columns = (left: string, right: string, fontSize = fzNormal) =>
    data.push({ type: 'text', value: formatLine(left, right, WIDTH), style: { fontFamily: "'Courier New', Courier, monospace", fontSize, fontWeight: 'bold', textAlign: 'left', whiteSpace: 'pre' } });

  data.push(...topLine());
  data.push({ type: 'marca', value: 'simbolo' }); // Desenhado pelo Electron (brand-print.cjs)
  if (header) centered(header.toUpperCase(), fzNormal, '800');
  if (cnpj) centered(`CNPJ ${cnpj}`, fzSmall);
  centered('Conferência de mesa', fzSmall);

  data.push({ type: 'text', value: `Mesa ${tableNum}`, style: { textAlign: 'center', fontFamily: SANS, fontWeight: '900', fontSize: is80 ? '44px' : '26px', lineHeight: '1.1', padding: '2px 0 4px', margin: '3px 0', borderTop: '2px solid #000', borderBottom: '2px solid #000' } });
  if (opened) centered(`Aberta às ${opened}`, fzSmall);
  line();

  items.forEach(item => {
    const right = billMoney(Number(item.price) * Number(item.quantity));
    let left = `${Number(item.quantity)}x ${item.name || 'Item'}`;
    if (left.length + right.length >= WIDTH) left = `${left.substring(0, WIDTH - right.length - 3)}..`;
    columns(left, right);
  });

  line();
  columns('Subtotal', billMoney(subtotal));
  if (discount > 0) columns('Desconto', `-${billMoney(discount)}`);
  if (tip > 0) columns(tipLabel, billMoney(tip));
  data.push({ type: 'text', value: `TOTAL R$ ${billMoney(total)}`, style: { textAlign: 'center', fontFamily: SANS, fontSize: is80 ? '40px' : '22px', fontWeight: '900', margin: '4px 0' } });
  if (peopleCount > 1) columns(`Por pessoa (${peopleCount})`, billMoney(perPerson));
  line();

  centered(`Garçom: ${waiterName}`, fzSmall);
  centered(`Impressa em ${printedAt()}`, fzSmall);
  centered('Não é documento fiscal', fzSmall, '800');
  if (footer) centered(footer, fzNormal, '600', '6px 0 0');
  data.push({ type: 'marca', value: 'logo' });
  return data;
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
    centerText(`=== ${(printTexts().header || 'SALVIA').toUpperCase()} ===`, WIDTH),
    ...(printTexts().cnpj ? [centerText(`CNPJ ${printTexts().cnpj}`, WIDTH)] : []),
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
  const fzTitle = '16px'; // Cabe "Total Esperado" com valor na casa dos milhares

  const flexRowHtml = (label: string, value: string, bold = false) => {
    const fz = bold ? fzTitle : fzNormal;
    return `<div style="display: flex; justify-content: space-between; font-size: ${fz}; width: 100%; margin: 0 auto; box-sizing: border-box; line-height: 1.2;">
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
    padding: ${1 + topSpace()}mm 20px 4px 5px; 
    font-family: 'Courier New', Courier, monospace; 
    font-weight: bold; 
    width: ${width};
    box-sizing: border-box;
    color: #000;
  }
</style>
</head>
<body>
  <div style="width: 100%; margin: 3px auto; border-top: 2px dashed #000;"></div>
  <div style="text-align: center; font-size: 17px;">${sanitize('RELATORIO DE FECHAMENTO')}</div>
  <div style="width: 100%; margin: 3px auto; border-top: 2px dashed #000;"></div>
  
  <div style="text-align: center; font-size: ${fzSmall};">Operador: ${sanitize(cashier.operator).substring(0, 20)}</div>
  <div style="text-align: center; font-size: ${fzSmall};">Abertura: ${dateStr(cashier.openedAt)}</div>
  ${cashier.closedAt ? `<div style="text-align: center; font-size: ${fzSmall};">Fechamento: ${dateStr(cashier.closedAt)}</div>` : ''}

  <div style="width: 100%; margin: 3px auto; border-top: 2px dashed #000;"></div>
  <div style="text-align: center; font-size: ${fzNormal};">${sanitize('DADOS DO SISTEMA')}</div>
  <div style="width: 100%; margin: 3px auto; border-top: 2px dashed #000;"></div>

  ${flexRowHtml('Fundo Inicial:', safeMoney(cashier.initialVal))}
  ${flexRowHtml('Total Vendas:', safeMoney(system.totalSales))}
  ${flexRowHtml('Total Gorjetas:', safeMoney(system.totalTips))}
  ${extraLines(system).map(([label, value]) => flexRowHtml(label, safeMoney(value))).join('')}
  <div style="width: 100%; margin: 3px auto; border-top: 2px dashed #000;"></div>
  ${flexRowHtml('Dinheiro:', safeMoney(system.expectedCash))}
  ${flexRowHtml('Pix:', safeMoney(system.expectedPix))}
  ${flexRowHtml('Cartao:', safeMoney(system.expectedCard))}

  <div style="width: 100%; margin: 3px auto; border-top: 2px dashed #000;"></div>
  <div style="text-align: center; font-size: ${fzNormal};">${sanitize('DADOS INFORMADOS')}</div>
  <div style="width: 100%; margin: 3px auto; border-top: 2px dashed #000;"></div>
  ${flexRowHtml('Dinheiro:', safeMoney(cashier.finalCash || 0))}
  ${flexRowHtml('Pix:', safeMoney(cashier.finalPix || 0))}
  ${flexRowHtml('Cartao:', safeMoney(cashier.finalCard || 0))}

  <div style="width: 100%; margin: 3px auto; border-top: 2px dashed #000;"></div>
  <div style="text-align: center; font-size: ${fzNormal};">${sanitize('DIFERENCA (QUEBRA)')}</div>
  <div style="width: 100%; margin: 3px auto; border-top: 2px dashed #000;"></div>
  ${flexRowHtml('Dinheiro:', safeMoney((cashier.finalCash || 0) - system.expectedCash))}
  ${flexRowHtml('Pix:', safeMoney((cashier.finalPix || 0) - system.expectedPix))}
  ${flexRowHtml('Cartao:', safeMoney((cashier.finalCard || 0) - system.expectedCard))}

  <div style="width: 100%; margin: 3px auto; border-top: 2px dashed #000;"></div>
  ${flexRowHtml('Total Esperado:', safeMoney(system.expectedCash + system.expectedPix + system.expectedCard), true)}
  ${flexRowHtml('Total Contado:', safeMoney((cashier.finalCash || 0) + (cashier.finalPix || 0) + (cashier.finalCard || 0)), true)}
</body>
</html>`;
};

/** Bobina de 58mm: uma linha de texto por vez, porque o Electron não aceita HTML vindo da tela. */
export const generateCashierReportData = (cashier: any, system: any, paperSize: '58mm' | '80mm' = '58mm'): any[] =>
  [...topLine(), ...generateCashierReportText(cashier, system, paperSize).split('\n').map((value) => ({
    type: 'text',
    value,
    style: { fontFamily: "'Courier New', Courier, monospace", fontSize: paperSize === '80mm' ? '26px' : '14px', fontWeight: 'bold', textAlign: 'left', whiteSpace: 'pre' },
  }))];

/** Linhas do fechamento que só saem quando houve movimento. */
const extraLines = (system: any): [string, number][] => ([
  ['Descontos:', system.totalDiscounts], ['Suprimentos:', system.deposits], ['Sangrias:', -(system.withdrawals || 0)],
] as [string, number][]).filter(([, value]) => value);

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
    ...extraLines(system).map(([label, value]) => formatLine(sanitize(label), money(value), WIDTH)),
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
