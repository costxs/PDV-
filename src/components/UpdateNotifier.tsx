import { useEffect } from 'react';
import { toast } from 'sonner';

type UpdateStatus = { state: 'idle' | 'downloading' | 'ready'; version?: string; percent?: number };

const TOAST_ID = 'savora-update';

/**
 * Avisa quando uma versão nova do Savora foi baixada (só no executável instalado).
 * O aviso fica na tela até o usuário escolher: reiniciar agora ou atualizar ao fechar o programa.
 */
export function UpdateNotifier() {
    useEffect(() => {
        const api = (window as any).electronAPI;
        if (!api?.onUpdateStatus) return;

        const show = (status: UpdateStatus) => {
            if (status?.state !== 'ready') return;
            toast.info(`Nova versão do Savora${status.version ? ` (${status.version})` : ''} pronta`, {
                id: TOAST_ID,
                description: 'Reinicie para atualizar. Se preferir, ela é instalada quando você fechar o programa.',
                duration: Infinity,
                action: {
                    label: 'Reiniciar e atualizar',
                    onClick: () => api.installUpdate(),
                },
                cancel: { label: 'Depois', onClick: () => undefined },
            });
        };

        api.getUpdateStatus?.().then(show).catch(() => undefined);
        return api.onUpdateStatus(show);
    }, []);

    return null;
}
