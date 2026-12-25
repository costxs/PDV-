import React, { useState } from 'react';
import { Store, User, Lock, ArrowRight } from 'lucide-react';
import { useAlertStore } from '../store/useAlertStore';

import { API_URL } from '../config';

export default function LoginScreen({ onLoginSuccess }: any) {
  const [restaurantSlug, setRestaurantSlug] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [restaurantName, setRestaurantName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const { showAlert } = useAlertStore();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    // Remove o "@" se o usuário digitar sem querer
    const cleanSlug = restaurantSlug.replace('@', '');

    try {
      const res = await fetch(`${API_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ restaurantSlug: cleanSlug, username, password })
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
          username,
          password
        })
      });

      const data = await res.json();

      if (res.ok) {
        showAlert('Restaurante criado com sucesso! Faça o login agora.');
        setIsRegistering(false);
      } else {
        setError(data.error);
      }
    } catch (err) {
      setError('Erro de conexão com o servidor.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ height: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'center', backgroundColor: '#F0F2F5', fontFamily: 'sans-serif' }}>
      <div style={{ width: '400px', backgroundColor: 'white', padding: '40px', borderRadius: '12px', boxShadow: '0 10px 30px rgba(0,0,0,0.1)' }}>

        <div style={{ textAlign: 'center', marginBottom: '30px' }}>
          <div style={{ width: 60, height: 60, backgroundColor: '#6200EE', borderRadius: 12, display: 'flex', justifyContent: 'center', alignItems: 'center', margin: '0 auto 15px', color: 'white' }}>
            <Store size={32} />
          </div>
          <h2 style={{ margin: 0, color: '#8e05f7ff' }}>Savora</h2>
          <p style={{ margin: '5px 0 0 0', color: '#666', fontSize: '14px' }}>Acesse seu ambiente de trabalho</p>
        </div>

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
          <div>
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
          </div>

          {/* Campo Usuário */}
          <div>
            <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#666' }}>{isRegistering ? 'USUÁRIO DE ACESSO' : 'USUÁRIO'}</label>
            <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #CCC', borderRadius: '6px', overflow: 'hidden', marginTop: 5 }}>
              <div style={{ padding: '12px', background: '#F9FAFB', color: '#999' }}><User size={18} /></div>
              <input
                required
                value={username} onChange={e => setUsername(e.target.value)}
                placeholder="Seu usuário"
                style={{ flex: 1, padding: '12px', border: 'none', outline: 'none' }}
              />
            </div>
          </div>

          {/* Campo Senha */}
          <div>
            <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#666' }}>SENHA</label>
            <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #CCC', borderRadius: '6px', overflow: 'hidden', marginTop: 5 }}>
              <div style={{ padding: '12px', background: '#F9FAFB', color: '#999' }}><Lock size={18} /></div>
              <input
                required type="password"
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
      </div>
    </div>
  );
};
