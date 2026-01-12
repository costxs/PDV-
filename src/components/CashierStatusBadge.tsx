import React, { useState, useEffect } from 'react';

const API_URL = 'http://localhost:3001';

interface CashierStatusBadgeProps {
    theme: any;
    onClick: () => void;
    isActive: boolean;
}

export const CashierStatusBadge: React.FC<CashierStatusBadgeProps> = ({ theme, onClick, isActive }) => {
    const [isOpen, setIsOpen] = useState<boolean>(false);

    // Verifica o status ao carregar e a cada 5 segundos (para manter atualizado)
    useEffect(() => {
        const checkStatus = async () => {
            try {
                const res = await fetch(`${API_URL}/cashier/status`);
                const data = await res.json();
                // Se retornar um objeto (não nulo), está aberto
                setIsOpen(!!data);
            } catch (error) {
                console.error("Erro ao checar status do caixa");
            }
        };

        checkStatus();

        // Opcional: Atualiza a cada 10s para garantir que mude se fechar em outra aba
        const interval = setInterval(checkStatus, 10000);
        return () => clearInterval(interval);
    }, []);

    // Cores baseadas no status
    const badgeColor = isOpen ? (theme?.primary || '#6200EE') : '#D32F2F'; // Roxo (Aberto) ou Vermelho (Fechado)
    const label = isOpen ? 'ABERTO' : 'FECHADO';

    return (
        <button
            onClick={onClick}
            style={{
                display: 'flex', alignItems: 'center', gap: '10px',
                padding: '6px 6px 6px 15px',
                backgroundColor: isActive ? 'white' : '#F5F5F5',
                border: isActive ? `2px solid ${theme.primary}` : `1px solid ${isOpen ? badgeColor : '#CCC'}`,
                borderRadius: '50px',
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
                borderRadius: '20px',
                fontSize: '11px',
                fontWeight: 'bold',
                textTransform: 'uppercase'
            }}>
                {label}
            </span>
        </button>
    );
};
