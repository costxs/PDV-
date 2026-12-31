import { useState } from 'react';
import { api, useLoad } from '../lib/api';
import { Modal, MoneyInput, brl } from './ui';

type Kind = 'CASH' | 'PIX' | 'CARD' | 'OTHER';
interface Method { id: number; name: string; type: Kind }
interface Bill { total: number; discount: number; alreadyPaid: number; alreadyPaidTip: number; items: any[] }

const BASE: Method[] = [{ id: -1, name: 'Dinheiro', type: 'CASH' }, { id: -2, name: 'Pix', type: 'PIX' }, { id: -3, name: 'Cartão', type: 'CARD' }];
const cents = (value: number) => Math.round(value * 100);

/** Formas cadastradas em Ajustes. As três básicas entram quando não há nenhuma do mesmo tipo. */
const loadMethods = async () => {
    const saved = (await api<(Method & { active: boolean })[]>('/payments')).filter((m) => m.active);
    return [...BASE.filter((b) => !saved.some((m) => m.type === b.type)), ...saved];
};

export const CloseTableModal = ({ tableNum, order, onClose, onConfirm }: { tableNum: number; order: Bill; onClose: () => void; onConfirm: (payment: any) => Promise<void> }) => {
    const { data: loaded } = useLoad<Method[]>(loadMethods);
    const methods = loaded ?? BASE;
    // O total já vem com o desconto da mesa. Do que foi pago em partes pelo garçom, só o que falta é cobrado.
    const due = Math.max(0, order.total - order.alreadyPaid);
    const [tip, setTip] = useState(() => cents(Math.max(0, order.total * 0.1 - order.alreadyPaidTip)) / 100);
    const [values, setValues] = useState<Record<number, number>>({});
    const [saving, setSaving] = useState(false);

    const total = due + tip;
    const paid = methods.reduce((sum, m) => sum + (values[m.id] || 0), 0);
    const missing = (cents(total) - cents(paid)) / 100;
    const cash = methods.reduce((sum, m) => sum + (m.type === 'CASH' ? values[m.id] || 0 : 0), 0);
    // Troco só sai de dinheiro: cartão e Pix acima da conta são erro de digitação.
    const overpaid = missing < 0 && cents(-missing) > cents(cash);
    const ready = missing <= 0 && !overpaid && !saving;

    const finish = async () => {
        const sum = (kinds: Kind[]) => cents(methods.reduce((acc, m) => acc + (kinds.includes(m.type) ? values[m.id] || 0 : 0), 0)) / 100;
        setSaving(true);
        // Vale e outros entram junto com cartão: o caixa tem dinheiro, Pix e cartão.
        await onConfirm({ paidCash: sum(['CASH']), paidPix: sum(['PIX']), paidCard: sum(['CARD', 'OTHER']), change: Math.max(0, -missing), tip });
        setSaving(false);
    };

    const line = (label: string, value: string, look = '') => <div><span>{label}</span><strong className={look}>{value}</strong></div>;
    return (
        <Modal
            title={`Fechar a mesa ${tableNum}`} onClose={onClose} width={860}
            footer={<>
                <button type="button" className="sv-btn plain" onClick={onClose}>Voltar</button>
                <button type="button" className="sv-btn" disabled={!ready} onClick={finish}>{saving ? 'Fechando...' : 'Receber e fechar a mesa'}</button>
            </>}
        >
            <div className="sv-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 32 }}>
                <section>
                    <h3 style={{ fontSize: 20 }}>Conta</h3>
                    <div className="sv-rows" style={{ maxHeight: 250, overflowY: 'auto' }}>
                        {order.items.map((item, i) => (
                            <div key={item.orderItemId ?? i}><span><b style={{ color: '#5B2A86' }}>{item.quantity}x</b> {item.name}</span><span style={{ whiteSpace: 'nowrap' }}>{brl(item.price * item.quantity)}</span></div>
                        ))}
                    </div>
                    <div className="sv-rows" style={{ borderTop: '2px solid #2A1440' }}>
                        {line('Produtos', brl(order.total + order.discount))}
                        {order.discount > 0 && line('Desconto', `- ${brl(order.discount)}`, 'sv-plus')}
                        {order.alreadyPaid > 0 && line('Já pago', `- ${brl(order.alreadyPaid)}`, 'sv-plus')}
                        <label><span>Gorjeta (10% sugerido)</span><MoneyInput aria-label="Gorjeta" value={tip} onChange={setTip} style={{ width: 140, textAlign: 'right' }} /></label>
                    </div>
                    <div className="sv-total" style={{ marginTop: 6 }}><span>A receber</span><strong>{brl(total)}</strong></div>
                </section>
                <section>
                    <h3 style={{ fontSize: 20, marginBottom: 10 }}>Pagamento</h3>
                    <div className="sv-form" style={{ gap: 10 }}>
                        {methods.map((m) => (
                            <div key={m.id} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 150px', gap: 10 }}>
                                <button type="button" className="sv-btn plain" style={{ justifyContent: 'flex-start' }} title="Preenche com o que falta"
                                    onClick={() => setValues((v) => ({ ...v, [m.id]: Math.max(0, cents(missing + (v[m.id] || 0)) / 100) }))}>{m.name}</button>
                                <MoneyInput aria-label={`Valor em ${m.name}`} value={values[m.id] || 0} onChange={(value) => setValues((v) => ({ ...v, [m.id]: value }))} style={{ textAlign: 'right' }} />
                            </div>
                        ))}
                    </div>
                    <p className="sv-muted" style={{ margin: '8px 0 14px', fontSize: 14 }}>Toque na forma de pagamento para preencher com o valor que falta.</p>
                    <div className="sv-total" role="status" style={{ padding: '14px 18px', borderRadius: '20px 5px 20px 5px', backgroundColor: missing > 0 || overpaid ? '#E0D3F0' : '#C9D8C3' }}>
                        <span style={{ fontWeight: 600 }}>{overpaid ? 'Passou da conta' : missing > 0 ? 'Falta' : missing < 0 ? 'Troco' : 'Tudo certo'}</span>
                        <strong>{brl(Math.abs(missing))}</strong>
                    </div>
                    {overpaid && <p role="alert" style={{ marginTop: 8, color: '#C62828', fontSize: 14 }}>Só dinheiro gera troco. Confira o valor do Pix e do cartão.</p>}
                </section>
            </div>
        </Modal>
    );
};
