import React, { useEffect, useState } from 'react';
import { Store, User, Lock, ArrowRight, Mail, UtensilsCrossed } from 'lucide-react';
import { useAlertStore } from '../store/useAlertStore';

import { API_URL } from '../config';
import ForgotPassword from '../components/ForgotPassword';
import RestaurantScene, { SCENE_CSS } from '../components/RestaurantScene';

const looksLikeEmail = (value: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value.trim());

// Madrugada (0h–4h59) conta como noite: quem fecha o caixa à 1h não deve ler "Bom dia".
const periodOfDay = (date: Date) => {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return { greeting: 'Bom dia', invite: 'Pronto para abrir o salão? Entre na sua conta.' };
  if (hour >= 12 && hour < 18) return { greeting: 'Boa tarde', invite: 'Bom serviço à tarde! Entre na sua conta.' };
  return { greeting: 'Boa noite', invite: 'Hora do jantar! Entre na sua conta.' };
};

export default function LoginScreen({ onLoginSuccess }: any) {
  const [restaurantSlug, setRestaurantSlug] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [isForgot, setIsForgot] = useState(false);
  // Atualiza a saudação se a tela ficar aberta na virada do período.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const [restaurantName, setRestaurantName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const { showAlert } = useAlertStore();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    // Remove o "@" se o usuário digitar sem querer
    const cleanSlug = restaurantSlug.replace('@', '').trim();
    const credentials = loginByEmail
      ? { email: username.trim(), password }
      : { restaurantSlug: cleanSlug, username: username.trim(), password };

    try {
      const res = await fetch(`${API_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(credentials)
      });

      const data = await res.json();

      if (res.ok) {
        // Salva o token no navegador para ele não deslogar ao dar F5
        localStorage.setItem('pdv_token', data.token);
        localStorage.setItem('pdv_user', JSON.stringify(data.user));
        onLoginSuccess(data.user); // Avisa o App.tsx que logou!
      } else {
        setError(data.error);
      }
    } catch (err) {
      setError('Erro de conexão com o servidor.');
    } finally {
      setLoading(false);
    }
  };

  // No login, um campo só aceita email ou usuário. O @ do restaurante só é pedido para usuário.
  const loginByEmail = !isRegistering && looksLikeEmail(username);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const cleanSlug = restaurantSlug.replace('@', '');

    try {
      const res = await fetch(`${API_URL}/restaurants`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          restaurantName,
          restaurantSlug: cleanSlug,
          ownerName,
          username: username.trim(),
          email: email.trim(),
          password
        })
      });

      const data = await res.json();

      if (res.ok) {
        showAlert('Restaurante criado com sucesso! Entre com seu email ou usuário.');
        setIsRegistering(false);
        setUsername(email.trim());
        setPassword('');
      } else {
        setError(data.error);
      }
    } catch (err) {
      setError('Erro de conexão com o servidor.');
    } finally {
      setLoading(false);
    }
  };

  const { greeting, invite } = periodOfDay(now);
  const subtitle = isForgot
    ? 'Vamos recuperar o seu acesso.'
    : isRegistering
      ? 'Cadastre sua casa e comece a atender em minutos.'
      : invite;

  return (
    <div style={{ height: '100vh', display: 'flex', fontFamily: "'Segoe UI', system-ui, sans-serif", backgroundColor: '#FFF8F0' }}>
      <style>{SCENE_CSS}</style>
      <RestaurantScene />

      <main style={{
        flex: 1, minWidth: 0, overflowY: 'auto', display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '32px 24px',
        background: 'radial-gradient(circle at 85% 10%, #FFE6C7 0%, transparent 45%), radial-gradient(circle at 10% 95%, #F3E5FF 0%, transparent 40%), #FFF8F0',
      }}>
      <div style={{ width: '100%', maxWidth: '420px', backgroundColor: 'white', padding: '36px 40px', borderRadius: '18px', boxShadow: '0 20px 50px rgba(94, 52, 22, 0.14)', border: '1px solid #F3E4D3' }}>

        <div style={{ textAlign: 'center', marginBottom: '26px' }}>
          <img src={`${import.meta.env.BASE_URL}logo.png`} alt="Savora" style={{ width: 72, height: 72, objectFit: 'contain', display: 'block', margin: '0 auto 10px' }} />
          <h2 style={{ margin: 0, color: '#3B1D0E', fontFamily: "Georgia, 'Times New Roman', serif", fontSize: 26 }}>
            {isRegistering ? 'Bem-vindo ao Savora' : `${greeting}!`}
          </h2>
          <p style={{ margin: '6px 0 0 0', color: '#8A6A55', fontSize: '14px' }}>{subtitle}</p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '16px auto 0', maxWidth: 220, color: '#D9A066' }}>
            <span style={{ flex: 1, height: 1, background: '#EBD5BD' }} />
            <UtensilsCrossed size={16} />
            <span style={{ flex: 1, height: 1, background: '#EBD5BD' }} />
          </div>
        </div>

        {isForgot ? (
          <ForgotPassword
            initialIdentifier={username}
            initialSlug={restaurantSlug}
            onCancel={() => setIsForgot(false)}
            onDone={(identifier, slug) => {
              setIsForgot(false);
              setUsername(identifier);
              setRestaurantSlug(slug);
              setPassword('');
              setError('');
              showAlert('Senha redefinida! Entre com a nova senha.');
            }}
          />
        ) : (<>
        {error && <div style={{ backgroundColor: '#FFEBEE', color: '#C62828', padding: '10px', borderRadius: '6px', marginBottom: '20px', fontSize: '14px', textAlign: 'center' }}>{error}</div>}

        <form onSubmit={isRegistering ? handleRegister : handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>

          {isRegistering && (
            <>
              {/* Campo Nome do Restaurante */}
              <div>
                <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#666' }}>NOME DO RESTAURANTE</label>
                <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #CCC', borderRadius: '6px', overflow: 'hidden', marginTop: 5 }}>
                  <div style={{ padding: '12px', background: '#F9FAFB', color: '#999' }}><Store size={18} /></div>
                  <input
                    required
                    value={restaurantName} onChange={e => setRestaurantName(e.target.value)}
                    placeholder="Ex: Cantinho dos Sabores"
                    style={{ flex: 1, padding: '12px', border: 'none', outline: 'none' }}
                  />
                </div>
              </div>

              {/* Campo Nome do Dono */}
              <div>
                <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#666' }}>SEU NOME (ADMIN)</label>
                <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #CCC', borderRadius: '6px', overflow: 'hidden', marginTop: 5 }}>
                  <div style={{ padding: '12px', background: '#F9FAFB', color: '#999' }}><User size={18} /></div>
                  <input
                    required
                    value={ownerName} onChange={e => setOwnerName(e.target.value)}
                    placeholder="Ex: João da Silva"
                    style={{ flex: 1, padding: '12px', border: 'none', outline: 'none' }}
                  />
                </div>
              </div>
            </>
          )}

          {/* Campo do @ do Restaurante */}
          {!loginByEmail && <div>
            <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#666' }}>CÓDIGO DO RESTAURANTE (@)</label>
            <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #CCC', borderRadius: '6px', overflow: 'hidden', marginTop: 5 }}>
              <div style={{ padding: '12px', background: '#EEE', color: '#666', fontWeight: 'bold' }}>@</div>
              <input
                required
                value={restaurantSlug} onChange={e => setRestaurantSlug(e.target.value)}
                placeholder="ex: cantinhosabores"
                style={{ flex: 1, padding: '12px', border: 'none', outline: 'none' }}
              />
            </div>
          </div>}

          {/* Campo Usuário */}
          <div>
            <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#666' }}>{isRegistering ? 'USUÁRIO DE ACESSO' : 'EMAIL OU USUÁRIO'}</label>
            <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #CCC', borderRadius: '6px', overflow: 'hidden', marginTop: 5 }}>
              <div style={{ padding: '12px', background: '#F9FAFB', color: '#999' }}><User size={18} /></div>
              <input
                required
                value={username} onChange={e => setUsername(e.target.value)}
                placeholder={isRegistering ? 'ex: joao' : 'seu@email.com ou usuário'}
                autoComplete="username"
                style={{ flex: 1, padding: '12px', border: 'none', outline: 'none' }}
              />
            </div>
          </div>

          {isRegistering && (
            <div>
              <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#666' }}>EMAIL</label>
              <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #CCC', borderRadius: '6px', overflow: 'hidden', marginTop: 5 }}>
                <div style={{ padding: '12px', background: '#F9FAFB', color: '#999' }}><Mail size={18} /></div>
                <input
                  required type="email" maxLength={254}
                  value={email} onChange={e => setEmail(e.target.value)}
                  placeholder="seu@email.com"
                  autoComplete="email"
                  style={{ flex: 1, padding: '12px', border: 'none', outline: 'none' }}
                />
              </div>
              <span style={{ fontSize: '11px', color: '#999' }}>Você poderá entrar só com este email e a senha.</span>
            </div>
          )}

          {/* Campo Senha */}
          <div>
            <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#666' }}>SENHA</label>
            <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #CCC', borderRadius: '6px', overflow: 'hidden', marginTop: 5 }}>
              <div style={{ padding: '12px', background: '#F9FAFB', color: '#999' }}><Lock size={18} /></div>
              <input
                required type="password" minLength={isRegistering ? 8 : undefined} maxLength={72}
                value={password} onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                style={{ flex: 1, padding: '12px', border: 'none', outline: 'none' }}
              />
            </div>
          </div>

          <button
            type="submit" disabled={loading}
            style={{
              marginTop: '10px', padding: '15px', backgroundColor: '#6200EE', color: 'white',
              border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer',
              display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '10px'
            }}
          >
            {loading ? 'Aguarde...' : isRegistering ? <>CADASTRAR RESTAURANTE <ArrowRight size={18} /></> : <>ENTRAR <ArrowRight size={18} /></>}
          </button>
        </form>

        {!isRegistering && (
          <div style={{ marginTop: '12px', textAlign: 'center' }}>
            <button
              type="button"
              onClick={() => { setIsForgot(true); setError(''); }}
              style={{ background: 'none', border: 'none', color: '#666', cursor: 'pointer', fontSize: '13px', textDecoration: 'underline' }}
            >
              Esqueci minha senha
            </button>
          </div>
        )}

        <div style={{ marginTop: '20px', textAlign: 'center' }}>
          <button
            type="button"
            onClick={() => {
              setIsRegistering(!isRegistering);
              setError('');
            }}
            style={{ background: 'none', border: 'none', color: '#6200EE', fontWeight: 'bold', cursor: 'pointer', fontSize: '14px', textDecoration: 'underline' }}
          >
            {isRegistering ? 'Já tem uma conta? Faça Login' : 'Novo por aqui? Cadastre seu Restaurante'}
          </button>
        </div>
        </>)}
      </div>
      </main>
    </div>
  );
};
