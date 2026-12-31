import React, { useState } from 'react';
import { Pencil, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { MenuImportModal } from '../components/MenuImportModal';
import { Field, Modal, MoneyInput, Notice, Page, Tabs, brl } from '../components/ui';
import { api, useLoad } from '../lib/api';
import { useAlertStore } from '../store/useAlertStore';

const plain = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export const ProductsView = () => {
    const [tab, setTab] = useState<'products' | 'categories'>('products');
    const { data, error, reload } = useLoad(async () => {
        const [products, categories] = await Promise.all([api<any[]>('/products'), api<any[]>('/categories')]);
        return { products, categories };
    });
    const [editing, setEditing] = useState<any>(null); // {} = novo
    const [newCategory, setNewCategory] = useState(false);
    const [importing, setImporting] = useState(false);
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState('');
    const { showConfirm } = useAlertStore();

    const products = data?.products ?? [], categories = data?.categories ?? [];
    const term = plain(search.trim());
    const list = products.filter((p) => (!term || plain(p.name).includes(term) || plain(p.code || '').includes(term)) && (!category || String(p.categoryId) === category));

    const remove = (path: string, name: string) => showConfirm(`${name} sai do cardápio. As vendas já feitas não mudam.`, async () => {
        try {
            await api(path, 'DELETE');
            toast.success(`${name} excluído.`);
            reload();
        } catch (e) {
            toast.error((e as Error).message);
        }
    }, `Excluir ${name}?`);

    return (
        <Page
            title="Produtos"
            note={data ? `${products.length} ${products.length === 1 ? 'produto' : 'produtos'} em ${categories.length} ${categories.length === 1 ? 'categoria' : 'categorias'}.` : undefined}
            actions={tab === 'products' ? (
                <>
                    <button type="button" className="sv-btn plain" onClick={() => setImporting(true)}>Importar cardápio em PDF</button>
                    <button type="button" className="sv-btn" disabled={!data} onClick={() => categories.length ? setEditing({}) : (toast.info('Crie uma categoria primeiro.'), setTab('categories'), setNewCategory(true))}>Novo produto</button>
                </>
            ) : <button type="button" className="sv-btn" onClick={() => setNewCategory(true)}>Nova categoria</button>}
        >
            <div className="sv-actions" style={{ marginBottom: 20 }}>
                <Tabs label="O que ver" value={tab} onChange={setTab} options={[{ id: 'products', label: 'Produtos' }, { id: 'categories', label: 'Categorias' }]} />
                {tab === 'products' && (
                    <>
                        <div className="sv-search" style={{ flex: '1 1 240px', maxWidth: 380 }}>
                            <Search size={20} /><input type="search" className="sv-input" aria-label="Buscar produto" placeholder="Buscar pelo nome ou código" value={search} onChange={(e) => setSearch(e.target.value)} />
                        </div>
                        <select className="sv-input" aria-label="Categoria" style={{ width: 'auto' }} value={category} onChange={(e) => setCategory(e.target.value)}>
                            <option value="">Todas as categorias</option>
                            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                    </>
                )}
            </div>

            {!data ? <div className="sv-card"><Notice error={error} onRetry={reload}>Carregando o cardápio...</Notice></div> : tab === 'products' ? (
                <div className="sv-card flush">
                    {list.length === 0 ? <Notice>{products.length ? 'Nenhum produto com essa busca.' : 'O cardápio está vazio. Cadastre um produto ou importe o cardápio em PDF.'}</Notice> : (
                        <table className="sv-table">
                            <thead><tr><th>Produto</th><th>Categoria</th><th>Código</th><th className="num">Custo</th><th className="num">Venda</th><th className="num">Lucro</th><th /></tr></thead>
                            <tbody>
                                {list.map((p) => (
                                    <tr key={p.id}>
                                        <td><strong>{p.name}</strong></td>
                                        <td><span className="sv-tag quiet">{p.category?.name || 'Sem categoria'}</span></td>
                                        <td className="sv-muted">{p.code || '-'}</td>
                                        <td className="num sv-muted">{p.cost ? brl(p.cost) : '-'}</td>
                                        <td className="num"><strong>{brl(p.price)}</strong></td>
                                        <td className={`num ${p.cost && p.price < p.cost ? 'sv-minus' : 'sv-plus'}`}>{p.cost ? brl(p.price - p.cost) : '-'}</td>
                                        <td className="num">
                                            <button type="button" className="sv-icon" aria-label={`Editar ${p.name}`} title="Editar" onClick={() => setEditing(p)}><Pencil size={18} /></button>
                                            <button type="button" className="sv-icon danger" aria-label={`Excluir ${p.name}`} title="Excluir" onClick={() => remove(`/products/${p.id}`, p.name)}><Trash2 size={18} /></button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            ) : (
                <div className="sv-card flush" style={{ maxWidth: 720 }}>
                    {categories.length === 0 ? <Notice>Nenhuma categoria. Crie as do seu cardápio, como Pratos e Bebidas.</Notice> : (
                        <table className="sv-table">
                            <thead><tr><th>Categoria</th><th className="num">Produtos</th><th /></tr></thead>
                            <tbody>
                                {categories.map((c) => (
                                    <tr key={c.id}>
                                        <td><strong>{c.name}</strong></td>
                                        <td className="num">{c._count?.products || 0}</td>
                                        <td className="num"><button type="button" className="sv-icon danger" aria-label={`Excluir ${c.name}`} title="Excluir" onClick={() => remove(`/categories/${c.id}`, c.name)}><Trash2 size={18} /></button></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            )}

            {editing && <ProductForm product={editing} categories={categories} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
            {newCategory && <CategoryForm onClose={() => setNewCategory(false)} onSaved={() => { setNewCategory(false); reload(); }} />}
            {importing && <MenuImportModal categories={categories} existing={products} onClose={() => setImporting(false)} onImported={reload} />}
        </Page>
    );
};

const ProductForm = ({ product, categories, onClose, onSaved }: { product: any; categories: any[]; onClose: () => void; onSaved: () => void }) => {
    const [form, setForm] = useState({ name: product.name || '', price: product.price || 0, cost: product.cost || 0, code: product.code || '', categoryId: product.categoryId || categories[0].id });
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const set = (patch: Partial<typeof form>) => { setForm({ ...form, ...patch }); setError(''); };
    const profit = form.price - form.cost;

    const save = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.price) return setError('Informe o preço de venda.');
        setSaving(true);
        try {
            await api(product.id ? `/products/${product.id}` : '/products', product.id ? 'PUT' : 'POST', { ...form, name: form.name.trim() });
            toast.success(product.id ? 'Produto atualizado.' : `${form.name.trim()} entrou no cardápio.`);
            onSaved();
        } catch (err) {
            setError((err as Error).message);
            setSaving(false);
        }
    };

    return (
        <Modal title={product.id ? 'Editar produto' : 'Novo produto'} onClose={onClose} width={500}>
            <form className="sv-form" onSubmit={save}>
                <Field label="Nome"><input autoFocus required maxLength={120} className="sv-input" value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="Ex.: Caldeirada de tambaqui" /></Field>
                <div className="two">
                    <Field label="Preço de venda"><MoneyInput value={form.price} onChange={(price) => set({ price })} /></Field>
                    <Field label="Custo (opcional)"><MoneyInput value={form.cost} onChange={(cost) => set({ cost })} /></Field>
                </div>
                {form.cost > 0 && form.price > 0 && (
                    <p className={profit < 0 ? 'sv-minus' : 'sv-plus'} style={{ fontWeight: 600 }}>{profit < 0 ? `Prejuízo de ${brl(-profit)} por unidade.` : `Lucro de ${brl(profit)} por unidade (${Math.round((profit / form.price) * 100)}%).`}</p>
                )}
                <div className="two">
                    <Field label="Categoria"><select className="sv-input" value={form.categoryId} onChange={(e) => set({ categoryId: Number(e.target.value) })}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
                    <Field label="Código (opcional)"><input className="sv-input" maxLength={40} value={form.code} onChange={(e) => set({ code: e.target.value })} placeholder="Ex.: 12" /></Field>
                </div>
                {error && <p role="alert" style={{ color: '#C62828', fontWeight: 600 }}>{error}</p>}
                <button type="submit" className="sv-btn big wide" disabled={saving}>{saving ? 'Salvando...' : 'Salvar produto'}</button>
            </form>
        </Modal>
    );
};

const CategoryForm = ({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) => {
    const [name, setName] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const save = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            await api('/categories', 'POST', { name: name.trim(), kitchen: 'Cozinha Principal' });
            toast.success(`Categoria ${name.trim()} criada.`);
            onSaved();
        } catch (err) {
            setError((err as Error).message);
            setSaving(false);
        }
    };
    return (
        <Modal title="Nova categoria" onClose={onClose} width={420}>
            <form className="sv-form" onSubmit={save}>
                <Field label="Nome" error={error}><input autoFocus required maxLength={60} className="sv-input" value={name} onChange={(e) => { setName(e.target.value); setError(''); }} placeholder="Ex.: Bebidas" /></Field>
                <button type="submit" className="sv-btn big wide" disabled={saving}>{saving ? 'Salvando...' : 'Salvar categoria'}</button>
            </form>
        </Modal>
    );
};
