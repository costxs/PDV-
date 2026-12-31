import { useState } from 'react';
import { Notice, brl } from '../components/ui';
import { api, useLoad } from '../lib/api';
import { ShiftTabs } from './SalesView';

/** Gorjetas do caixa aberto, por garçom. */
export const TipsView = ({ shifts }: { shifts: any[] }) => {
    const [shift, setShift] = useState<any>(null);
    const { data: tips, error, reload } = useLoad<{ total: number; byWaiter: { waiterId: string; name: string; amount: number }[] }>(
        () => api(`/cashier/tips${shift ? `?start=${shift.startTime}&end=${shift.endTime}` : ''}`), [shift], { live: true });
    const top = Math.max(1, ...(tips?.byWaiter.map((w) => w.amount) ?? []));

    return (
        <div style={{ maxWidth: 820 }}>
            <div style={{ marginBottom: 20 }}><ShiftTabs shifts={shifts} value={shift} onChange={setShift} /></div>
            {!tips ? <div className="sv-card"><Notice error={error} onRetry={reload}>Carregando as gorjetas...</Notice></div> : (
                <>
                    <div className="sv-numbers" style={{ gridTemplateColumns: '1.5fr 1fr' }}>
                        <div><span>Gorjetas do caixa atual</span><strong>{brl(tips.total)}</strong></div>
                        <div><span>Pessoas</span><strong>{tips.byWaiter.length}</strong></div>
                    </div>
                    <div className="sv-card">
                        {tips.byWaiter.length === 0 ? <Notice>Nenhuma gorjeta neste caixa ainda. Ela entra quando a mesa é fechada.</Notice> : (
                            <div className="sv-rank">
                                {tips.byWaiter.map((w) => (
                                    <div key={w.waiterId}>
                                        <div><span>{w.name}</span><strong>{brl(w.amount)}</strong></div>
                                        <i style={{ width: `${(w.amount / top) * 100}%`, background: '#557550' }} />
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </>
            )}
        </div>
    );
};
