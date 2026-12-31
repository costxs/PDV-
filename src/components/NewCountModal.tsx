import { useState } from 'react';
import { api } from '../lib/api';
import { Modal, MoneyInput, brl } from './ui';

const cents = (value: number) => Math.round(value * 100);
const LINES = [['cash', 'Dinheiro', 'expectedCash'], ['pix', 'Pix', 'expectedPix'], ['card', 'Cartão', 'expectedCard']] as const;

/** Conferência do fechamento: o que o sistema espera e o que foi contado, por forma de pagamento. */
export const NewCountModal = ({ cashierId, system, onClose, onDone }: { cashierId: number; system: any; onClose: () => void; onDone: (cashierId: number) => void }) => {
    const [counted, setCounted] = useState({ cash: 0, pix: 0, card: 0 });
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    const total = counted.cash + counted.pix + counted.card;
    const expected = system.expectedCash + system.expectedPix + system.expectedCard;
    const difference = (cents(total) - cents(expected)) / 100;

    const close = async () => {
        setSaving(true);
        try {
            await api('/cashier/close', 'POST', { cashierId, finalVal: total, finalCash: counted.cash, finalPix: counted.pix, finalCard: counted.card });
            onDone(cashierId);
        } catch (e) {
            setError((e as Error).message);
            setSaving(false);
        }
    };

    const gap = (value: number) => cents(value) === 0 ? <span className="sv-plus">Confere</span>
        : value < 0 ? <span className="sv-minus">Falta {brl(-value)}</span> : <span>Sobra {brl(value)}</span>;

    return (
        <Modal
            title="Fechar o caixa" onClose={onClose} width={620}
            footer={<>
                <button type="button" className="sv-btn plain" onClick={onClose}>Voltar</button>
                <button type="button" className="sv-btn" disabled={saving} onClick={close}>{saving ? 'Fechando...' : 'Fechar o caixa'}</button>
            </>}
        >
            <p className="sv-muted">Conte o que há na gaveta e na maquininha e digite aqui.</p>
            <table className="sv-table" style={{ margin: '10px 0 16px' }}>
                <thead><tr><th style={{ paddingLeft: 0 }}>Forma</th><th className="num">Esperado</th><th>Contado</th><th className="num" style={{ paddingRight: 0 }}>Diferença</th></tr></thead>
                <tbody>
                    {LINES.map(([id, label, field], i) => (
                        <tr key={id}>
                            <td style={{ paddingLeft: 0, fontWeight: 600 }}>{label}</td>
                            <td className="num">{brl(system[field])}</td>
                            <td style={{ width: 170 }}><MoneyInput aria-label={`${label} contado`} autoFocus={i === 0} value={counted[id]} onChange={(v) => setCounted((c) => ({ ...c, [id]: v }))} /></td>
                            <td className="num" style={{ paddingRight: 0, fontWeight: 600 }}>{gap((cents(counted[id]) - cents(system[field])) / 100)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
            <div className="sv-total" style={{ padding: '14px 18px', borderRadius: '20px 5px 20px 5px', backgroundColor: difference === 0 ? '#C9D8C3' : difference < 0 ? '#F6D9D6' : '#E0D3F0' }}>
                <span style={{ fontWeight: 600 }}>{difference === 0 ? 'O caixa confere' : difference < 0 ? 'Falta no caixa' : 'Sobra no caixa'}</span>
                <strong>{brl(Math.abs(difference))}</strong>
            </div>
            {(system.withdrawals > 0 || system.deposits > 0) && <p className="sv-muted" style={{ marginTop: 10, fontSize: 14 }}>O dinheiro esperado já desconta {brl(system.withdrawals)} de sangrias e soma {brl(system.deposits)} de suprimentos.</p>}
            {error && <p role="alert" style={{ marginTop: 10, color: '#C62828', fontWeight: 600 }}>{error}</p>}
        </Modal>
    );
};
