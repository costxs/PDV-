import React, { useState } from 'react';
import { toast } from 'sonner';
import { Field, Modal, Notice } from '../components/ui';
import { api, useLoad } from '../lib/api';
import { getRestaurantId } from '../utils/auth';

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const ROLES: Record<string, string> = { ADMIN: 'Administrador', MANAGER: 'Gerente', CASHIER: 'Caixa', WAITER: 'Garçom', KITCHEN: 'Cozinha' };

const ROLE_HELP: Record<string, string> = {
    ADMIN: 'Faz tudo, inclusive mudar o cargo de outros administradores.',
    MANAGER: 'Faz tudo, menos mexer nos administradores.',
    CASHIER: 'Atende mesas, recebe pagamentos, abre e fecha o caixa.',
    WAITER: 'Lança pedidos, junta e transfere mesas e fecha a conta.',
    KITCHEN: 'Vê só a tela da cozinha.',
};
const currentUser = () => JSON.parse(localStorage.getItem('pdv_user') || '{}');

export const UsersManagerView = () => {
    const { data: users, error, reload } = useLoad<any[]>(() => api(`/users/${getRestaurantId()}`));
    const [adding, setAdding] = useState(false);
    const [editing, setEditing] = useState<any>(null);
    const missing = users?.filter((u) => !u.email).length ?? 0;

    return (
        <>
            <div className="sv-head">
                <p>{users ? `${users.length} ${users.length === 1 ? 'pessoa' : 'pessoas'} na equipe.` : ''}</p>
                <button type="button" className="sv-btn" onClick={() => setAdding(true)}>Nova pessoa</button>
            </div>
            {missing > 0 && (
                <p style={{ marginBottom: 16, padding: '12px 18px', borderRadius: '18px 4px 18px 4px', backgroundColor: '#E0D3F0' }}>
                    {missing === 1 ? 'Uma pessoa ainda não tem email.' : `${missing} pessoas ainda não têm email.`} Sem ele, não dá para recuperar a senha.
                </p>
            )}
            <div className="sv-card flush">
                {!users ? <Notice error={error} onRetry={reload}>Carregando a equipe...</Notice> : (
                    <table className="sv-table">
                        <thead><tr><th>Nome</th><th>Cargo</th><th>Usuário</th><th>Email</th><th /></tr></thead>
                        <tbody>
                            {users.map((u) => (
                                <tr key={u.id}>
                                    <td><strong>{u.name}</strong></td>
                                    <td><span className={`sv-tag ${u.role === 'ADMIN' || u.role === 'MANAGER' ? '' : 'quiet'}`}>{ROLES[u.role] || 'Garçom'}</span></td>
                                    <td>{u.username}</td>
                                    <td>{u.email || <span className="sv-minus">Sem email</span>}</td>
                                    <td className="num">{(u.role !== 'ADMIN' || currentUser().role === 'ADMIN') && <button type="button" className="sv-link" aria-label={`Editar ${u.name}`} onClick={() => setEditing(u)}>Mudar cargo ou email</button>}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
            {adding && <NewUser onClose={() => setAdding(false)} onSaved={() => { setAdding(false); reload(); }} />}
            {editing && <EditUser user={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
        </>
    );
};

const NewUser = ({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) => {
    const [form, setForm] = useState({ name: '', username: '', email: '', password: '', role: 'WAITER' });
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const set = (patch: Partial<typeof form>) => { setForm({ ...form, ...patch }); setError(''); };

    const save = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!EMAIL_RE.test(form.email.trim())) return setError('Informe um email válido.');
        if (form.password.length < 8) return setError('A senha precisa de pelo menos 8 caracteres.');
        setSaving(true);
        try {
            await api('/users', 'POST', { ...form, name: form.name.trim(), username: form.username.trim(), email: form.email.trim() });
            toast.success(`${form.name.trim()} já pode entrar no Sálvia.`);
            onSaved();
        } catch (err) {
            setError((err as Error).message);
            setSaving(false);
        }
    };

    return (
        <Modal title="Nova pessoa" onClose={onClose} width={500}>
            <form className="sv-form" onSubmit={save} noValidate>
                <Field label="Nome completo"><input autoFocus className="sv-input" maxLength={120} value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="Ex.: Carla Souza" /></Field>
                <div className="two">
                    <Field label="Cargo"><select className="sv-input" value={form.role} onChange={(e) => set({ role: e.target.value })}>{['WAITER', 'CASHIER', 'KITCHEN', 'MANAGER'].map((r) => <option key={r} value={r}>{ROLES[r]}</option>)}</select></Field>
                    <Field label="Usuário"><input className="sv-input" maxLength={40} autoComplete="off" value={form.username} onChange={(e) => set({ username: e.target.value })} placeholder="carla.souza" /></Field>
                </div>
                <Field label="Email" help="A pessoa entra com o email ou com o usuário."><input type="email" className="sv-input" maxLength={254} autoComplete="off" value={form.email} onChange={(e) => set({ email: e.target.value })} placeholder="carla@email.com" /></Field>
                <Field label="Senha" help="Pelo menos 8 caracteres."><input type="password" className="sv-input" maxLength={72} autoComplete="new-password" value={form.password} onChange={(e) => set({ password: e.target.value })} /></Field>
                {error && <p role="alert" style={{ color: '#C62828', fontWeight: 600 }}>{error}</p>}
                <button type="submit" className="sv-btn big wide" disabled={saving || !form.name.trim() || !form.username.trim()}>{saving ? 'Salvando...' : 'Cadastrar'}</button>
            </form>
        </Modal>
    );
};

const EditUser = ({ user, onClose, onSaved }: { user: any; onClose: () => void; onSaved: () => void }) => {
    const me = currentUser();
    const isMe = user.id === me.id;
    const first = user.name.split(' ')[0];
    const [email, setEmail] = useState(user.email || '');
    const [role, setRole] = useState(user.role);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const newEmail = email.trim() !== (user.email || '');
    const newRole = role !== user.role;

    const save = async (e: React.FormEvent) => {
        e.preventDefault();
        if (newEmail && !EMAIL_RE.test(email.trim())) return setError('Informe um email válido.');
        setSaving(true);
        try {
            const { user: saved } = await api(`/users/${user.id}`, 'PUT', { ...(newEmail && { email: email.trim() }), ...(newRole && { role }) });
            // Servidor anterior à 1.9.3 ignora o cargo.
            if (newRole && saved?.role !== role) throw new Error('O cargo não mudou. O servidor precisa ser atualizado.');
            toast.success(newRole ? `${first} agora é ${ROLES[role]}.` : 'Email salvo.');
            onSaved();
        } catch (err) {
            setError((err as Error).message);
            setSaving(false);
        }
    };

    return (
        <Modal title={user.name} onClose={onClose} width={480}>
            <form className="sv-form" onSubmit={save} noValidate>
                <Field label="Cargo" help={isMe ? 'Você não pode mudar o próprio cargo.' : ROLE_HELP[role]}>
                    <select className="sv-input" value={role} disabled={isMe} onChange={(e) => { setRole(e.target.value); setError(''); }}>
                        {Object.keys(ROLES).filter((r) => r !== 'ADMIN' || me.role === 'ADMIN' || user.role === 'ADMIN').map((r) => <option key={r} value={r}>{ROLES[r]}</option>)}
                    </select>
                </Field>
                <Field label="Email"><input type="email" className="sv-input" maxLength={254} value={email} onChange={(e) => { setEmail(e.target.value); setError(''); }} placeholder="email@exemplo.com" /></Field>
                {newRole && <p style={{ padding: '12px 16px', borderRadius: '16px 4px 16px 4px', backgroundColor: '#E0D3F0' }}>Se {first} estiver com o Sálvia aberto, vai precisar entrar de novo.</p>}
                {error && <p role="alert" style={{ color: '#C62828', fontWeight: 600 }}>{error}</p>}
                <button type="submit" className="sv-btn big wide" disabled={saving || (!newEmail && !newRole)}>{saving ? 'Salvando...' : 'Salvar'}</button>
            </form>
        </Modal>
    );
};
