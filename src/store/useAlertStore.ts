import { create } from 'zustand';

interface AlertState {
    isOpen: boolean;
    title: string;
    message: string;
    type: 'alert' | 'confirm';
    onConfirm: (() => void) | null;
    onCancel: (() => void) | null;
    showAlert: (message: string, title?: string) => void;
    showConfirm: (message: string, onConfirm: () => void, title?: string, onCancel?: () => void) => void;
    close: () => void;
}

export const useAlertStore = create<AlertState>((set) => ({
    isOpen: false,
    title: '',
    message: '',
    type: 'alert',
    onConfirm: null,
    onCancel: null,
    showAlert: (message, title = 'Aviso') => set({
        isOpen: true,
        type: 'alert',
        title,
        message,
        onConfirm: null,
        onCancel: null
    }),
    showConfirm: (message, onConfirm, title = 'Confirmar', onCancel) => set({
        isOpen: true,
        type: 'confirm',
        title,
        message,
        onConfirm,
        onCancel: onCancel || null
    }),
    close: () => set({ isOpen: false, onConfirm: null, onCancel: null })
}));
