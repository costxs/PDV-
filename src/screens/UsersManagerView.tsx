import React, { useState, useEffect } from 'react';
import { UserPlus, User, Shield, Lock } from 'lucide-react';
import { useAlertStore } from '../store/useAlertStore';

import { API_URL } from '../config';

export const UsersManagerView = () => {
    const [users, setUsers] = useState<any[]>([]);
    const [name, setName] = useState('');
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [role, setRole] = useState('WAITER');
    const [loading, setLoading] = useState(false);
    const { showAlert } = useAlertStore();

    let restaurantId = null;
    try {
        const loggedUser = JSON.parse(localStorage.getItem('pdv_user') || '{}');
        restaurantId = loggedUser.restaurantId;
    } catch (e) {
        console.error("Erro ao analisar dados do usuário");
    }

    useEffect(() => {
        if (restaurantId) {
            loadUsers();
        }
    }, [restaurantId]);

    const loadUsers = async () => {
        try {
            const res = await fetch(`${API_URL}/users/${restaurantId}`);
            const data = await res.json();
            setUsers(data || []);
        } catch (error) {
            console.error("Erro ao carregar usuários");
        }
    };

    const handleSave = async () => {
        if (!name || !username || !password) return showAlert("Preencha todos os campos!");
        if (!restaurantId) return showAlert("Erro de autenticação: Restaurante não identificado. Por favor, deslogue e faça login novamente no Kitch.io para atualizar sua sessão.");

        setLoading(true);
        try {
            const res = await fetch(`${API_URL}/users`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, username, password, role, restaurantId })
            });

            const data = await res.json().catch(() => ({ error: 'Erro de resposta do servidor' }));

            if (res.ok) {
                setName('');
                setUsername('');
                setPassword('');
                showAlert("Usuário cadastrado com sucesso!");
                loadUsers();
            } else {
                showAlert(`Erro ao cadastrar: ${data.error || "Tente novamente mais tarde."}`);
            }
        } catch (e) {
            console.error(e);
            showAlert("Erro de conexão ao tentar salvar o usuário.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={{ display: 'flex', height: 'calc(100vh - 60px)', backgroundColor: '#F0F2F5', fontFamily: 'Arial, sans-serif' }}>

            <div style={{ width: '350px', backgroundColor: 'white', padding: '30px', borderRight: '1px solid #DDD', display: 'flex', flexDirection: 'column' }}>
                <div style={{ marginBottom: '30px', display: 'flex', alignItems: 'center', gap: '10px', color: '#6200EE' }}>
                    <div style={{ padding: 10, background: '#ECE0FD', borderRadius: 8 }}><UserPlus size={24} /></div>
                    <h2 style={{ margin: 0, fontSize: '20px' }}>Novo Funcionário</h2>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>

                    <div>
                        <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#666' }}>NOME COMPLETO</label>
                        <input
                            value={name} onChange={e => setName(e.target.value)} placeholder="Ex: Carlos Silva"
                            style={{ width: '100%', padding: '12px', marginTop: 5, border: '1px solid #CCC', borderRadius: 6, outline: 'none', boxSizing: 'border-box' }}
                        />
                    </div>

                    <div>
                        <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#666' }}>NOME DE USUÁRIO (LOGIN)</label>
                        <div style={{ display: 'flex', alignItems: 'center', marginTop: 5, border: '1px solid #CCC', borderRadius: 6, overflow: 'hidden' }}>
                            <div style={{ padding: '12px', background: '#F5F5F5', borderRight: '1px solid #DDD' }}><User size={16} color="#666" /></div>
                            <input
                                value={username} onChange={e => setUsername(e.target.value)} placeholder="ex: carlos.silva"
                                style={{ flex: 1, padding: '12px', border: 'none', outline: 'none' }}
                            />
                        </div>
                    </div>

                    <div>
                        <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#666' }}>SENHA</label>
                        <div style={{ display: 'flex', alignItems: 'center', marginTop: 5, border: '1px solid #CCC', borderRadius: 6, overflow: 'hidden' }}>
                            <div style={{ padding: '12px', background: '#F5F5F5', borderRight: '1px solid #DDD' }}><Lock size={16} color="#666" /></div>
                            <input
                                type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••"
                                style={{ flex: 1, padding: '12px', border: 'none', outline: 'none' }}
                            />
                        </div>
                    </div>

                    <div>
                        <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#666' }}>CARGO / PERMISSÃO</label>
                        <div style={{ display: 'flex', alignItems: 'center', marginTop: 5, border: '1px solid #CCC', borderRadius: 6, overflow: 'hidden' }}>
                            <div style={{ padding: '12px', background: '#F5F5F5', borderRight: '1px solid #DDD' }}><Shield size={16} color="#666" /></div>
                            <select
                                value={role} onChange={e => setRole(e.target.value)}
                                style={{ flex: 1, padding: '12px', border: 'none', outline: 'none', background: 'white' }}
                            >
                                <option value="WAITER">Garçom</option>
                                <option value="CASHIER">Caixa</option>
                                <option value="MANAGER">Gerente</option>
                            </select>
                        </div>
                    </div>

                    <button
                        onClick={handleSave} disabled={loading}
                        style={{
                            marginTop: '20px', padding: '15px', backgroundColor: '#6200EE', color: 'white',
                            border: 'none', borderRadius: 8, fontWeight: 'bold', cursor: 'pointer',
                            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px',
                            opacity: loading ? 0.7 : 1
                        }}
                    >
                        {loading ? 'Salvando...' : 'CADASTRAR USUÁRIO'}
                    </button>

                </div>
            </div>

            <div style={{ flex: 1, padding: '30px', overflowY: 'auto' }}>
                <div style={{ marginBottom: '20px' }}>
                    <h2 style={{ margin: 0, color: '#333' }}>Equipe</h2>
                    <span style={{ color: '#888', fontSize: '14px' }}>{users.length} funcionários cadastrados</span>
                </div>

                <div style={{ backgroundColor: 'white', borderRadius: 8, boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                        <thead>
                            <tr style={{ backgroundColor: '#FAFAFA', borderBottom: '1px solid #EEE', textAlign: 'left', color: '#666', fontSize: '12px' }}>
                                <th style={{ padding: '15px 20px' }}>NOME</th>
                                <th style={{ padding: '15px' }}>USUÁRIO</th>
                                <th style={{ padding: '15px' }}>CARGO</th>
                            </tr>
                        </thead>
                        <tbody>
                            {users.map(user => (
                                <tr key={user.id} style={{ borderBottom: '1px solid #F5F5F5' }}>
                                    <td style={{ padding: '15px 20px', fontWeight: 'bold', color: '#333' }}>{user.name}</td>
                                    <td style={{ padding: '15px', color: '#666' }}>{user.username}</td>
                                    <td style={{ padding: '15px' }}>
                                        <span style={{
                                            background: user.role === 'MANAGER' ? '#FFF3E0' : (user.role === 'CASHIER' ? '#E8F5E9' : '#E3F2FD'),
                                            color: user.role === 'MANAGER' ? '#E65100' : (user.role === 'CASHIER' ? '#2E7D32' : '#1565C0'),
                                            padding: '4px 10px', borderRadius: 20, fontSize: '11px', fontWeight: 'bold'
                                        }}>
                                            {user.role === 'MANAGER' ? 'Gerente' : (user.role === 'CASHIER' ? 'Caixa' : 'Garçom')}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    {users.length === 0 && (
                        <div style={{ padding: 40, textAlign: 'center', color: '#999' }}>Nenhum usuário encontrado.</div>
                    )}
                </div>
            </div>

        </div>
    );
};
