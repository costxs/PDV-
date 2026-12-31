import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Notice } from '../components/ui';
import { SalviaLogo } from '../components/SalviaLogo';
import { api, useLoad } from '../lib/api';

interface KitchenOrder {
    id: number;
    tableNum: number | null;
    clientName: string | null;
    kitchenStatus: 'PENDING' | 'PREPARING' | 'READY' | 'DELIVERED';
    createdAt: string;
    items: { id: number; quantity: number; observation?: string | null; product: { name: string } }[];
}

const LANES = [
    { id: 'PENDING', title: 'Chegou', look: '', next: 'PREPARING', action: 'Começar a preparar', button: '', empty: 'Nenhum pedido novo.' },
    { id: 'PREPARING', title: 'Preparando', look: 'now', next: 'READY', action: 'Está pronto', button: 'leaf', empty: 'Nada no fogo agora.' },
    { id: 'READY', title: 'Pronto', look: 'done', next: 'DELIVERED', action: 'Entregue na mesa', button: 'plain', empty: 'Nenhum prato esperando.' },
];
const LATE_MINUTES = 20;

const waited = (minutes: number) => minutes < 1 ? 'agora' : minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, '0')}`;

/** `onOpenSettings` só vem quando o cozinheiro usa a tela sozinha, sem o menu do PDV. */
export const KitchenMonitor = ({ onOpenSettings }: { onOpenSettings?: () => void }) => {
    const { data: orders, error, reload } = useLoad<KitchenOrder[]>(() => api('/kitchen/orders'), [], { every: 10000, live: true });
    const [moving, setMoving] = useState<number | null>(null);
    const [now, setNow] = useState(Date.now());

    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 15000);
        return () => clearInterval(timer);
    }, []);

    const move = async (id: number, status: string) => {
        setMoving(id);
        try {
            await api(`/kitchen/orders/${id}/status`, 'PATCH', { status });
            await reload();
        } catch (e) {
            toast.error((e as Error).message);
        } finally {
            setMoving(null);
        }
    };

    return (
        <div className="sv-kitchen" style={onOpenSettings ? { height: '100vh' } : undefined}>
            <div className="sv-head">
                {onOpenSettings ? <SalviaLogo height={44} /> : <h1>Cozinha</h1>}
                {onOpenSettings && (
                    <div className="sv-actions">
                        <button type="button" className="sv-btn plain" onClick={onOpenSettings}>Ajustes</button>
                        <button type="button" className="sv-btn plain" onClick={() => { localStorage.removeItem('pdv_user'); localStorage.removeItem('pdv_token'); window.location.reload(); }}>Sair</button>
                    </div>
                )}
            </div>
            {!orders ? <Notice error={error} onRetry={reload}>Carregando os pedidos...</Notice> : (
                <div className="sv-lanes">
                    {LANES.map((lane) => {
                        const list = orders.filter((o) => o.kitchenStatus === lane.id);
                        return (
                            <section key={lane.id} className={`sv-lane ${lane.look}`} aria-label={lane.title}>
                                <h2>{lane.title}<span>{list.length}</span></h2>
                                <div>
                                    {list.length === 0 && <p style={{ padding: '20px 8px', color: '#4A3560', fontSize: '16px', textAlign: 'center' }}>{lane.empty}</p>}
                                    {list.map((order) => {
                                        const minutes = Math.max(0, Math.floor((now - new Date(order.createdAt).getTime()) / 60000));
                                        return (
                                            <article key={order.id} className="sv-ticket">
                                                <header>
                                                    <strong>{order.tableNum ? `Mesa ${order.tableNum}` : 'Balcão'}</strong>
                                                    <span className={`sv-tag ${minutes >= LATE_MINUTES && lane.id !== 'READY' ? 'off' : 'quiet'}`} style={{ fontSize: '16px' }}>{waited(minutes)}</span>
                                                </header>
                                                <ul>
                                                    {order.items.map((item) => (
                                                        <li key={item.id}><b>{item.quantity}x</b>{item.product.name}{item.observation && <p>{item.observation}</p>}</li>
                                                    ))}
                                                </ul>
                                                <button type="button" className={`sv-btn big wide ${lane.button}`} disabled={moving === order.id} onClick={() => move(order.id, lane.next)}>{lane.action}</button>
                                            </article>
                                        );
                                    })}
                                </div>
                            </section>
                        );
                    })}
                </div>
            )}
        </div>
    );
};
