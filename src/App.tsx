import { useState } from 'react';
import { CustomerView } from './components/CustomerView';
import { KitchenView } from './components/KitchenView';
import { AdminView } from './components/AdminView';
import PDVScreen from './screens/PDVScreen';
import { Toaster } from 'sonner';

type ViewState = 'home' | 'client' | 'kitchen' | 'admin' | 'pdv';

function App() {
  const [view, setView] = useState<ViewState>('home');

  return (
    <>
      <Toaster position="top-center" richColors />

      {view === 'home' && (
        <div className="min-h-screen bg-gradient-to-br from-violet-600 to-indigo-700 flex items-center justify-center p-6">
          <div className="max-w-6xl w-full grid md:grid-cols-4 gap-6">
            <button
              onClick={() => setView('client')}
              className="bg-white/10 backdrop-blur-lg hover:bg-white/20 transition-all p-8 md:p-12 rounded-3xl border border-white/20 shadow-xl group text-left"
            >
              <div className="text-5xl md:text-6xl mb-6 group-hover:scale-110 transition-transform duration-300">📱</div>
              <h2 className="text-2xl md:text-3xl font-bold text-white mb-2">Sou Cliente</h2>
              <p className="text-violet-200">Fazer um pedido agora</p>
            </button>

            <button
              onClick={() => setView('kitchen')}
              className="bg-white/10 backdrop-blur-lg hover:bg-white/20 transition-all p-8 md:p-12 rounded-3xl border border-white/20 shadow-xl group text-left"
            >
              <div className="text-5xl md:text-6xl mb-6 group-hover:scale-110 transition-transform duration-300">👨‍🍳</div>
              <h2 className="text-2xl md:text-3xl font-bold text-white mb-2">Sou Cozinha</h2>
              <p className="text-violet-200">Ver pedidos na cozinha</p>
            </button>

            <button
              onClick={() => setView('pdv')}
              className="bg-white/10 backdrop-blur-lg hover:bg-white/20 transition-all p-8 md:p-12 rounded-3xl border border-white/20 shadow-xl group text-left"
            >
              <div className="text-5xl md:text-6xl mb-6 group-hover:scale-110 transition-transform duration-300">💻</div>
              <h2 className="text-2xl md:text-3xl font-bold text-white mb-2">Sou Caixa</h2>
              <p className="text-violet-200">Acessar PDV</p>
            </button>

            <button
              onClick={() => setView('admin')}
              className="bg-white/10 backdrop-blur-lg hover:bg-white/20 transition-all p-8 md:p-12 rounded-3xl border border-white/20 shadow-xl group text-left"
            >
              <div className="text-5xl md:text-6xl mb-6 group-hover:scale-110 transition-transform duration-300">👔</div>
              <h2 className="text-2xl md:text-3xl font-bold text-white mb-2">Sou Gerente</h2>
              <p className="text-violet-200">Gerenciar cardápio</p>
            </button>
          </div>
        </div>
      )}

      {view === 'client' && <CustomerView />}

      {view === 'kitchen' && <KitchenView />}

      {view === 'admin' && <AdminView />}

      {view === 'pdv' && <PDVScreen />}

      {view !== 'home' && (
        <button
          onClick={() => setView('home')}
          className="fixed top-4 right-4 bg-white/90 backdrop-blur shadow-sm p-3 rounded-full hover:bg-white transition-colors z-50 text-2xl"
          title="Voltar ao início"
        >
          🏠
        </button>
      )}
    </>
  );
}

export default App;
