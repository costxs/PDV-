/**
 * Interpreta o texto de um cardápio (extraído do PDF) e devolve categorias e produtos com preço.
 * Trabalha pela posição de cada texto na página, então aceita os formatos mais comuns:
 *   "X-Burger ........ R$ 25,90"         nome e preço na mesma linha (com ou sem pontilhado)
 *   nome quebrado em 2 ou 3 linhas com o preço alinhado ao lado (cardápios feitos no Canva)
 *   nome numa linha e o preço sozinho logo abaixo
 *   "Pizza Calabresa  P 30,00  G 45,00"  vários tamanhos
 *   duas ou mais colunas por página
 * Títulos (fonte maior ou em maiúsculas, sem preço) viram categoria e valem para os itens abaixo.
 * Descrições (fonte menor ou em outra fonte), logotipo e rodapé repetido são ignorados.
 * O resultado sempre passa por revisão na tela antes de cadastrar.
 */

export type TextRun = { text: string; x: number; width: number; size: number; font?: string; y?: number };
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
const median = (xs: number[], fallback: number) => {
  if (!xs.length) return fallback;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

type Price = { label: string; price: number };
const endsWithPrice = (s: string) => new RegExp(`(?:${PRICE.source})\\s*$`).test(s.trim());
type Segment = { text: string; size: number; x: number; end: number; y: number; page: number; font?: string };

/** Trechos de uma linha separados por um espaço grande (colunas ou nome × preço distantes). */
function segments(line: MenuLine, gap: number): Segment[] {
  const out: Segment[] = [];
  for (const run of [...line.runs].sort((a, b) => a.x - b.x)) {
    const last = out[out.length - 1];
    const space = last ? run.x - last.end : 0;
    const sameBlock = last
      && space < Math.min(gap, 1.5 * Math.max(run.size, last.size))
      // Depois de um preço, um novo nome é outro item (às vezes da coluna ao lado).
      && !(endsWithPrice(last.text) && letters(run.text).length >= 3)
      // Fonte bem diferente (título × nome × descrição) não se mistura.
      && Math.max(run.size, last.size) / Math.min(run.size, last.size) < 1.3;
    if (sameBlock) {
      last.text += (run.x - last.end > run.size * 0.15 ? ' ' : '') + run.text;
      last.end = Math.max(last.end, run.x + run.width);
      last.size = Math.max(last.size, run.size);
    } else {
      out.push({ text: run.text, size: run.size, x: run.x, end: run.x + run.width, y: run.y ?? line.y, page: line.page, font: run.font });
    }
  }
  return out.map((s) => ({ ...s, text: s.text.trim() })).filter((s) => s.text);
}

/** Separa nome e preços de um trecho. Vários preços viram tamanhos ("Pizza (P)", "Pizza (G)"). */
function splitPrices(text: string): { name: string; prices: Price[] } {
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
  // Texto depois do último preço ("R$ 18 cada") não faz parte do nome; o antes, sim.
  return { name, prices: prices.filter((p) => p.price > 0 && p.price < 100000) };
}

type Line = Segment & { name: string; prices: Price[]; kind: 'name' | 'title' | 'desc' };
type Anchor = { x: number; y: number; size: number; prices: Price[] };
type Block = { lines: Line[]; prices: Price[]; x: number; end: number; y: number; page: number; size: number };

const overlaps = (a: { x: number; end: number }, b: { x: number; end: number }, slack = 0) =>
  a.x <= b.end + slack && b.x <= a.end + slack;

/** Liga um preço avulso ao nome: o mais perto na mesma altura, na coluna logo à esquerda (ou logo acima). */
function nearestLine(p: Anchor, lines: Line[]): Line | undefined {
  const near = lines.filter((l) => {
    const dy = p.y - l.y;
    const beside = Math.abs(dy) <= 1.3 * l.size && l.x < p.x && l.end <= p.x + 0.5 * l.size;
    // Preço sozinho na linha de baixo, começando dentro da largura do nome.
    const below = dy > 0.4 * l.size && dy <= 1.45 * l.size && p.x >= l.x - l.size && p.x <= l.end;
    return beside || below;
  });
  if (!near.length) return undefined;
  // Com duas colunas na mesma altura, fica com a coluna mais próxima do preço.
  const rightmost = Math.max(...near.map((l) => (l.x < p.x ? l.x : -Infinity)));
  const sameColumn = near.filter((l) => l.x >= rightmost - 4 * l.size || l.x >= p.x);
  return sameColumn.sort((a, b) => Math.abs(p.y - a.y) - Math.abs(p.y - b.y))[0];
}

function categoryName(text: string) {
  const t = text.replace(/\s+/g, ' ').trim();
  if (!isUpper(t)) return t;
  return t.charAt(0) + t.slice(1).toLowerCase();
}

export function parseMenu(lines: MenuLine[]): MenuItem[] {
  const allSizes = lines.flatMap((l) => l.runs.map((r) => r.size));
  const gap = median(allSizes, 10) * 2.5;
  const pageList = [...new Set(lines.map((l) => l.page))].sort((a, b) => a - b);

  // Texto que se repete em quase todas as páginas (logo, rodapé) não é produto nem categoria.
  const pagesWith = new Map<string, Set<number>>();
  const segsByPage = new Map<number, Segment[]>();
  for (const page of pageList) {
    const segs = lines.filter((l) => l.page === page).flatMap((l) => segments(l, gap));
    segsByPage.set(page, segs);
    for (const s of segs) {
      const key = s.text.toLowerCase().replace(/\s+/g, ' ');
      if (!pagesWith.has(key)) pagesWith.set(key, new Set());
      pagesWith.get(key)!.add(page);
    }
  }
  const repeatedMin = Math.max(3, Math.ceil(pageList.length * 0.6));
  const repeated = (s: Segment) => pageList.length >= 3 && (pagesWith.get(s.text.toLowerCase().replace(/\s+/g, ' '))?.size || 0) >= repeatedMin;

  const items: (MenuItem & { desc?: string })[] = [];
  let carried = 'Cardápio';

  for (const page of pageList) {
    const anchors: Anchor[] = [];
    let named: Line[] = [];
    for (const s of segsByPage.get(page) || []) {
      const { name, prices } = splitPrices(s.text);
      if (prices.length && letters(name).length < 2) {
        anchors.push({ x: s.x, y: s.y, size: s.size, prices });
      } else if (name && !(repeated(s) && !prices.length)) {
        // Também guarda pedaços curtos sem letras ("400g", "2"): podem ser o fim de um nome.
        named.push({ ...s, name, prices, kind: 'name' });
      }
    }
    // Tamanho de referência dos nomes: o dos preços (ou dos nomes que já trazem preço).
    const priced = named.filter((l) => l.prices.length);
    let nameSize = median([...anchors.map((a) => a.size), ...priced.map((l) => l.size)], median(named.map((l) => l.size), 10));
    named = named.filter((l) => l.size < nameSize * 2.2); // logotipo

    // 1ª passada: quais fontes e tamanhos têm preço ao lado = fonte dos nomes.
    const withPrice = new Set<Line>(priced);
    for (const a of anchors) {
      const l = nearestLine(a, named);
      if (l && Math.abs(a.y - l.y) <= 0.6 * l.size) withPrice.add(l);
    }
    if (withPrice.size) nameSize = median([...withPrice].map((l) => l.size), nameSize);
    const nameFonts = new Set([...withPrice].map((l) => l.font).filter(Boolean));

    for (const l of named) {
      const otherFont = !!l.font && nameFonts.size > 0 && !nameFonts.has(l.font);
      if (!l.prices.length && (l.size < nameSize * 0.84 || (otherFont && l.size < nameSize * 0.95))) {
        l.kind = 'desc';
        continue;
      }
      const short = l.name.length <= 40 && l.name.split(' ').length <= 6 && !/[.!?,;]$/.test(l.name);
      const big = l.size >= nameSize * 1.12;
      if (!l.prices.length && !withPrice.has(l) && short && letters(l.name).length >= 3 && (big || (isUpper(l.name) && l.size >= nameSize * 0.9))) {
        l.kind = 'title';
      }
    }

    // 2ª passada: cada preço avulso vai para a linha de nome mais próxima.
    const nameLines = named.filter((l) => l.kind === 'name');
    for (const a of anchors) {
      const l = nearestLine(a, nameLines);
      if (l) l.prices.push(...a.prices);
    }

    // Junta as linhas de um mesmo nome (quebra de linha) em blocos.
    const ordered = [...named].sort((a, b) => a.y - b.y || a.x - b.x);
    const blockOf = new Map<Line, Block>();
    const blocks: Block[] = [];
    for (const l of ordered) {
      if (l.kind !== 'name') continue;
      const above = ordered.filter((o) => o !== l && o.y < l.y && overlaps(o, l)).pop();
      const target = above && above.kind === 'name' && l.y - above.y <= 1.55 * Math.max(l.size, above.size) ? blockOf.get(above) : undefined;
      if (target && !(target.prices.length && l.prices.length)) {
        target.lines.push(l);
        target.prices.push(...l.prices);
        target.x = Math.min(target.x, l.x);
        target.end = Math.max(target.end, l.end);
        blockOf.set(l, target);
      } else {
        const b: Block = { lines: [l], prices: [...l.prices], x: l.x, end: l.end, y: l.y, page, size: l.size };
        blocks.push(b);
        blockOf.set(l, b);
      }
    }

    // Títulos de duas linhas ("HAMBÚRGUER" / "ARTESANAIS") viram um só.
    const titles: { text: string; x: number; end: number; y: number; last: number }[] = [];
    for (const t of ordered.filter((l) => l.kind === 'title')) {
      const prev = titles.find((p) => overlaps(p, t) && t.y - p.last > 0 && t.y - p.last <= 1.8 * t.size);
      if (prev) {
        prev.text += ' ' + t.name;
        prev.last = t.y;
        prev.end = Math.max(prev.end, t.end);
      } else titles.push({ text: t.name, x: t.x, end: t.end, y: t.y, last: t.y });
    }

    // Categoria: o título mais próximo acima, de preferência na mesma coluna.
    // Ordem de leitura: coluna por coluna (agrupadas pelo início do texto), de cima para baixo.
    const priceBlocks = blocks.filter((b) => b.prices.length).sort((a, b) => a.x - b.x);
    const colOf = new Map<Block, number>();
    let col = -1, colX = -Infinity;
    for (const b of priceBlocks) {
      if (b.x - colX > 4 * nameSize) { col++; colX = b.x; }
      colOf.set(b, col);
    }
    const columnOrder = [...priceBlocks].sort((a, b) => colOf.get(a)! - colOf.get(b)! || a.y - b.y);
    let lastOnPage = carried;
    for (const b of columnOrder) {
      const above = titles.filter((t) => t.y < b.y);
      const own = above.filter((t) => overlaps(t, b));
      const title = (own.length ? own : above).sort((p, q) => q.y - p.y)[0];
      const category = title ? categoryName(title.text) : carried;
      const name = b.lines.map((l) => l.name).join(' ').replace(/\s+/g, ' ').replace(/\s+([,.)])/g, '$1').trim();
      if (letters(name).length >= 2 && name.length <= 120) {
        // Descrição logo abaixo do nome: usada só para diferenciar nomes repetidos.
        const last = b.lines[b.lines.length - 1];
        const desc = named
          .filter((d) => d.kind === 'desc' && d.y > last.y && d.y - last.y <= 2.2 * last.size && overlaps(d, b))
          .sort((p, q) => p.y - q.y)[0]?.name.replace(/[,;.\s]+$/, '');
        for (const { label, price } of b.prices) {
          const full = b.prices.length > 1 && label ? `${name} (${label})` : name;
          items.push({ name: full.slice(0, 120), price, category: category.slice(0, 60), desc });
        }
      }
      lastOnPage = category;
    }
    // A próxima página sem título continua na última categoria lida.
    if (priceBlocks.length) carried = lastOnPage;
    else if (titles.length) carried = categoryName(titles[titles.length - 1].text);
  }
  // Mesmo nome na mesma categoria (ex.: jarra de frutas × jarra de laranja): acrescenta a descrição.
  const count = new Map<string, number>();
  for (const i of items) count.set(`${i.category}|${i.name}`.toLowerCase(), (count.get(`${i.category}|${i.name}`.toLowerCase()) || 0) + 1);
  return items.map(({ desc, ...i }) => {
    if ((count.get(`${i.category}|${i.name}`.toLowerCase()) || 0) > 1 && desc) {
      const extra = desc.length > 40 ? desc.slice(0, 40).replace(/[\s,]+\S*$/, '') + '...' : desc;
      return { ...i, name: `${i.name} (${extra})`.slice(0, 120) };
    }
    return i;
  });
}
