import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { toast } from 'sonner';

type UserType = 'customer' | 'owner';

export default function LoginScreen() {
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  
  const [isSignUp, setIsSignUp] = useState(false);
  const [userType, setUserType] = useState<UserType>('customer');

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (isSignUp) {
        // --- CADASTRO ---
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              role: userType // Envia 'customer' ou 'owner' baseado na escolha
            }
          }
        });
        if (error) throw error;
        toast.success('Cadastro realizado! Verifique seu email.');
      } else {
        // --- LOGIN ---
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        toast.success('Login realizado!');
      }
    } catch (error: any) {
      toast.error(error.message || 'Erro na autenticação');
    } finally {
      setLoading(false);
    }
  };

  // Define as cores baseado na escolha
  const activeColor = userType === 'owner' ? 'emerald' : 'violet';
  const bgColor = userType === 'owner' 
    ? 'bg-gradient-to-br from-emerald-600 to-teal-800' 
    : 'bg-gradient-to-br from-violet-600 to-indigo-800';

  return (
    <div className={`min-h-screen flex items-center justify-center p-4 transition-all duration-500 ${bgColor}`}>
      <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden backdrop-blur-sm bg-opacity-95">
        
        {/* Cabeçalho */}
        <div className="p-8 text-center pb-6">
          <div className="text-5xl mb-4 animate-bounce-slow">
            {isSignUp && userType === 'owner' ? '👨‍🍳' : '🍽️'}
          </div>
          <h1 className="text-2xl font-bold text-gray-800">
            {isSignUp && userType === 'owner' ? 'Parceiro Estabelecimento' : 'App Restaurante'}
          </h1>
          <p className="text-gray-500 text-sm mt-2">
            {isSignUp ? 'Escolha seu perfil abaixo' : 'Bem-vindo de volta'}
          </p>
        </div>

        {/* SELEÇÃO DE TIPO (Apenas no Cadastro) */}
        {isSignUp && (
          <div className="flex px-8 gap-4 mb-2">
            <button
              type="button"
              onClick={() => setUserType('customer')}
              className={`flex-1 p-3 rounded-xl border-2 transition-all flex flex-col items-center gap-1 ${
                userType === 'customer'
                  ? 'border-violet-500 bg-violet-50 text-violet-700'
                  : 'border-gray-100 bg-gray-50 text-gray-400 hover:bg-gray-100'
              }`}
            >
              <span className="text-xs font-bold uppercase">Consumidor</span>
            </button>

            <button
              type="button"
              onClick={() => setUserType('owner')}
              className={`flex-1 p-3 rounded-xl border-2 transition-all flex flex-col items-center gap-1 ${
                userType === 'owner'
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                  : 'border-gray-100 bg-gray-50 text-gray-400 hover:bg-gray-100'
              }`}
            >
              <span className="text-xs font-bold uppercase">Estabelecimento</span>
            </button>
          </div>
        )}

        {/* Formulário */}
        <form onSubmit={handleAuth} className="p-8 pt-2 space-y-5">
          <div>
            <label className="block text-xs font-bold text-gray-600 uppercase mb-1 ml-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-transparent focus:ring-2 focus:ring-opacity-50 transition-all outline-none"
              style={{ ['--tw-ring-color' as any]: `var(--colors-${activeColor}-500)` }}
              placeholder="exemplo@email.com"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-600 uppercase mb-1 ml-1">Senha</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-transparent focus:ring-2 focus:ring-opacity-50 transition-all outline-none"
              placeholder="••••••••"
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`w-full py-4 rounded-xl text-white font-bold text-lg shadow-lg transition-transform active:scale-[0.98] flex items-center justify-center gap-2
              ${userType === 'owner' && isSignUp ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-200' : 'bg-violet-600 hover:bg-violet-700 shadow-violet-200'}
            `}
          >
            {loading ? (
              <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : isSignUp ? (
              'Criar Conta'
            ) : (
              'Entrar'
            )}
          </button>
        </form>

        {/* Rodapé (Alternar Login/Cadastro) */}
        <div className="bg-gray-50 p-4 text-center border-t border-gray-100">
          <p className="text-sm text-gray-600">
            {isSignUp ? 'Já possui cadastro?' : 'Novo por aqui?'}
            <button
              onClick={() => {
                setIsSignUp(!isSignUp);
                setUserType('customer'); // Reseta para cliente ao trocar
              }}
              className={`ml-2 font-bold hover:underline ${
                isSignUp && userType === 'owner' ? 'text-emerald-600' : 'text-violet-600'
              }`}
            >
              {isSignUp ? 'Fazer Login' : 'Criar Conta'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}