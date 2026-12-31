import { useState } from 'react';
import { Search } from 'lucide-react';
import { Modal, Notice, Tabs, brl } from './ui';

const plain = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Cardápio para lançar itens na mesa. Continua aberto para escolher vários. */
export const ProductPicker = ({ table, products, added, onPick, onClose }: { table: number; products: any[]; added: number; onPick: (product: any) => void; onClose: () => void }) => {
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState('');
    const categories = [...new Set(products.map((p) => p.category?.name || 'Geral'))];
    const term = plain(search.trim());
    // Buscando, procura no cardápio todo, não só na categoria aberta.
    const list = products.filter((p) => term ? plain(p.name).includes(term) || (p.code && plain(p.code) === term) : !category || (p.category?.name || 'Geral') === category);

    return (
        <Modal
            title={`Cardápio, mesa ${table}`} onClose={onClose} width={980}
            footer={<button type="button" className="sv-btn" onClick={onClose}>{added ? `Ver pedido (${added} ${added === 1 ? 'item novo' : 'itens novos'})` : 'Voltar para a mesa'}</button>}
        >
            <div className="sv-search" style={{ marginBottom: 14 }}>
                <Search size={20} />
                <input
                    autoFocus className="sv-input" type="search" aria-label="Buscar produto" placeholder="Buscar pelo nome ou código" value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (list.length === 1) onPick(list[0]); } }}
                />
            </div>
            {!term && categories.length > 1 && (
                <div style={{ marginBottom: 14 }}>
                    <Tabs label="Categoria" value={category} onChange={setCategory} options={[{ id: '', label: 'Tudo' }, ...categories.map((c) => ({ id: c, label: c }))]} />
                </div>
            )}
            <div style={{ minHeight: 320 }}>
                {list.length === 0 ? <Notice>{products.length ? 'Nenhum produto com esse nome.' : 'O cardápio está vazio. Cadastre em Produtos.'}</Notice> : (
                    <div className="sv-pick">
                        {list.map((p) => <button key={p.id} type="button" onClick={() => onPick(p)}>{p.name}<span>{brl(p.price)}</span></button>)}
                    </div>
                )}
            </div>
        </Modal>
    );
};
