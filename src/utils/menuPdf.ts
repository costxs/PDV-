// Lê o texto de um cardápio em PDF (no próprio computador, nada é enviado) e
// devolve as linhas com posição e tamanho de fonte para o menuParser.
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { parseMenu, type MenuItem, type MenuLine, type TextRun } from './menuParser';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

const MAX_PAGES = 30;

export class MenuPdfError extends Error {}

type Item = { str: string; transform: number[]; width: number; height: number; fontName?: string };

export async function readMenuLines(data: ArrayBuffer): Promise<MenuLine[]> {
    let doc;
    try {
        doc = await pdfjs.getDocument({ data: new Uint8Array(data) }).promise;
    } catch (e: any) {
        if (e?.name === 'PasswordException') throw new MenuPdfError('Este PDF tem senha. Abra-o, salve uma cópia sem senha e tente de novo.');
        throw new MenuPdfError('Não foi possível abrir este arquivo. Confira se é um PDF válido.');
    }
    const lines: MenuLine[] = [];
    try {
        const pages = Math.min(doc.numPages, MAX_PAGES);
        for (let p = 1; p <= pages; p++) {
            const page = await doc.getPage(p);
            const content = await page.getTextContent();
            const items = (content.items as Item[]).filter((i) => typeof i.str === 'string' && i.str.trim());
            lines.push(...groupLines(items, p));
            page.cleanup();
        }
    } finally {
        doc.destroy();
    }
    return lines;
}

// Junta os pedaços de texto que estão na mesma altura (mesma linha visual).
function groupLines(items: Item[], page: number): MenuLine[] {
    const runs = items.map((i) => {
        const [a, b, , , x, y] = i.transform;
        const size = Math.hypot(a, b) || i.height || 10;
        // y negativo: maior = mais abaixo na página (igual ao y da linha).
        return { run: { text: i.str, x, width: i.width, size, font: i.fontName, y: -y } as TextRun, y };
    });
    // PDF conta y de baixo para cima; ordena de cima para baixo e da esquerda para a direita.
    runs.sort((r1, r2) => r2.y - r1.y || r1.run.x - r2.run.x);
    const out: MenuLine[] = [];
    let current: { y: number; runs: TextRun[]; size: number } | null = null;
    for (const r of runs) {
        // A tolerância usa a letra menor: um título não "cola" no logotipo gigante ao lado.
        if (current && Math.abs(current.y - r.y) <= Math.max(2, Math.min(current.size, r.run.size) * 0.45)) {
            current.runs.push(r.run);
        } else {
            if (current) out.push(finish(current, page));
            current = { y: r.y, runs: [r.run], size: r.run.size };
        }
    }
    if (current) out.push(finish(current, page));
    return out;
}

function finish(line: { y: number; runs: TextRun[] }, page: number): MenuLine {
    const runs = [...line.runs].sort((a, b) => a.x - b.x);
    // y negativo para que "maior y" = mais abaixo, como numa página lida.
    return { runs, y: -line.y, page };
}

export async function extractMenu(file: File): Promise<MenuItem[]> {
    const lines = await readMenuLines(await file.arrayBuffer());
    if (lines.length === 0) {
        throw new MenuPdfError('Este PDF não tem texto selecionável (parece uma foto ou digitalização). Use o PDF original do cardápio ou cadastre manualmente.');
    }
    const items = parseMenu(lines);
    if (items.length === 0) {
        throw new MenuPdfError('Não encontramos produtos com preço neste PDF. Confira se o cardápio mostra os preços em texto.');
    }
    return items;
}
