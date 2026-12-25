import React from 'react';
import { useAlertStore } from '../store/useAlertStore';
import { AlertCircle, HelpCircle, X } from 'lucide-react';

export const AlertModal = () => {
    const { isOpen, title, message, type, onConfirm, onCancel, close } = useAlertStore();

    if (!isOpen) return null;

    const handleConfirm = () => {
        if (onConfirm) onConfirm();
        close();
    };

    const handleCancel = () => {
        if (onCancel) onCancel();
        close();
    };

    return (
        <div style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            backdropFilter: 'blur(4px)'
        }}>
            <div style={{
                backgroundColor: 'white',
                width: '90%',
                maxWidth: '400px',
                borderRadius: '12px',
                boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
                overflow: 'hidden',
                animation: 'modalEnter 0.2s ease-out'
            }}>
                <div style={{
                    padding: '20px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    borderBottom: '1px solid #F3F4F6'
                }}>
                    {type === 'alert' ? (
                        <AlertCircle size={24} color="#6366F1" />
                    ) : (
                        <HelpCircle size={24} color="#F59E0B" />
                    )}
                    <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 'bold', color: '#111827' }}>
                        {title}
                    </h3>
                </div>

                <div style={{ padding: '20px', color: '#4B5563', fontSize: '15px', lineHeight: '1.5' }}>
                    {message}
                </div>

                <div style={{
                    padding: '15px 20px',
                    backgroundColor: '#F9FAFB',
                    display: 'flex',
                    justifyContent: 'flex-end',
                    gap: '10px'
                }}>
                    {type === 'confirm' && (
                        <button
                            onClick={handleCancel}
                            style={{
                                padding: '8px 16px',
                                borderRadius: '6px',
                                border: '1px solid #D1D5DB',
                                backgroundColor: 'white',
                                color: '#374151',
                                fontSize: '14px',
                                fontWeight: '500',
                                cursor: 'pointer'
                            }}
                        >
                            Cancelar
                        </button>
                    )}
                    <button
                        onClick={handleConfirm}
                        style={{
                            padding: '8px 20px',
                            borderRadius: '6px',
                            border: 'none',
                            backgroundColor: '#6366F1',
                            color: 'white',
                            fontSize: '14px',
                            fontWeight: '500',
                            cursor: 'pointer'
                        }}
                    >
                        OK
                    </button>
                </div>
            </div>
            <style>{`
                @keyframes modalEnter {
                    from { opacity: 0; transform: scale(0.95); }
                    to { opacity: 1; transform: scale(1); }
                }
            `}</style>
        </div>
    );
};
