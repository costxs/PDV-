import { useMemo, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { API_URL } from '../config';
import { getRestaurantId } from '../utils/auth';
import { Modal } from './ui';
import type { MenuItem } from '../utils/menuParser';

type Row = MenuItem & { key: number; include: boolean; priceText: string };

type Props = { categories: { name: string }[]; existing: { name: string; category?: { name: string } }[]; onClose: () => void; onImported: () => void };

const MAX_SIZE = 15 * 1024 * 1024;
const norm = (s: string) => s.trim().toLowerCase();
const toPrice = (s: string) => {
    const v = Number(s.replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
    return Number.isFinite(v) ? v : NaN;
};

export const MenuImportModal = ({ categories, existing, onClose, onImported }: Props) => {
    const [rows, setRows] = useState<Row[]>([]);
    const [fileName, setFileName] = useState('');
    const [reading, setReading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [updateExisting, setUpdateExisting] = useState(false);
    const [error, setError] = useState('');
    const inputRef = useRef<HTMLInputElement>(null);

    const existingKeys = useMemo(() => new Set(existing.map((p) => `${norm(p.category?.name || '')}|${norm(p.name)}`)), [existing]);
    const categoryNames = useMemo(() => {
        const set = new Map<string, string>();
        for (const c of categories) set.set(norm(c.name), c.name);
        for (const r of rows) if (r.category.trim()) set.set(norm(r.category), r.category.trim());
        return [...set.values()];
    }, [categories, rows]);

    const handleFile = async (file?: File) => {
        if (!file) return;
        setError('');
        if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') return setError('Escolha um arquivo PDF.');
        if (file.size > MAX_SIZE) return setError('O PDF passa de 15 MB. Use uma versão menor do arquivo.');
        setReading(true);
        setFileName(file.name);
        try {
            const { extractMenu } = await import('../utils/menuPdf');
            const items = await extractMenu(file);
            // Usa o nome da categoria já cadastrada quando só muda maiúscula/minúscula.
            const known = new Map(categories.map((c) => [norm(c.name), c.name]));
            setRows(items.map((it, i) => ({ ...it, category: known.get(norm(it.category)) || it.category, key: i, include: true, priceText: it.price.toFixed(2).replace('.', ',') })));
        } catch (e: any) {
            setRows([]);
            setError(e?.message || 'Não foi possível ler o PDF.');
        } finally {
            setReading(false);
            if (inputRef.current) inputRef.current.value = '';
        }
    };

    const update = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
    const selected = rows.filter((r) => r.include);
    const invalid = selected.filter((r) => !r.name.trim() || !r.category.trim() || !(toPrice(r.priceText) > 0));
    const allOn = rows.length > 0 && selected.length === rows.length;
    // Mesmo nome na mesma categoria: o servidor cadastra só o primeiro.
    const repeatCount = new Map<string, number>();
    for (const r of selected) { const k = `${norm(r.category)}|${norm(r.name)}`; repeatCount.set(k, (repeatCount.get(k) || 0) + 1); }

    const handleImport = async () => {
        if (!selected.length) return toast.warning('Selecione ao menos um produto.');
        if (invalid.length) return toast.warning(`Corrija ${invalid.length} linha(s) marcada(s) em vermelho.`);
        setSaving(true);
        try {
            const res = await fetch(`${API_URL}/products/import`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    restaurantId: getRestaurantId(),
                    updateExisting,
                    items: selected.map((r) => ({ name: r.name.trim(), price: toPrice(r.priceText), category: r.category.trim() })),
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error || 'Erro ao importar.');
            const parts = [`${data.created} cadastrado(s)`];
            if (data.updated) parts.push(`${data.updated} com preço atualizado`);
            if (data.skipped) parts.push(`${data.skipped} já existia(m)`);
            if (data.categoriesCreated) parts.push(`${data.categoriesCreated} categoria(s) nova(s)`);
            toast.success(`Cardápio importado: ${parts.join(', ')}.`);
            onImported();
            onClose();
        } catch (e: any) {
            toast.error(e.message || 'Erro de conexão.');
        } finally {
            setSaving(false);
        }
    };

    const bad = (value: boolean) => value ? { borderColor: '#C62828' } : undefined;
    return (
        <Modal
            title="Importar cardápio em PDF" onClose={() => { if (!saving) onClose(); }} width={980}
            footer={rows.length > 0 && <>
                <label className="sv-check" style={{ marginRight: 'auto', alignItems: 'center' }}><input type="checkbox" checked={updateExisting} onChange={(e) => setUpdateExisting(e.target.checked)} />Atualizar o preço dos produtos que já existem</label>
                <button type="button" className="sv-btn" onClick={handleImport} disabled={saving || !selected.length}>{saving ? 'Cadastrando...' : `Cadastrar ${selected.length} ${selected.length === 1 ? 'produto' : 'produtos'}`}</button>
            </>}
        >
            <input ref={inputRef} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => handleFile(e.target.files?.[0])} />
            <div className="sv-actions" style={{ marginBottom: 14 }}>
                <button type="button" className={`sv-btn ${rows.length ? 'plain' : ''}`} onClick={() => inputRef.current?.click()} disabled={reading || saving}>{reading ? 'Lendo o PDF...' : rows.length ? 'Escolher outro PDF' : 'Escolher o PDF'}</button>
                <span className="sv-muted">{fileName || 'Você confere a lista antes de cadastrar.'}</span>
            </div>
            {error && <p role="alert" style={{ padding: '12px 16px', borderRadius: '16px 4px 16px 4px', background: '#F6D9D6', color: '#8C1D18' }}>{error}</p>}
            {rows.length > 0 && (
                <>
                    <p>Encontramos <strong>{rows.length}</strong> {rows.length === 1 ? 'produto' : 'produtos'}. Confira nome, preço e categoria, e desmarque o que não for produto.</p>
                    <datalist id="menu-import-categories">{categoryNames.map((c) => <option key={c} value={c} />)}</datalist>
                    <table className="sv-table" style={{ marginTop: 8 }}>
                        <thead>
                            <tr>
                                <th style={{ paddingLeft: 0, width: 30 }}><label className="sv-check"><input type="checkbox" aria-label="Marcar todos" checked={allOn} onChange={() => setRows((rs) => rs.map((r) => ({ ...r, include: !allOn })))} /></label></th>
                                <th>Produto</th><th style={{ width: 120 }}>Preço (R$)</th><th style={{ width: 210 }}>Categoria</th><th style={{ paddingRight: 0, width: 40 }} />
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((r) => {
                                const dup = existingKeys.has(`${norm(r.category)}|${norm(r.name)}`);
                                const repeated = r.include && (repeatCount.get(`${norm(r.category)}|${norm(r.name)}`) || 0) > 1;
                                return (
                                    <tr key={r.key} data-testid="import-row" style={{ opacity: r.include ? 1 : 0.5 }}>
                                        <td style={{ paddingLeft: 0 }}><label className="sv-check"><input type="checkbox" aria-label="Incluir" checked={r.include} onChange={(e) => update(r.key, { include: e.target.checked })} /></label></td>
                                        <td style={{ paddingInline: 6 }}>
                                            <input className="sv-input" aria-label="Nome" value={r.name} maxLength={120} onChange={(e) => update(r.key, { name: e.target.value })} style={bad(r.include && !r.name.trim())} />
                                            {dup && <small className="sv-muted">Já cadastrado: {updateExisting ? 'o preço será atualizado.' : 'será ignorado.'}</small>}
                                            {repeated && <small className="sv-minus">Nome repetido nesta categoria. Mude um deles para cadastrar os dois.</small>}
                                        </td>
                                        <td style={{ paddingInline: 6 }}><input className="sv-input" aria-label="Preço" value={r.priceText} inputMode="decimal" onChange={(e) => update(r.key, { priceText: e.target.value })} style={bad(r.include && !(toPrice(r.priceText) > 0))} /></td>
                                        <td style={{ paddingInline: 6 }}><input className="sv-input" aria-label="Categoria" list="menu-import-categories" value={r.category} maxLength={60} onChange={(e) => update(r.key, { category: e.target.value })} style={bad(r.include && !r.category.trim())} /></td>
                                        <td style={{ paddingRight: 0 }}><button type="button" className="sv-icon danger" aria-label="Remover linha" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}><Trash2 size={18} /></button></td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </>
            )}
        </Modal>
    );
};
