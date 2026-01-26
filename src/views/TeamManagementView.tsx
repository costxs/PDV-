import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { toast } from 'sonner';
import { Shield, User, Search } from 'lucide-react';

interface Profile {
  id: string;
  name: string;
  email: string;
  role: 'owner' | 'cook' | 'waiter' | 'customer';
}

export default function TeamManagementView() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchProfiles();
  }, []);

  const fetchProfiles = async () => {
    try {
      // Nota: Em produção, você deve ter políticas RLS que permitam apenas 'owner' ler todos os perfis
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('name');
      
      if (error) throw error;
      setProfiles(data || []);
    } catch (error) {
      console.error('Erro ao buscar equipe:', error);
      toast.error('Erro ao carregar lista de usuários');
    } finally {
      setLoading(false);
    }
  };

  const handleRoleUpdate = async (userId: string, newRole: string) => {
    const previousProfiles = [...profiles];
    
    // Otimistic update
    setProfiles(profiles.map(p => 
      p.id === userId ? { ...p, role: newRole as any } : p
    ));

    try {
      const { error } = await supabase
        .from('profiles')
        .update({ role: newRole })
        .eq('id', userId);

      if (error) throw error;
      toast.success('Cargo atualizado com sucesso');
    } catch (error) {
      console.error('Erro ao atualizar cargo:', error);
      toast.error('Erro ao salvar alteração');
      setProfiles(previousProfiles); // Rollback
    }
  };

  const filteredProfiles = profiles.filter(p => 
    p.name?.toLowerCase().includes(searchTerm.toLowerCase()) || 
    p.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getRoleBadgeColor = (role: string) => {
    switch(role) {
      case 'owner': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      case 'cook': return 'bg-orange-100 text-orange-700 border-orange-200';
      case 'waiter': return 'bg-blue-100 text-blue-700 border-blue-200';
      default: return 'bg-gray-100 text-gray-600 border-gray-200';
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
            <Shield className="text-violet-600" />
            Gestão de Equipe
          </h1>
          <p className="text-gray-500 mt-1">Gerencie os cargos e permissões dos usuários do sistema</p>
        </div>

        <div className="relative">
          <input
            type="text"
            placeholder="Buscar por nome ou email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 pr-4 py-2 rounded-lg border border-gray-200 focus:border-violet-500 focus:ring-2 focus:ring-violet-200 transition-all outline-none w-64"
          />
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="p-12 flex justify-center">
            <div className="w-8 h-8 border-4 border-violet-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  <th className="px-6 py-4">Usuário</th>
                  <th className="px-6 py-4">Email</th>
                  <th className="px-6 py-4">Cargo Atual</th>
                  <th className="px-6 py-4">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredProfiles.map((profile) => (
                  <tr key={profile.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center text-gray-500 font-bold">
                          {profile.name?.charAt(0).toUpperCase() || <User size={20} />}
                        </div>
                        <span className="font-medium text-gray-700">{profile.name || 'Sem nome'}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-gray-600">{profile.email}</td>
                    <td className="px-6 py-4">
                      <span className={`px-3 py-1 rounded-full text-xs font-bold border ${getRoleBadgeColor(profile.role)}`}>
                        {profile.role === 'owner' ? 'Dono' : 
                         profile.role === 'cook' ? 'Cozinha' : 
                         profile.role === 'waiter' ? 'Garçom' : 'Cliente'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <select
                        value={profile.role}
                        onChange={(e) => handleRoleUpdate(profile.id, e.target.value)}
                        className="px-3 py-2 rounded-lg border border-gray-200 bg-white text-sm focus:border-violet-500 focus:ring-2 focus:ring-violet-200 outline-none cursor-pointer"
                      >
                        <option value="customer">Cliente</option>
                        <option value="waiter">Garçom</option>
                        <option value="cook">Cozinheiro</option>
                        <option value="owner">Dono / Admin</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            
            {filteredProfiles.length === 0 && (
              <div className="p-12 text-center text-gray-400">
                Nenhum usuário encontrado.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
