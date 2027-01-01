import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export interface PrinterConfig {
    id: number;
    name: string;
    interface: string;
    printerName: string;
    tableControl: boolean;
    kitchens: string[];
    paperSize?: '58mm' | '80mm'; // Novo: Suporte para 58mm ou 80mm
}

export interface PrintOptions {
    restaurantName: string;
    cnpj?: string; // Só letras e números, sem pontuação
    footerMessage: string;
    topSpace?: number; // Espaço em branco no topo do papel, em mm
}

interface SettingsState {
    printers: PrinterConfig[];
    printOptions: PrintOptions;
    addPrinter: (printer: PrinterConfig) => void;
    removePrinter: (id: number) => void;
    updatePrinter: (printer: PrinterConfig) => void;
    updatePrintOptions: (options: Partial<PrintOptions>) => void;
}

export const useSettingsStore = create<SettingsState>()(
    persist(
        (set) => ({
            printers: [],
            printOptions: {
                restaurantName: '',
                cnpj: '',
                footerMessage: 'OBRIGADO PELA PREFERENCIA!'
            },
            addPrinter: (printer) => set((state) => ({ printers: [...state.printers, printer] })),
            removePrinter: (id) => set((state) => ({ printers: state.printers.filter((p) => p.id !== id) })),
            updatePrinter: (printer) =>
                set((state) => ({
                    printers: state.printers.map((p) => (p.id === printer.id ? printer : p)),
                })),
            updatePrintOptions: (options) =>
                set((state) => ({
                    printOptions: { ...state.printOptions, ...options }
                })),
        }),
        {
            name: 'pdv-settings-storage',
            // v1: o nome padrão antigo (OURO BRANCO) nunca foi escolhido pelo restaurante; sai das impressões.
            version: 1,
            migrate: (persisted: any) => {
                if (persisted?.printOptions?.restaurantName === 'OURO BRANCO') persisted.printOptions.restaurantName = '';
                return persisted;
            },
            storage: createJSONStorage(() => localStorage),
        }
    )
);
