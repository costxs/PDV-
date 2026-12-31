import React, { useState, useEffect } from 'react';
import { getRidParam } from '../utils/auth';

import { API_URL } from '../config';

interface CashierStatusBadgeProps {
    theme: any;
    onClick: () => void;
    isActive: boolean;
}

export const CashierStatusBadge: React.FC<CashierStatusBadgeProps> = ({ theme, onClick, isActive }) => {
    const [isOpen, setIsOpen] = useState<boolean>(false);

    useEffect(() => {
        const checkStatus = async () => {
            try {
                const rid = getRidParam();
                const res = await fetch(`${API_URL}/cashier/status${rid}`);
                const data = await res.json();
                setIsOpen(!!data);
            } catch (error) {
                console.error("Erro ao checar status do caixa");
            }
        };

        checkStatus();
        const interval = setInterval(checkStatus, 10000);
        return () => clearInterval(interval);
    }, []);

    // Cores baseadas no status
    const badgeColor = isOpen ? '#557550' : '#C62828'; // Verde (Aberto) ou Vermelho (Fechado)
    const label = isOpen ? 'ABERTO' : 'FECHADO';

    return (
        <button
            onClick={onClick}
            style={{
                display: 'flex', alignItems: 'center', gap: '10px',
                padding: '6px 6px 6px 15px',
                backgroundColor: isActive ? 'white' : '#F5F5F5',
                border: isActive ? `2px solid ${theme.primary}` : `1px solid ${isOpen ? badgeColor : '#CCC'}`,
                borderRadius: '16px 4px 16px 4px',
                cursor: 'pointer',
                transition: 'all 0.2s',
                textDecoration: 'none',
                boxShadow: isActive ? `0 4px 10px ${theme.primary}20` : 'none'
            }}
        >
            <span style={{
                color: isActive ? theme.primary : '#666',
                fontWeight: isActive ? 'bold' : '500',
                fontSize: '14px'
            }}>
                Caixas
            </span>

            <span style={{
                backgroundColor: badgeColor,
                color: 'white',
                padding: '4px 12px',
                borderRadius: '12px 3px 12px 3px',
                fontSize: '11px',
                fontWeight: 'bold',
                textTransform: 'uppercase'
            }}>
                {label}
            </span>
        </button>
    );
};
