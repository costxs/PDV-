const { contextBridge, ipcRenderer } = require('electron');

// Expõe uma API segura para o React usar
contextBridge.exposeInMainWorld('electronAPI', {
    getPrinters: () => ipcRenderer.invoke('get-printers'),
    imprimirTextoBruto: (texto, printerName, paperSize) => ipcRenderer.invoke('imprimir-texto-bruto', texto, printerName, paperSize),
    imprimirDadosPos: (data, printerName, paperSize) => ipcRenderer.invoke('imprimir-dados-pos', data, printerName, paperSize),
    print: (content, printerName, paperSize) => ipcRenderer.invoke('print', content, printerName, paperSize)
});
