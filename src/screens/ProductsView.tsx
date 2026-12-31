import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Package, Search, Tag, DollarSign, Save, Layers, Printer, Edit2, X, FileUp } from 'lucide-react';
import { toast } from 'sonner';
import { getRestaurantId, getRidParam } from '../utils/auth';

import { API_URL } from '../config';
import { MenuImportModal } from '../components/MenuImportModal';

export const ProductsView = () => {
    const [activeTab, setActiveTab] = useState<'products' | 'categories'>('products');

    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 70px)', backgroundColor: '#F4F1F9', fontFamily: 'Figtree, sans-serif' }}>
            {/* Header Tabs */}
            <div style={{ backgroundColor: 'white', padding: '0 20px', borderBottom: '1px solid #DDD', display: 'flex', gap: '20px' }}>
                <TabButton label="Produtos" active={activeTab === 'products'} onClick={() => setActiveTab('products')} />
                <TabButton label="Categorias" active={activeTab === 'categories'} onClick={() => setActiveTab('categories')} />
            </div>

            {/* Content */}
            <div style={{ flex: 1, overflow: 'hidden' }}>
                {activeTab === 'products' ? <ProductsManager /> : <CategoriesManager />}
            </div>
        </div>
    );
};

const TabButton = ({ label, active, onClick }: any) => (
    <button
        onClick={onClick}
        style={{
            padding: '15px 0',
            background: 'transparent',
            border: 'none',
            borderBottom: active ? '3px solid #5B2A86' : '3px solid transparent',
            color: active ? '#5B2A86' : '#666',
            fontWeight: 'bold',
            cursor: 'pointer',
            fontSize: '14px'
        }}
    >
        {label}
    </button>
);

// --- GERENCIADOR DE PRODUTOS ---
const ProductsManager = () => {
    const [products, setProducts] = useState<any[]>([]);
    const [categories, setCategories] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);

    // Form
    const [name, setName] = useState('');
    const [price, setPrice] = useState('');
    const [cost, setCost] = useState('');
    const [code, setCode] = useState('');
    const [categoryId, setCategoryId] = useState('');
    const [searchTerm, setSearchTerm] = useState('');

    const [editingProductId, setEditingProductId] = useState<number | null>(null);
    const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<number | 'ALL'>('ALL');
    const [importOpen, setImportOpen] = useState(false);

    useEffect(() => { loadData(); }, []);

    const loadData = async () => {
        try {
            const rid = getRidParam();
            const [resProd, resCat] = await Promise.all([
                fetch(`${API_URL}/products${rid}`),
                fetch(`${API_URL}/categories${rid}`)
            ]);
            const dataProd = await resProd.json();
            const dataCat = await resCat.json();
            setProducts(dataProd || []);
            setCategories(dataCat || []);
            if (dataCat.length > 0 && !categoryId) setCategoryId(dataCat[0].id);
        } catch (error) {
            console.error("Erro ao carregar dados", error);
        }
    };

    const handleSave = async () => {
        if (!name || !price || !categoryId) return toast.warning("Preencha nome, preço e categoria!");

        setLoading(true);
        try {
            const restaurantId = getRestaurantId();
            const url = editingProductId ? `${API_URL}/products/${editingProductId}` : `${API_URL}/products`;
            const method = editingProductId ? 'PUT' : 'POST';

            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, price, cost, code, categoryId, restaurantId })
            });

            if (res.ok) {
                handleCancelEdit();
                await loadData();
                toast.success(editingProductId ? "Produto atualizado!" : "Produto salvo!");
            } else {
                toast.error("Erro ao salvar.");
            }
        } catch (e) {
            toast.error("Erro de conexão.");
        } finally {
            setLoading(false);
        }
    };

    const handleEditClick = (product: any) => {
        setEditingProductId(product.id);
        setName(product.name);
        setPrice(product.price.toString());
        setCost(product.cost ? product.cost.toString() : '');
        setCode(product.code || '');
        setCategoryId(product.categoryId);
    };

    const handleCancelEdit = () => {
        setEditingProductId(null);
        setName('');
        setPrice('');
        setCost('');
        setCode('');
        if (categories.length > 0) setCategoryId(categories[0].id);
    };

    const handleDelete = (id: number) => {
        toast.custom((t) => (
            <div style={{ padding: '16px', borderRadius: '8px', background: 'white', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', width: '100%' }}>
                <h4 style={{ margin: '0 0 8px 0', fontSize: '14px', fontWeight: 600, color: '#0F172A' }}>Confirmar exclusão?</h4>
                <p style={{ margin: '0 0 16px 0', fontSize: '13px', color: '#64748B' }}>Tem certeza que deseja apagar o produto?</p>
                <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                    <button
                        onClick={() => toast.dismiss(t)}
                        style={{ padding: '6px 12px', fontSize: '13px', borderRadius: '4px', border: '1px solid #E2E8F0', background: 'white', cursor: 'pointer' }}
                    >
                        Cancelar
                    </button>
                    <button
                        onClick={async () => {
                            toast.dismiss(t);
                            const loadingToast = toast.loading('Excluindo...');
                            try {
                                const res = await fetch(`${API_URL}/products/${id}`, { method: 'DELETE' });
                                if (!res.ok) throw new Error();
                                await loadData();
                                toast.success('Produto excluído', { id: loadingToast });
                            } catch (error) {
                                toast.error('Erro ao excluir', { id: loadingToast });
                            }
                        }}
                        style={{ padding: '6px 12px', fontSize: '13px', borderRadius: '4px', border: 'none', background: '#EF4444', color: 'white', cursor: 'pointer' }}
                    >
                        Excluir
                    </button>
                </div>
            </div>
        ));
    };

    const filteredProducts = products.filter(p => {
        const matchesSearch = p.name.toLowerCase().includes(searchTerm.toLowerCase()) || p.code?.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesCategory = selectedCategoryFilter === 'ALL' || p.categoryId === selectedCategoryFilter;
        return matchesSearch && matchesCategory;
    });

    return (
        <div style={{ display: 'flex', height: '100%' }}>
            {/* Form */}
            <div style={{ width: '350px', backgroundColor: 'white', padding: '30px', borderRight: '1px solid #DDD', overflowY: 'auto' }}>
                <h3 style={{ margin: '0 0 20px 0', color: '#333', display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Package color="#5B2A86" /> {editingProductId ? 'Editar Produto' : 'Novo Produto'}
                </h3>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                    <Input label="Código (Opcional)" value={code} onChange={setCode} placeholder="Ex: 001" />
                    <Input label="Nome do Produto" value={name} onChange={setName} placeholder="Ex: X-Bacon" />

                    <div style={{ display: 'flex', gap: '10px' }}>
                        <Input label="Custo (R$)" value={cost} onChange={setCost} type="number" placeholder="0.00" />
                        <Input label="Venda (R$)" value={price} onChange={setPrice} type="number" placeholder="0.00" />
                    </div>

                    <div>
                        <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#666' }}>CATEGORIA</label>
                        <select
                            value={categoryId} onChange={e => setCategoryId(e.target.value)}
                            style={{ width: '100%', padding: '12px', marginTop: 5, border: '1px solid #CCC', borderRadius: 6 }}
                        >
                            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                    </div>

                    <div style={{ padding: '15px', background: '#F5F5F5', borderRadius: 8, fontSize: '12px', color: '#666' }}>
                        <div>Margem: <strong>{price && cost ? (((parseFloat(price) - parseFloat(cost)) / parseFloat(price)) * 100).toFixed(0) : 0}%</strong></div>
                        <div>Lucro: <strong>R$ {price && cost ? (parseFloat(price) - parseFloat(cost)).toFixed(2) : '0.00'}</strong></div>
                    </div>

                    {editingProductId ? (
                        <div style={{ display: 'flex', gap: '10px', marginTop: 10 }}>
                            <button
                                onClick={handleCancelEdit} disabled={loading}
                                style={{ flex: 1, padding: '15px', backgroundColor: '#E0E0E0', color: '#555', border: 'none', borderRadius: 8, fontWeight: 'bold', cursor: loading ? 'not-allowed' : 'pointer' }}
                            >
                                CANCELAR
                            </button>
                            <button
                                onClick={handleSave} disabled={loading}
                                style={{ flex: 1, padding: '15px', backgroundColor: loading ? '#C6AEDF' : '#5B2A86', color: 'white', border: 'none', borderRadius: 8, fontWeight: 'bold', cursor: loading ? 'not-allowed' : 'pointer' }}
                            >
                                {loading ? 'SALVANDO...' : 'ATUALIZAR'}
                            </button>
                        </div>
                    ) : (
                        <button
                            onClick={handleSave} disabled={loading}
                            style={{ padding: '15px', backgroundColor: loading ? '#C6AEDF' : '#5B2A86', color: 'white', border: 'none', borderRadius: 8, fontWeight: 'bold', cursor: loading ? 'not-allowed' : 'pointer', marginTop: 10 }}
                        >
                            {loading ? 'SALVANDO...' : 'CADASTRAR PRODUTO'}
                        </button>
                    )}
                </div>
            </div>

            {/* List */}
            <div style={{ flex: 1, padding: '30px', overflowY: 'auto' }}>
                <div style={{ marginBottom: '20px', display: 'flex', justifyContent: 'space-between' }}>
                    <h2 style={{ margin: 0 }}>Lista de Produtos</h2>
                    <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                    <button
                        onClick={() => setImportOpen(true)}
                        style={{ padding: '10px 16px', borderRadius: 20, border: '1px solid #5B2A86', background: 'white', color: '#5B2A86', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap' }}
                    >
                        <FileUp size={16} /> Importar cardápio (PDF)
                    </button>
                    <div style={{ position: 'relative' }}>
                        <Search size={18} style={{ position: 'absolute', left: 10, top: 10, color: '#999' }} />
                        <input
                            value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
                            placeholder="Buscar..."
                            style={{ padding: '10px 10px 10px 35px', borderRadius: 20, border: '1px solid #DDD', width: '300px' }}
                        />
                    </div>
                    </div>
                </div>

                {/* Categories Filter Bar */}
                <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', overflowX: 'auto', paddingBottom: '10px' }}>
                    <button
                        onClick={() => setSelectedCategoryFilter('ALL')}
                        style={{
                            padding: '8px 16px',
                            borderRadius: '20px',
                            border: 'none',
                            fontWeight: 'bold',
                            cursor: 'pointer',
                            backgroundColor: selectedCategoryFilter === 'ALL' ? '#5B2A86' : '#E0E0E0',
                            color: selectedCategoryFilter === 'ALL' ? 'white' : '#555',
                            whiteSpace: 'nowrap'
                        }}
                    >
                        Todas
                    </button>
                    {categories.map(c => (
                        <button
                            key={c.id}
                            onClick={() => setSelectedCategoryFilter(c.id)}
                            style={{
                                padding: '8px 16px',
                                borderRadius: '20px',
                                border: 'none',
                                fontWeight: 'bold',
                                cursor: 'pointer',
                                backgroundColor: selectedCategoryFilter === c.id ? '#5B2A86' : '#E0E0E0',
                                color: selectedCategoryFilter === c.id ? 'white' : '#555',
                                whiteSpace: 'nowrap'
                            }}
                        >
                            {c.name}
                        </button>
                    ))}
                </div>

                <table style={{ width: '100%', borderCollapse: 'collapse', backgroundColor: 'white', borderRadius: 8, overflow: 'hidden' }}>
                    <thead style={{ background: '#FAFAFA', borderBottom: '1px solid #EEE' }}>
                        <tr style={{ textAlign: 'left', color: '#666', fontSize: '12px' }}>
                            <th style={{ padding: 15 }}>CÓD</th>
                            <th style={{ padding: 15 }}>PRODUTO</th>
                            <th style={{ padding: 15 }}>CATEGORIA</th>
                            <th style={{ padding: 15 }}>CUSTO</th>
                            <th style={{ padding: 15 }}>VENDA</th>
                            <th style={{ padding: 15 }}>LUCRO</th>
                            <th style={{ padding: 15 }}>AÇÃO</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredProducts.map(p => (
                            <tr key={p.id} style={{ borderBottom: '1px solid #EEE' }}>
                                <td style={{ padding: 15, color: '#888' }}>{p.code || '-'}</td>
                                <td style={{ padding: 15, fontWeight: 'bold' }}>{p.name}</td>
                                <td style={{ padding: 15 }}><span style={{ background: '#E3F2FD', color: '#1565C0', padding: '4px 8px', borderRadius: 4, fontSize: '11px' }}>{p.category?.name}</span></td>
                                <td style={{ padding: 15, color: '#666' }}>R$ {p.cost?.toFixed(2)}</td>
                                <td style={{ padding: 15, color: '#4CAF50', fontWeight: 'bold' }}>R$ {p.price.toFixed(2)}</td>
                                <td style={{ padding: 15 }}>R$ {(p.price - (p.cost || 0)).toFixed(2)}</td>
                                <td style={{ padding: 15 }}>
                                    <div style={{ display: 'flex', gap: '10px' }}>
                                        <button onClick={() => handleEditClick(p)} style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#1976D2' }}><Edit2 size={18} /></button>
                                        <button onClick={() => handleDelete(p.id)} style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#D32F2F' }}><Trash2 size={18} /></button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {importOpen && <MenuImportModal categories={categories} existing={products} onClose={() => setImportOpen(false)} onImported={loadData} />}
        </div>
    );
};

// --- GERENCIADOR DE CATEGORIAS ---
const CategoriesManager = () => {
    const [categories, setCategories] = useState<any[]>([]);
    const [name, setName] = useState('');
    const [kitchen, setKitchen] = useState('Cozinha Principal');
    const [loading, setLoading] = useState(false);

    useEffect(() => { load(); }, []);

    const load = async () => {
        try {
            const rid = getRidParam();
            const res = await fetch(`${API_URL}/categories${rid}`);
            setCategories(await res.json());
        } catch (error) {
            console.error("Erro ao carregar categorias", error);
        }
    };

    const handleSave = async () => {
        if (!name) return toast.warning("Nome obrigatório");

        setLoading(true);
        try {
            const restaurantId = getRestaurantId();
            const res = await fetch(`${API_URL}/categories`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, kitchen, restaurantId })
            });

            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.error || 'Erro ao salvar');
            }

            setName('');
            await load(); // Aguarda carregar as categorias antes de dar o alerta
            toast.success("Categoria salva com sucesso!");
        } catch (error: any) {
            console.error("Erro completo:", error);
            toast.error(`Erro ao salvar categoria: ${error.message}`);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = (id: number) => {
        toast.custom((t) => (
            <div style={{ padding: '16px', borderRadius: '8px', background: 'white', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', width: '100%' }}>
                <h4 style={{ margin: '0 0 8px 0', fontSize: '14px', fontWeight: 600, color: '#0F172A' }}>Confirmar exclusão?</h4>
                <p style={{ margin: '0 0 16px 0', fontSize: '13px', color: '#64748B' }}>Tem certeza que deseja apagar a categoria?</p>
                <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                    <button
                        onClick={() => toast.dismiss(t)}
                        style={{ padding: '6px 12px', fontSize: '13px', borderRadius: '4px', border: '1px solid #E2E8F0', background: 'white', cursor: 'pointer' }}
                    >
                        Cancelar
                    </button>
                    <button
                        onClick={async () => {
                            toast.dismiss(t);
                            const loadingToast = toast.loading('Excluindo...');
                            try {
                                const res = await fetch(`${API_URL}/categories/${id}`, { method: 'DELETE' });
                                if (!res.ok) throw new Error();
                                await load();
                                toast.success('Categoria excluída', { id: loadingToast });
                            } catch (error) {
                                toast.error('Erro ao excluir', { id: loadingToast });
                            }
                        }}
                        style={{ padding: '6px 12px', fontSize: '13px', borderRadius: '4px', border: 'none', background: '#EF4444', color: 'white', cursor: 'pointer' }}
                    >
                        Excluir
                    </button>
                </div>
            </div>
        ));
    };

    return (
        <div style={{ display: 'flex', height: '100%' }}>
            <div style={{ width: '350px', backgroundColor: 'white', padding: '30px', borderRight: '1px solid #DDD' }}>
                <h3 style={{ margin: '0 0 20px 0', color: '#333', display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Layers color="#5B2A86" /> Nova Categoria
                </h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                    <Input label="Nome da Categoria" value={name} onChange={setName} placeholder="Ex: Bebidas" />

                    <div>
                        <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#666' }}>DESTINO DE IMPRESSÃO</label>
                        <div style={{ display: 'flex', alignItems: 'center', marginTop: 5, border: '1px solid #CCC', borderRadius: 6, padding: '0 10px' }}>
                            <Printer size={16} color="#666" />
                            <select
                                value={kitchen} onChange={e => setKitchen(e.target.value)}
                                style={{ width: '100%', padding: '12px', border: 'none', background: 'transparent' }}
                            >
                                <option>Cozinha Principal</option>
                                <option>Bar / Copa</option>
                                <option>Churrasqueira</option>
                                <option>Sem Impressão</option>
                            </select>
                        </div>
                    </div>

                    <button
                        onClick={handleSave}
                        disabled={loading}
                        style={{ padding: '15px', backgroundColor: loading ? '#C6AEDF' : '#5B2A86', color: 'white', border: 'none', borderRadius: 8, fontWeight: 'bold', cursor: loading ? 'not-allowed' : 'pointer', marginTop: 10 }}
                    >
                        {loading ? 'SALVANDO...' : 'SALVAR CATEGORIA'}
                    </button>
                </div>
            </div>

            <div style={{ flex: 1, padding: '30px', overflowY: 'auto' }}>
                <h2 style={{ marginTop: 0 }}>Categorias Cadastradas</h2>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '20px' }}>
                    {categories.map(c => (
                        <div key={c.id} style={{ background: 'white', padding: '20px', borderRadius: 8, boxShadow: '0 2px 5px rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div>
                                <div style={{ fontWeight: 'bold', fontSize: '16px' }}>{c.name}</div>
                                <div style={{ fontSize: '12px', color: '#888', marginTop: 5 }}>🖨️ {c.kitchen || 'Sem impressão'}</div>
                                <div style={{ fontSize: '12px', color: '#5B2A86', marginTop: 5 }}>{c._count?.products || 0} produtos</div>
                            </div>
                            <button onClick={() => handleDelete(c.id)} style={{ border: 'none', background: '#FFEBEE', color: '#D32F2F', borderRadius: 4, padding: 8, cursor: 'pointer' }}><Trash2 size={16} /></button>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

const Input = ({ label, value, onChange, placeholder, type = 'text' }: any) => (
    <div style={{ paddingBottom: '5px' }}>
        <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#666' }}>{label.toUpperCase()}</label>
        <input
            type={type}
            value={value}
            onChange={e => onChange(e.target.value)}
            placeholder={placeholder}
            style={{ width: '100%', padding: '12px', marginTop: 5, border: '1px solid #CCC', borderRadius: 6, outline: 'none' }}
        />
    </div>
);
