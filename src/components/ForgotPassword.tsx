import React, { useState } from 'react';
import { User, Lock, KeyRound, ArrowLeft } from 'lucide-react';

import { API_URL } from '../config';

const looksLikeEmail = (value: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value.trim());

const label: React.CSSProperties = { fontSize: '14px', fontWeight: 600, color: '#4A3560' };
const box: React.CSSProperties = { display: 'flex', alignItems: 'center', border: '1px solid #8D7BA3', backgroundColor: 'white', borderRadius: '16px 4px 16px 4px', overflow: 'hidden', marginTop: 5 };
const icon: React.CSSProperties = { padding: '12px 4px 12px 14px', color: '#5F5170' };
const input: React.CSSProperties = { flex: 1, padding: '12px', border: 'none', outline: 'none' };
const primary: React.CSSProperties = {
  marginTop: '10px', padding: '15px', backgroundColor: '#5B2A86', color: 'white', border: 'none',
  borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer',
};

type Props = {
  initialIdentifier: string;
  initialSlug: string;
  onDone: (identifier: string, slug: string) => void;
  onCancel: () => void;
};

/** Esqueci minha senha: pede um código por email e troca a senha com ele. */
export default function ForgotPassword({ initialIdentifier, initialSlug, onDone, onCancel }: Props) {
  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [slug, setSlug] = useState(initialSlug);
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [info, setInfo] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const byEmail = looksLikeEmail(identifier);
  const who = () => byEmail
    ? { email: identifier.trim() }
    : { restaurantSlug: slug.replace('@', '').trim(), username: identifier.trim() };

  const post = async (path: string, body: object) => {
    const res = await fetch(`${API_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Não foi possível concluir. Tente novamente.');
    return data;
  };

  const requestCode = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await post('/password/forgot', who());
      setInfo(data.message);
      setStep('reset');
    } catch (err: any) {
      setError(err.message === 'Failed to fetch' ? 'Erro de conexão com o servidor.' : err.message);
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password !== confirm) return setError('As senhas não conferem.');
    setLoading(true);
    try {
      await post('/password/reset', { ...who(), code: code.trim(), newPassword: password });
      onDone(identifier.trim(), slug);
    } catch (err: any) {
      setError(err.message === 'Failed to fetch' ? 'Erro de conexão com o servidor.' : err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h3 style={{ margin: '0 0 6px', color: '#333' }}>Redefinir senha</h3>
      <p style={{ margin: '0 0 18px', color: '#666', fontSize: '13px' }}>
        {step === 'request'
          ? 'Informe seu email ou usuário. Enviaremos um código para o email cadastrado.'
          : info}
      </p>

      {error && <div style={{ backgroundColor: '#FFEBEE', color: '#C62828', padding: '10px', borderRadius: '6px', marginBottom: '15px', fontSize: '14px', textAlign: 'center' }}>{error}</div>}

      {step === 'request' ? (
        <form onSubmit={requestCode} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
          <div>
            <label style={label}>EMAIL OU USUÁRIO</label>
            <div style={box}>
              <div style={icon}><User size={18} /></div>
              <input required autoFocus value={identifier} onChange={e => setIdentifier(e.target.value)}
                placeholder="seu@email.com ou usuário" style={input} />
            </div>
          </div>
          {!byEmail && (
            <div>
              <label style={label}>CÓDIGO DO RESTAURANTE (@)</label>
              <div style={box}>
                <div style={{ ...icon, fontWeight: 'bold' }}>@</div>
                <input required value={slug} onChange={e => setSlug(e.target.value)} placeholder="ex: cantinhosabores" style={input} />
              </div>
            </div>
          )}
          <button type="submit" disabled={loading} style={primary}>{loading ? 'Enviando...' : 'ENVIAR CÓDIGO POR EMAIL'}</button>
        </form>
      ) : (
        <form onSubmit={resetPassword} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
          <div>
            <label style={label}>CÓDIGO RECEBIDO</label>
            <div style={box}>
              <div style={icon}><KeyRound size={18} /></div>
              <input required autoFocus inputMode="numeric" pattern="\d{6}" maxLength={6} value={code}
                onChange={e => setCode(e.target.value.replace(/\D/g, ''))} placeholder="000000"
                style={{ ...input, letterSpacing: 4, fontWeight: 'bold' }} />
            </div>
          </div>
          <div>
            <label style={label}>NOVA SENHA</label>
            <div style={box}>
              <div style={icon}><Lock size={18} /></div>
              <input required type="password" minLength={8} maxLength={72} value={password}
                onChange={e => setPassword(e.target.value)} placeholder="mínimo 8 caracteres" autoComplete="new-password" style={input} />
            </div>
          </div>
          <div>
            <label style={label}>CONFIRME A NOVA SENHA</label>
            <div style={box}>
              <div style={icon}><Lock size={18} /></div>
              <input required type="password" minLength={8} maxLength={72} value={confirm}
                onChange={e => setConfirm(e.target.value)} placeholder="repita a senha" autoComplete="new-password" style={input} />
            </div>
          </div>
          <button type="submit" disabled={loading} style={primary}>{loading ? 'Salvando...' : 'REDEFINIR SENHA'}</button>
          <button type="button" disabled={loading} onClick={() => requestCode()}
            style={{ background: 'none', border: 'none', color: '#5B2A86', cursor: 'pointer', fontSize: '13px' }}>
            Não recebeu? Enviar outro código
          </button>
        </form>
      )}

      <div style={{ marginTop: '15px', textAlign: 'center' }}>
        <button type="button" onClick={onCancel}
          style={{ background: 'none', border: 'none', color: '#5B2A86', fontWeight: 'bold', cursor: 'pointer', fontSize: '14px', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <ArrowLeft size={16} /> Voltar para o login
        </button>
      </div>
    </div>
  );
}
