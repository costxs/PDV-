/**
 * Interpreta o texto de um cardápio (extraído do PDF) e devolve categorias e produtos com preço.
 * Funciona com os formatos mais comuns:
 *   "X-Burger ........ R$ 25,90"     nome e preço na mesma linha (com ou sem pontilhado)
 *   "Pizza A  30,00   Pizza B 35,00" duas colunas na mesma altura
 *   "Pizza Calabresa  P 30,00  G 45,00"  vários tamanhos
 *   nome numa linha e o preço sozinho na linha de baixo
 * Títulos sem preço (em maiúsculas ou com fonte maior) viram categoria.
 * O resultado sempre passa por revisão na tela antes de cadastrar.
 */

export type TextRun = { text: string; x: number; width: number; size: number };
export type MenuLine = { runs: TextRun[]; y: number; page: number };
export type MenuItem = { name: string; price: number; category: string };

// 29,90 | 1.299,90 | 29.90 | R$29 (inteiro só com R$ na frente)
const PRICE = /(?:R\$\s*)(\d{1,4}(?:\.\d{3})*(?:,\d{1,2})?)|(\d{1,4}(?:\.\d{3})*,\d{2})|(\d{1,4}\.\d{2})(?!\d)/g;
const LEADERS = /[.·•_…\-–—=:]{2,}/g;

export const parsePrice = (raw: string): number => {
  const value = raw.includes(',') ? raw.replace(/\./g, '').replace(',', '.') : raw;
  return Math.round(parseFloat(value) * 100) / 100;
};

const clean = (s: string) =>
  s.replace(LEADERS, ' ')
    .replace(/R\$\s*$/i, '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-–—•·*|:]+|[\s\-–—•·*|:(]+$/g, '')
    .trim();

const letters = (s: string) => s.replace(/[^A-Za-zÀ-ÿ]/g, '');
const isUpper = (s: string) => letters(s).length >= 3 && letters(s) === letters(s).toUpperCase();

/** Trechos de uma linha separados por um espaço grande (colunas diferentes). */
type Segment = { text: string; size: number; x: number; end: number; y: number; page: number };

function segments(line: MenuLine, gap: number): Segment[] {
  const out: Segment[] = [];
  for (const run of [...line.runs].sort((a, b) => a.x - b.x)) {
    const last = out[out.length - 1];
    if (last && run.x - last.end < gap) {
      last.text += (run.x - last.end > run.size * 0.15 ? ' ' : '') + run.text;
      last.end = Math.max(last.end, run.x + run.width);
      last.size = Math.max(last.size, run.size);
    } else {
      out.push({ text: run.text, size: run.size, x: run.x, end: run.x + run.width, y: line.y, page: line.page });
    }
  }
  const segs = out.map((s) => ({ ...s, text: s.text.trim() })).filter((s) => s.text);
  // Preço avulso à direita do nome ("Nhoque ....    39,50") faz parte do mesmo item, não é outra coluna.
  const merged: Segment[] = [];
  for (const seg of segs) {
    const last = merged[merged.length - 1];
    if (last && isPriceOnly(seg.text) && !isPriceOnly(last.text) && !hasPrice(last.text)) {
      last.text += ' ' + seg.text;
      last.end = seg.end;
    } else merged.push({ ...seg });
  }
  return merged;
}

const hasPrice = (s: string) => new RegExp(PRICE.source).test(s);
const isPriceOnly = (s: string) => hasPrice(s) && letters(s.replace(new RegExp(PRICE.source, 'g'), '').replace(/R\$/gi, '')).length < 2;

/**
 * Ordem de leitura de uma página com colunas: acha os "corredores" verticais entre colunas
 * e lê cada coluna de cima para baixo. Títulos que atravessam as colunas dividem a página em faixas.
 */
function readingOrder(segs: Segment[], gap: number): (Segment & { brk: boolean })[] {
  const strong = segs.filter((s) => !isPriceOnly(s.text));
  const tol = gap / 2;
  const crosses = (s: Segment, c: number) => s.x < c - tol && s.end > c + tol;
  const gutters: number[] = [];
  for (const c of [...new Set(strong.map((s) => Math.round(s.x)))].sort((a, b) => a - b)) {
    if (gutters.length && c - gutters[gutters.length - 1] < gap * 2) continue;
    const left = strong.filter((s) => s.end <= c + tol && s.x < c - tol).length;
    const right = strong.filter((s) => s.x >= c - tol).length;
    const crossing = strong.filter((s) => crosses(s, c)).length;
    if (left >= 3 && right >= 3 && crossing <= Math.max(1, strong.length * 0.15)) gutters.push(c);
  }
  const byY = [...segs].sort((a, b) => a.y - b.y || a.x - b.x);
  if (!gutters.length) return byY.map((s) => ({ ...s, brk: false }));
  const out: (Segment & { brk: boolean })[] = [];
  let band: Segment[] = [];
  const flush = () => {
    const cols = gutters.length + 1;
    for (let c = 0; c < cols; c++) {
      const col = band.filter((s) => gutters.filter((g) => s.x >= g - tol).length === c);
      col.forEach((s, i) => out.push({ ...s, brk: i === 0 }));
    }
    band = [];
  };
  for (const s of byY) {
    if (!isPriceOnly(s.text) && gutters.some((g) => crosses(s, g))) {
      flush();
      out.push({ ...s, brk: true });
    } else band.push(s);
  }
  flush();
  return out;
}

/** Separa nome e preços de um trecho. Vários preços viram tamanhos ("Pizza (P)", "Pizza (G)"). */
function splitPrices(text: string): { name: string; prices: { label: string; price: number }[] } {
  const matches = [...text.matchAll(PRICE)];
  if (!matches.length) return { name: clean(text), prices: [] };
  const first = matches[0].index ?? 0;
  const prices = matches.map((m, i) => {
    const start = i === 0 ? first : (matches[i - 1].index ?? 0) + matches[i - 1][0].length;
    const label = clean(text.slice(start, m.index)).slice(-12);
    return { label: i === 0 ? '' : label, price: parsePrice(m[1] || m[2] || m[3]) };
  });
  // O rótulo do primeiro preço fica no fim do nome: "Pizza Calabresa P 30,00 G 45,00".
  let name = clean(text.slice(0, first));
  if (matches.length > 1) {
    const tail = name.match(/\s(\S{1,6})$/);
    if (tail && /^(P|M|G|GG|PP|\d+\s?(ml|l|g|kg|cm)|pequen\w*|médi\w*|grande|broto|inteir\w*|meia|porção)$/i.test(tail[1])) {
      prices[0].label = tail[1];
      name = name.slice(0, -tail[0].length).trim();
    }
  }
  return { name, prices: prices.filter((p) => p.price > 0 && p.price < 100000) };
}

export function parseMenu(lines: MenuLine[]): MenuItem[] {
  const sizes = lines.flatMap((l) => l.runs.map((r) => r.size)).sort((a, b) => a - b);
  const median = sizes[Math.floor(sizes.length / 2)] || 10;
  const gap = median * 2.5;
  const items: MenuItem[] = [];
  let category = 'Cardápio';
  let pendingName = '';

  const add = (name: string, prices: { label: string; price: number }[]) => {
    name = name.replace(/\s+/g, ' ').trim();
    if (letters(name).length < 2 || name.length > 120) return;
    for (const { label, price } of prices) {
      const full = prices.length > 1 && label ? `${name} (${label})` : name;
      items.push({ name: full.slice(0, 120), price, category });
    }
  };

  const pages = [...new Set(lines.map((l) => l.page))].sort((a, b) => a - b);
  const ordered = pages.flatMap((p) => readingOrder(lines.filter((l) => l.page === p).flatMap((l) => segments(l, gap)), gap));
  {
    for (const seg of ordered) {
      if (seg.brk) pendingName = '';
      const { name, prices } = splitPrices(seg.text);
      if (prices.length) {
        // Preço sozinho: pertence ao nome da linha de cima.
        if (letters(name).length < 2) {
          if (pendingName) add(pendingName, prices);
        } else {
          add(name, prices);
        }
        pendingName = '';
        continue;
      }
      if (!name) continue;
      const short = name.length <= 40 && name.split(' ').length <= 6;
      const looksTitle = short && (seg.size >= median * 1.25 || isUpper(name)) && !/[.!?]$/.test(name);
      if (looksTitle && letters(name).length >= 3) {
        category = name.replace(/\s+/g, ' ').replace(/^(\w)(.*)$/u, (_, a, b) => a + (isUpper(b) ? b.toLowerCase() : b));
        pendingName = '';
      } else if (short && /^[A-ZÀ-Ý0-9]/.test(name)) {
        // Talvez um nome cujo preço está na linha seguinte. Descrições (minúsculas, longas) são ignoradas.
        pendingName = name;
      } else {
        pendingName = '';
      }
    }
  }
  return items;
}
