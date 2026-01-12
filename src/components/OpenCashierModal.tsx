import React, { useState } from 'react';
import { X, DollarSign } from 'lucide-react';

export const OpenCashierModal = ({ onClose, onConfirm, theme }: any) => {
    const [val, setVal] = useState('');

    return (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
            <div style={{ background: 'white', width: '380px', borderRadius: '12px', padding: '25px', boxShadow: '0 10px 30px rgba(0,0,0,0.2)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px' }}>
                    <h3 style={{ margin: 0, color: '#333' }}>Abrir Caixa</h3>
                    <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer' }}><X size={20} /></button>
                </div>

                <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#666', display: 'block', marginBottom: '8px' }}>FUNDO DE TROCO</label>
                <div style={{ display: 'flex', alignItems: 'center', border: `2px solid ${theme.primary}`, borderRadius: '8px', padding: '0 15px', height: '50px' }}>
                    <DollarSign size={20} color={theme.primary} />
                    <input
                        type="number"
                        autoFocus
                        placeholder="0,00"
                        value={val}
                        onChange={e => setVal(e.target.value)}
                        style={{ border: 'none', width: '100%', fontSize: '20px', fontWeight: 'bold', outline: 'none', marginLeft: '10px' }}
                    />
                </div>

                <button
                    onClick={() => onConfirm(val)}
                    disabled={!val}
                    style={{
                        marginTop: '25px', width: '100%', padding: '15px', background: val ? theme.primary : '#CCC',
                        color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: val ? 'pointer' : 'not-allowed'
                    }}
                >
                    CONFIRMAR ABERTURA
                </button>
            </div>
        </div>
    );
};
