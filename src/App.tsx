import { useEffect, useState } from 'react';
import { Toaster } from 'sonner';
import { KitchenMonitor } from './screens/KitchenMonitor';
import LoginScreen from './screens/LoginScreen';
import PDVMainScreen from './screens/PDVScreen';
import { SettingsView } from './screens/SettingsView';
import { PrintListener } from './components/PrintListener';
import { UpdateNotifier } from './components/UpdateNotifier';
import { AlertModal } from './components/AlertModal';
import { SubscriptionGate } from './components/Subscription';

type UserRole = 'owner' | 'cook' | 'waiter' | 'cashier' | 'customer';
type AppView = 'main' | 'settings';

function App() {
  const [session, setSession] = useState<any>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentView, setCurrentView] = useState<AppView>('main');

  useEffect(() => {
    // Check active session from LocalStorage
    const storedUser = localStorage.getItem('pdv_user');
    if (storedUser) {
      const user = JSON.parse(storedUser);
      setSession(user);

      // Mapeamento temporário de roles se necessário
      const appRole =
        (user.role === 'ADMIN' || user.role === 'MANAGER') ? 'owner' :
          user.role === 'WAITER' ? 'waiter' :
            user.role === 'KITCHEN' ? 'cook' :
              user.role === 'CASHIER' ? 'cashier' :
                'customer';

      setRole(appRole as UserRole);
    }
    setLoading(false);
  }, []);

  const handleLoginSuccess = (user: any) => {
    setSession(user);
    const appRole =
      (user.role === 'ADMIN' || user.role === 'MANAGER') ? 'owner' :
        user.role === 'WAITER' ? 'waiter' :
          user.role === 'KITCHEN' ? 'cook' :
            user.role === 'CASHIER' ? 'cashier' :
              'customer';
    setRole(appRole as UserRole);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#5B2A86]">
        <div className="w-8 h-8 border-4 border-white border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!session) {
    return (
      <>
        <Toaster position="bottom-center" toastOptions={{ classNames: { toast: 'sv-toast' } }} />
        <UpdateNotifier />
        <AlertModal />
        <LoginScreen onLoginSuccess={handleLoginSuccess} />
      </>
    );
  }

  if (currentView === 'settings') {
    return (
      <SubscriptionGate>
        <Toaster position="bottom-center" toastOptions={{ classNames: { toast: 'sv-toast' } }} />
        <UpdateNotifier />
        <AlertModal />
        <SettingsView onClose={() => setCurrentView('main')} />
      </SubscriptionGate>
    );
  }

  return (
    <SubscriptionGate>
      <Toaster position="bottom-center" toastOptions={{ classNames: { toast: 'sv-toast' } }} />
      <UpdateNotifier />
      <PrintListener />
      <AlertModal />
      {role === 'cook' ? (
        <KitchenMonitor onOpenSettings={() => setCurrentView('settings')} />
      ) : role === 'waiter' ? (
        <PDVMainScreen mode="waiter" onOpenSettings={() => setCurrentView('settings')} />
      ) : role === 'owner' ? (
        <PDVMainScreen mode="admin" onOpenSettings={() => setCurrentView('settings')} />
      ) : role === 'cashier' ? (
        <PDVMainScreen mode="cashier" onOpenSettings={() => setCurrentView('settings')} />
      ) : (
        <PDVMainScreen mode="customer" onOpenSettings={() => setCurrentView('settings')} />
      )}
    </SubscriptionGate>
  );
}

export default App;
