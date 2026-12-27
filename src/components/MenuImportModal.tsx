import React, { useMemo, useRef, useState } from 'react';
import { FileUp, X, Trash2, CheckSquare, Square, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { API_URL } from '../config';
import { getRestaurantId } from '../utils/auth';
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

    const cell: React.CSSProperties = { padding: '6px 8px', borderBottom: '1px solid #EEE' };
    const field: React.CSSProperties = { width: '100%', padding: '7px 8px', border: '1px solid #CCC', borderRadius: 5, fontSize: 13 };

    return (
        <div role="dialog" aria-label="Importar cardápio" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ background: 'white', borderRadius: 12, width: 'min(960px, 94vw)', maxHeight: '90vh', display: 'flex', flexDirection: 'column', boxShadow: '0 20px 50px rgba(0,0,0,0.25)' }}>
                <div style={{ padding: '18px 24px', borderBottom: '1px solid #EEE', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 10, color: '#333' }}><FileUp color="#6200EE" /> Importar cardápio em PDF</h3>
                    <button aria-label="Fechar" onClick={onClose} disabled={saving} style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#666' }}><X /></button>
                </div>

                <div style={{ padding: '16px 24px', display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                    <input ref={inputRef} type="file" accept="application/pdf,.pdf" style={{ display: 'none' }} onChange={(e) => handleFile(e.target.files?.[0])} />
                    <button onClick={() => inputRef.current?.click()} disabled={reading || saving}
                        style={{ padding: '11px 18px', background: '#6200EE', color: 'white', border: 'none', borderRadius: 8, fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}>
                        {reading ? <Loader2 size={16} className="spin" /> : <FileUp size={16} />} {reading ? 'LENDO PDF...' : rows.length ? 'ESCOLHER OUTRO PDF' : 'ESCOLHER PDF'}
                    </button>
                    <span style={{ fontSize: 13, color: '#666' }}>{fileName || 'O PDF é lido aqui no computador. Depois você confere a lista antes de cadastrar.'}</span>
                </div>

                {error && <div role="alert" style={{ margin: '0 24px 12px', padding: 12, background: '#FFEBEE', color: '#C62828', borderRadius: 8, fontSize: 13 }}>{error}</div>}

                {rows.length > 0 && (
                    <>
                        <div style={{ padding: '0 24px 8px', fontSize: 13, color: '#555' }}>
                            Encontramos <strong>{rows.length}</strong> produto(s). Confira nome, preço e categoria; desmarque o que não for produto.
                        </div>
                        <div style={{ flex: 1, overflowY: 'auto', padding: '0 24px' }}>
                            <datalist id="menu-import-categories">{categoryNames.map((c) => <option key={c} value={c} />)}</datalist>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                                <thead style={{ position: 'sticky', top: 0, background: '#FAFAFA' }}>
                                    <tr style={{ textAlign: 'left', color: '#666', fontSize: 11 }}>
                                        <th style={cell}>
                                            <button aria-label={allOn ? 'Desmarcar todos' : 'Marcar todos'} onClick={() => setRows((rs) => rs.map((r) => ({ ...r, include: !allOn })))} style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#6200EE', padding: 0 }}>
                                                {allOn ? <CheckSquare size={18} /> : <Square size={18} />}
                                            </button>
                                        </th>
                                        <th style={cell}>PRODUTO</th>
                                        <th style={{ ...cell, width: 110 }}>PREÇO (R$)</th>
                                        <th style={{ ...cell, width: 220 }}>CATEGORIA</th>
                                        <th style={{ ...cell, width: 40 }} />
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.map((r) => {
                                        const bad = r.include && (!r.name.trim() || !r.category.trim() || !(toPrice(r.priceText) > 0));
                                        const dup = existingKeys.has(`${norm(r.category)}|${norm(r.name)}`);
                                        const repeated = r.include && (repeatCount.get(`${norm(r.category)}|${norm(r.name)}`) || 0) > 1;
                                        return (
                                            <tr key={r.key} data-testid="import-row" style={{ opacity: r.include ? 1 : 0.45, background: bad ? '#FFF5F5' : undefined }}>
                                                <td style={cell}><input type="checkbox" aria-label="Incluir" checked={r.include} onChange={(e) => update(r.key, { include: e.target.checked })} /></td>
                                                <td style={cell}>
                                                    <input aria-label="Nome" value={r.name} maxLength={120} onChange={(e) => update(r.key, { name: e.target.value })} style={{ ...field, borderColor: bad && !r.name.trim() ? '#E53935' : '#CCC' }} />
                                                    {dup && <div style={{ fontSize: 11, color: '#E65100', marginTop: 3 }}>Já cadastrado{updateExisting ? ': o preço será atualizado' : ': será ignorado'}</div>}
                                                    {repeated && <div style={{ fontSize: 11, color: '#E65100', marginTop: 3 }}>Nome repetido nesta categoria: mude o nome para cadastrar os dois</div>}
                                                </td>
                                                <td style={cell}><input aria-label="Preço" value={r.priceText} inputMode="decimal" onChange={(e) => update(r.key, { priceText: e.target.value })} style={{ ...field, borderColor: bad && !(toPrice(r.priceText) > 0) ? '#E53935' : '#CCC' }} /></td>
                                                <td style={cell}><input aria-label="Categoria" list="menu-import-categories" value={r.category} maxLength={60} onChange={(e) => update(r.key, { category: e.target.value })} style={{ ...field, borderColor: bad && !r.category.trim() ? '#E53935' : '#CCC' }} /></td>
                                                <td style={cell}><button aria-label="Remover linha" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#D32F2F' }}><Trash2 size={16} /></button></td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                        <div style={{ padding: '14px 24px', borderTop: '1px solid #EEE', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                            <label style={{ fontSize: 13, color: '#444', display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                                <input type="checkbox" checked={updateExisting} onChange={(e) => setUpdateExisting(e.target.checked)} /> Atualizar o preço dos produtos que já existem
                            </label>
                            <button onClick={handleImport} disabled={saving || !selected.length}
                                style={{ padding: '13px 22px', background: saving || !selected.length ? '#B39DDB' : '#6200EE', color: 'white', border: 'none', borderRadius: 8, fontWeight: 'bold', cursor: saving ? 'not-allowed' : 'pointer' }}>
                                {saving ? 'CADASTRANDO...' : `CADASTRAR ${selected.length} PRODUTO(S)`}
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};
