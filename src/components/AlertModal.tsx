import { useAlertStore } from '../store/useAlertStore';
import { Modal } from './ui';

export const AlertModal = () => {
    const { isOpen, title, message, type, onConfirm, onCancel, close } = useAlertStore();
    if (!isOpen) return null;

    // Fecha antes de agir: a ação pode abrir outro aviso, que não pode sumir junto.
    const answer = (action: (() => void) | null) => { close(); action?.(); };
    const asking = type === 'confirm';
    return (
        <Modal
            title={title} onClose={() => answer(asking ? onCancel : null)} width={440} z={11000}
            footer={<>
                {asking && <button type="button" className="sv-btn plain" onClick={() => answer(onCancel)}>Não</button>}
                <button type="button" autoFocus className="sv-btn" onClick={() => answer(onConfirm)}>{asking ? 'Sim' : 'Entendi'}</button>
            </>}
        >
            <p style={{ fontSize: 16 }}>{message}</p>
        </Modal>
    );
};
