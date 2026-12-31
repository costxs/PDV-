import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { API_URL } from '../config';

const LEAF = '16px 4px 16px 4px';
const money = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
/** Aceita 12,50, 12.50 e 1.200,50. */
const toNumber = (value: string) => {
    const thousands = value.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(value);
    return Number((thousands ? value.replace(/\./g, '') : value).replace(',', '.')) || 0;
};

export type TableAction = 'transfer' | 'merge' | 'discount';

interface Props {
    action: TableAction;
    table: number;
    tables: { id: number; zone: string }[];
    /** Mesas com pedido aberto e o total de cada uma. */
    busy: Map<number, number>;
    order: { total: number; discount?: number; discountReason?: string | null; paidCash?: number; paidPix?: number; paidCard?: number };
    onClose: () => void;
    /** `target` é a mesa para onde a conta foi. */
    onDone: (message: string, target?: number) => void;
}

const send = async (path: string, body: object) => {
    try {
        const res = await fetch(`${API_URL}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        if (res.ok) return null;
        const data = await res.json().catch(() => null);
        return (data?.error as string) || 'Não foi possível concluir.';
    } catch {
        return 'Sem conexão com o servidor. Nada foi alterado.';
    }
};

export const TableActionModal = ({ action, table, tables, busy, order, onClose, onDone }: Props) => {
    const [target, setTarget] = useState<number | null>(null);
    const [mode, setMode] = useState<'money' | 'percent'>('money');
    const [value, setValue] = useState(order.discount ? order.discount.toFixed(2).replace('.', ',') : '');
    const [reason, setReason] = useState(order.discountReason ?? '');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const panel = useRef<HTMLDivElement>(null);

    useEffect(() => {
        panel.current?.focus();
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    const run = async (path: string, body: object, message: string, goTo?: number) => {
        setSaving(true);
        const failure = await send(path, body);
        setSaving(false);
        if (failure) setError(failure);
        else onDone(message, goTo);
    };

    const gross = order.total + (order.discount ?? 0);
    const paid = (order.paidCash ?? 0) + (order.paidPix ?? 0) + (order.paidCard ?? 0);
    const discount = Math.round((mode === 'percent' ? gross * toNumber(value) / 100 : toNumber(value)) * 100) / 100;
    const tooMuch = discount > gross - paid + 0.001;

    const titles = { transfer: `Transferir a mesa ${table}`, merge: `Juntar a mesa ${table}`, discount: `Desconto na mesa ${table}` };
    const options = tables.filter((t) => t.id !== table && busy.has(t.id) === (action === 'merge'));
    const zones = [...new Set(options.map((t) => t.zone))];

    const confirmStyle = (enabled: boolean): React.CSSProperties => ({
        flex: 1, height: '50px', border: 'none', borderRadius: LEAF, backgroundColor: enabled ? '#5B2A86' : '#DDD3E8',
        color: enabled ? 'white' : '#5F5170', fontSize: '16px', fontWeight: 700, cursor: enabled ? 'pointer' : 'not-allowed',
    });

    return (
        <div onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }} style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(42, 20, 64, 0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '20px' }}>
            <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={titles[action]} style={{ width: '100%', maxWidth: '560px', maxHeight: '88vh', display: 'flex', flexDirection: 'column', backgroundColor: 'white', borderRadius: '32px 8px 32px 8px', overflow: 'hidden', color: '#2A1440', outline: 'none' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '24px 28px 8px' }}>
                    <h2 style={{ margin: 0, fontSize: '30px', lineHeight: 1.1, color: '#5B2A86' }}>{titles[action]}</h2>
                    <button type="button" onClick={onClose} aria-label="Fechar" style={{ width: '40px', height: '40px', border: 'none', background: 'none', cursor: 'pointer', color: '#4A3560' }}><X size={24} /></button>
                </div>

                <div style={{ padding: '4px 28px 20px', overflowY: 'auto' }}>
                    {action === 'discount' ? (
                        <>
                            <div style={{ display: 'flex', gap: '10px', margin: '12px 0' }}>
                                {([['money', 'Em reais'], ['percent', 'Em porcentagem']] as const).map(([id, label]) => (
                                    <button key={id} type="button" aria-pressed={mode === id} onClick={() => { if (mode !== id) { setMode(id); setValue(''); setError(''); } }} style={{ height: '42px', padding: '0 16px', borderRadius: '14px 4px 14px 4px', border: `1px solid ${mode === id ? '#5B2A86' : '#8D7BA3'}`, backgroundColor: mode === id ? '#E0D3F0' : 'white', color: '#2A1440', fontSize: '15px', fontWeight: 600, cursor: 'pointer' }}>{label}</button>
                                ))}
                            </div>
                            <label style={{ display: 'block', fontSize: '14px', fontWeight: 600, color: '#4A3560' }}>
                                {mode === 'money' ? 'Valor do desconto (R$)' : 'Desconto (%)'}
                                <input autoFocus inputMode="decimal" value={value} onChange={(e) => { setValue(e.target.value.replace(/[^\d.,]/g, '')); setError(''); }} placeholder={mode === 'money' ? '0,00' : '10'} style={{ display: 'block', width: '100%', marginTop: '6px', padding: '13px 14px', border: '1px solid #8D7BA3', borderRadius: LEAF, fontSize: '22px', fontWeight: 700, color: '#2A1440', boxSizing: 'border-box' }} />
                            </label>
                            <label style={{ display: 'block', marginTop: '14px', fontSize: '14px', fontWeight: 600, color: '#4A3560' }}>
                                Motivo (opcional)
                                <input value={reason} maxLength={140} onChange={(e) => setReason(e.target.value)} style={{ display: 'block', width: '100%', marginTop: '6px', padding: '13px 14px', border: '1px solid #8D7BA3', borderRadius: LEAF, fontSize: '16px', color: '#2A1440', boxSizing: 'border-box' }} />
                            </label>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '18px', fontSize: '16px' }}>
                                <span>{money(gross)} menos {money(discount)}</span>
                                <strong style={{ fontSize: '26px' }}>{money(Math.max(0, gross - discount))}</strong>
                            </div>
                            <p style={{ margin: '8px 0 0', fontSize: '14px', color: tooMuch ? '#C62828' : '#5F5170' }}>
                                {tooMuch ? `O desconto pode ser de até ${money(gross - paid)}.` : 'O valor fica fixo: se entrarem mais itens, o desconto não muda.'}
                            </p>
                        </>
                    ) : (
                        <>
                            <p style={{ margin: '4px 0 14px', fontSize: '15px', color: '#4A3560' }}>
                                {action === 'transfer' ? 'Escolha a mesa livre para onde o pedido vai.' : 'Escolha a mesa que vai ficar com as duas contas.'}
                            </p>
                            {options.length === 0 && <p style={{ fontSize: '16px', fontWeight: 600 }}>{action === 'transfer' ? 'Não há mesa livre.' : 'Não há outra mesa ocupada.'}</p>}
                            {zones.map((zone) => (
                                <div key={zone} style={{ marginBottom: '16px' }}>
                                    <h3 style={{ margin: '0 0 8px', fontSize: '16px', color: '#4A3560' }}>{zone}</h3>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(76px, 1fr))', gap: '8px' }}>
                                        {options.filter((t) => t.zone === zone).map((t) => {
                                            const chosen = target === t.id;
                                            return (
                                                <button key={t.id} type="button" aria-pressed={chosen} aria-label={`Mesa ${t.id}`} onClick={() => { setTarget(t.id); setError(''); }} style={{ minHeight: '56px', padding: '6px', borderRadius: LEAF, border: `2px solid ${chosen ? '#5B2A86' : '#DDD3E8'}`, backgroundColor: chosen ? '#5B2A86' : 'white', color: chosen ? 'white' : '#2A1440', cursor: 'pointer' }}>
                                                    <span style={{ display: 'block', fontSize: '20px', fontWeight: 700 }}>{t.id}</span>
                                                    {action === 'merge' && <span style={{ fontSize: '13px' }}>{money(busy.get(t.id) ?? 0)}</span>}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            ))}
                        </>
                    )}
                </div>

                <div style={{ padding: '16px 28px 24px', borderTop: '1px solid #DDD3E8' }}>
                    {error && <p role="alert" style={{ margin: '0 0 12px', color: '#C62828', fontSize: '15px', fontWeight: 600 }}>{error}</p>}
                    <div style={{ display: 'flex', gap: '12px' }}>
                        {action === 'discount' ? (
                            <>
                                {!!order.discount && (
                                    <button type="button" disabled={saving} onClick={() => run('/orders/discount', { tableNum: table, amount: 0 }, `Desconto da mesa ${table} retirado.`)} style={{ flex: 1, height: '50px', borderRadius: LEAF, border: '1px solid #C62828', backgroundColor: 'white', color: '#C62828', fontSize: '16px', fontWeight: 700, cursor: 'pointer' }}>Retirar desconto</button>
                                )}
                                <button type="button" disabled={saving || discount <= 0 || tooMuch} onClick={() => run('/orders/discount', { tableNum: table, amount: discount, reason: reason.trim() || undefined }, `Desconto de ${money(discount)} na mesa ${table}.`)} style={confirmStyle(!saving && discount > 0 && !tooMuch)}>Aplicar desconto</button>
                            </>
                        ) : (
                            <button
                                type="button" disabled={saving || !target}
                                onClick={() => target && run('/orders/transfer', { fromTable: table, toTable: target, merge: action === 'merge' }, action === 'merge' ? `Mesas ${table} e ${target} juntas na mesa ${target}.` : `Pedido da mesa ${table} agora está na mesa ${target}.`, target)}
                                style={confirmStyle(!saving && !!target)}
                            >
                                {!target ? 'Escolha a mesa' : action === 'merge' ? `Juntar na mesa ${target}` : `Transferir para a mesa ${target}`}
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
