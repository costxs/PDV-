import React, { useState, useEffect } from 'react';
import { UserPlus, User, Shield, Lock, Mail } from 'lucide-react';
import { useAlertStore } from '../store/useAlertStore';

import { API_URL } from '../config';

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export const UsersManagerView = () => {
    const [users, setUsers] = useState<any[]>([]);
    const [name, setName] = useState('');
    const [username, setUsername] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    // Edição do email direto na tabela (o Electron não tem window.prompt).
    const [editingId, setEditingId] = useState<number | null>(null);
    const [editingEmail, setEditingEmail] = useState('');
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
        if (!name || !username || !email || !password) return showAlert("Preencha todos os campos!");
        if (!EMAIL_RE.test(email.trim())) return showAlert("Informe um email válido.");
        if (password.length < 8) return showAlert("A senha deve ter pelo menos 8 caracteres.");
        if (!restaurantId) return showAlert("Erro de autenticação: Restaurante não identificado. Por favor, deslogue e faça login novamente no Kitch.io para atualizar sua sessão.");

        setLoading(true);
        try {
            const res = await fetch(`${API_URL}/users`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, username: username.trim(), email: email.trim(), password, role, restaurantId })
            });

            const data = await res.json().catch(() => ({ error: 'Erro de resposta do servidor' }));

            if (res.ok) {
                setName('');
                setUsername('');
                setEmail('');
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

    const saveEmail = async (userId: number) => {
        const value = editingEmail.trim();
        if (!EMAIL_RE.test(value)) return showAlert("Informe um email válido.");
        try {
            const res = await fetch(`${API_URL}/users/${userId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: value })
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) return showAlert(`Erro ao salvar email: ${data.error || 'Tente novamente.'}`);
            setEditingId(null);
            loadUsers();
        } catch {
            showAlert("Erro de conexão ao salvar o email.");
        }
    };

    const missingEmail = users.filter(u => !u.email).length;

    return (
        <div style={{ display: 'flex', height: 'calc(100vh - 60px)', backgroundColor: '#F4F1F9', fontFamily: 'Arial, sans-serif' }}>

            <div style={{ width: '350px', backgroundColor: 'white', padding: '30px', borderRight: '1px solid #DDD', display: 'flex', flexDirection: 'column' }}>
                <div style={{ marginBottom: '30px', display: 'flex', alignItems: 'center', gap: '10px', color: '#5B2A86' }}>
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
                        <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#666' }}>EMAIL</label>
                        <div style={{ display: 'flex', alignItems: 'center', marginTop: 5, border: '1px solid #CCC', borderRadius: 6, overflow: 'hidden' }}>
                            <div style={{ padding: '12px', background: '#F5F5F5', borderRight: '1px solid #DDD' }}><Mail size={16} color="#666" /></div>
                            <input
                                type="email" maxLength={254} value={email} onChange={e => setEmail(e.target.value)} placeholder="carlos@email.com"
                                style={{ flex: 1, padding: '12px', border: 'none', outline: 'none' }}
                            />
                        </div>
                        <span style={{ fontSize: '11px', color: '#999' }}>Pode entrar com este email ou com o usuário.</span>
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
                            marginTop: '20px', padding: '15px', backgroundColor: '#5B2A86', color: 'white',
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

                {missingEmail > 0 && (
                    <div style={{ marginBottom: 15, padding: '12px 15px', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, color: '#8D6E00', fontSize: '13px' }}>
                        {missingEmail === 1 ? '1 funcionário ainda não tem email.' : `${missingEmail} funcionários ainda não têm email.`} Clique em "Adicionar email" na linha de cada um.
                    </div>
                )}

                <div style={{ backgroundColor: 'white', borderRadius: 8, boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                        <thead>
                            <tr style={{ backgroundColor: '#FAFAFA', borderBottom: '1px solid #EEE', textAlign: 'left', color: '#666', fontSize: '12px' }}>
                                <th style={{ padding: '15px 20px' }}>NOME</th>
                                <th style={{ padding: '15px' }}>USUÁRIO</th>
                                <th style={{ padding: '15px' }}>EMAIL</th>
                                <th style={{ padding: '15px' }}>CARGO</th>
                            </tr>
                        </thead>
                        <tbody>
                            {users.map(user => (
                                <tr key={user.id} style={{ borderBottom: '1px solid #F5F5F5' }}>
                                    <td style={{ padding: '15px 20px', fontWeight: 'bold', color: '#333' }}>{user.name}</td>
                                    <td style={{ padding: '15px', color: '#666' }}>{user.username}</td>
                                    <td style={{ padding: '15px', color: '#666' }}>
                                        {editingId === user.id ? (
                                            <div style={{ display: 'flex', gap: 6 }}>
                                                <input
                                                    autoFocus type="email" maxLength={254} value={editingEmail}
                                                    onChange={e => setEditingEmail(e.target.value)}
                                                    onKeyDown={e => { if (e.key === 'Enter') saveEmail(user.id); if (e.key === 'Escape') setEditingId(null); }}
                                                    placeholder="email@exemplo.com"
                                                    style={{ flex: 1, minWidth: 160, padding: '6px 8px', border: '1px solid #CCC', borderRadius: 4, outline: 'none' }}
                                                />
                                                <button onClick={() => saveEmail(user.id)} style={{ padding: '6px 10px', background: '#5B2A86', color: 'white', border: 'none', borderRadius: 4, cursor: 'pointer', fontWeight: 'bold' }}>Salvar</button>
                                                <button onClick={() => setEditingId(null)} style={{ padding: '6px 10px', background: 'none', border: '1px solid #CCC', borderRadius: 4, cursor: 'pointer' }}>Cancelar</button>
                                            </div>
                                        ) : (
                                            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                                {user.email || <span style={{ color: '#C62828', fontSize: '12px' }}>sem email</span>}
                                                <button
                                                    onClick={() => { setEditingId(user.id); setEditingEmail(user.email || ''); }}
                                                    style={{ background: 'none', border: 'none', color: '#5B2A86', cursor: 'pointer', fontSize: '12px', textDecoration: 'underline', padding: 0 }}
                                                >
                                                    {user.email ? 'Alterar' : 'Adicionar email'}
                                                </button>
                                            </span>
                                        )}
                                    </td>
                                    <td style={{ padding: '15px' }}>
                                        <span style={{
                                            background: user.role === 'MANAGER' ? '#FFF3E0' : (user.role === 'CASHIER' ? '#E8F5E9' : '#E3F2FD'),
                                            color: user.role === 'MANAGER' ? '#E65100' : (user.role === 'CASHIER' ? '#2E7D32' : '#1565C0'),
                                            padding: '4px 10px', borderRadius: 20, fontSize: '11px', fontWeight: 'bold'
                                        }}>
                                            {({ ADMIN: 'Admin', MANAGER: 'Gerente', CASHIER: 'Caixa', KITCHEN: 'Cozinha' } as Record<string, string>)[user.role] || 'Garçom'}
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
