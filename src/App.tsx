import { useState, useEffect } from 'react';
import { supabase } from './lib/supabase';
import { Session } from '@supabase/supabase-js';
import PDVMainScreen from './screens/PDVScreen';
import LoginScreen from './screens/LoginScreen';
import { KitchenMonitor } from './screens/KitchenMonitor';
import SettingsView from './views/SettingsView';
import { Toaster } from 'sonner';

type UserRole = 'owner' | 'cook' | 'waiter' | 'customer';
type AppView = 'main' | 'settings';

function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentView, setCurrentView] = useState<AppView>('main');

  useEffect(() => {
    // Check active session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) fetchUserRole(session.user.id);
      else setLoading(false);
    });

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) {
        setLoading(true);
        fetchUserRole(session.user.id);
      } else {
        setRole(null);
        setLoading(false);
        setCurrentView('main');
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchUserRole = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', userId)
        .single();

      if (error) throw error;
      setRole(data?.role as UserRole);
    } catch (error) {
      console.error('Error fetching role:', error);
      setRole('customer'); 
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-violet-600">
        <div className="w-8 h-8 border-4 border-white border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!session) {
    return (
      <>
        <Toaster position="top-center" richColors />
        <LoginScreen />
      </>
    );
  }

  if (currentView === 'settings') {
    return (
      <>
        <Toaster position="top-center" richColors />
        <SettingsView onBack={() => setCurrentView('main')} />
      </>
    );
  }

  return (
    <>
      <Toaster position="top-center" richColors />
      {role === 'cook' ? (
        <KitchenMonitor onOpenSettings={() => setCurrentView('settings')} />
      ) : role === 'waiter' ? (
        <PDVMainScreen mode="waiter" onOpenSettings={() => setCurrentView('settings')} />
      ) : role === 'owner' ? (
        <PDVMainScreen mode="admin" onOpenSettings={() => setCurrentView('settings')} />
      ) : (
        <PDVMainScreen mode="customer" onOpenSettings={() => setCurrentView('settings')} />
      )}
    </>
  );
}

export default App;
