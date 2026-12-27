const { contextBridge, ipcRenderer } = require('electron');

// Expõe uma API segura para o React usar
contextBridge.exposeInMainWorld('electronAPI', {
    getPrinters: () => ipcRenderer.invoke('get-printers'),
    imprimirTextoBruto: (texto, printerName, paperSize) => ipcRenderer.invoke('imprimir-texto-bruto', texto, printerName, paperSize),
    imprimirDadosPos: (data, printerName, paperSize) => ipcRenderer.invoke('imprimir-dados-pos', data, printerName, paperSize),
    print: (content, printerName, paperSize) => ipcRenderer.invoke('print', content, printerName, paperSize),
    // Atualização automática: { state: 'idle' | 'downloading' | 'ready', version?, percent? }
    getUpdateStatus: () => ipcRenderer.invoke('get-update-status'),
    installUpdate: () => ipcRenderer.invoke('install-update'),
    onUpdateStatus: (callback) => {
        const listener = (_event, status) => callback(status);
        ipcRenderer.on('update-status', listener);
        return () => ipcRenderer.removeListener('update-status', listener);
    }
});
