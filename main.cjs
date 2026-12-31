const { app, BrowserWindow, ipcMain, protocol, net, session, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const brandLines = require('./brand-print.cjs');

// Registrar esquema privilegido 'app' antes do app ready
protocol.registerSchemesAsPrivileged([
    {
        scheme: 'app',
        privileges: {
            standard: true,
            secure: true,
            supportFetchAPI: true,
            corsEnabled: true
        }
    }
]);

let mainWindow;

const APP_ORIGIN = app.isPackaged ? 'app://.' : 'http://localhost:5199';

// Não dá para comparar URL.origin: para esquemas próprios como app:// o Node devolve "null"
// e o executável recusava tudo (inclusive listar e usar as impressoras).
const isTrustedUrl = (value) => {
    try {
        const url = new URL(value);
        return `${url.protocol}//${url.host}` === APP_ORIGIN;
    } catch {
        return false;
    }
};

// Só a tela principal do app pode acionar as impressoras.
const handleTrusted = (channel, handler) => {
    ipcMain.handle(channel, (event, ...args) => {
        if (!event.senderFrame || !isTrustedUrl(event.senderFrame.url)) {
            throw new Error('Origem não autorizada');
        }
        return handler(event, ...args);
    });
};

const escapeHtml = (value) => String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

// A biblioteca de impressão renderiza o texto como HTML numa janela com acesso ao Node.
const safePosData = (data) => {
    if (!Array.isArray(data)) throw new Error('Dados de impressão inválidos');
    return data
        .map((line) => {
            if (line?.type === 'text') return { type: 'text', value: escapeHtml(line.value), style: line.style };
            // Logo: a tela só escolhe qual; a imagem é a que vem no programa.
            if (line?.type === 'marca' && Object.hasOwn(brandLines, line.value)) return brandLines[line.value];
            return null;
        })
        .filter(Boolean);
};

const safePaperSize = (paperSize) => (paperSize === '80mm' ? '80mm' : '58mm');

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1280,
        height: 800,
        show: false, // Esconde até carregar
        autoHideMenuBar: true, // Esconde a barra de menus do topo (Arquivo, Editar...)
        backgroundColor: '#000000', // Ou a cor de fundo do seu app para evitar flash branco
        webPreferences: {
            preload: path.join(__dirname, 'preload.cjs'), // Ponte de segurança
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
            devTools: !app.isPackaged // Executável instalado: sem console (F12/Ctrl+Shift+I não abrem)
        }
    });

    // Carrega o seu React
    if (app.isPackaged) {
        mainWindow.loadURL('app://./index.html');
    } else {
        mainWindow.loadURL('http://localhost:5199');
    }

    // Só mostra a tela depois que ela estiver pronta para ser exibida
    mainWindow.once('ready-to-show', () => {
        mainWindow.maximize(); // Maximiza a tela ao abrir (Típico de PDV)
        mainWindow.show();
    });

    if (!app.isPackaged) {
        mainWindow.webContents.on('console-message', (event, level, message) => {
            console.log('[Browser Console]', message);
        });
    }

    mainWindow.webContents.on('will-navigate', (event, url) => {
        if (!isTrustedUrl(url)) event.preventDefault();
    });
    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
        if (url.startsWith('https://')) shell.openExternal(url);
        return { action: 'deny' };
    });

    if (!app.isPackaged) mainWindow.webContents.openDevTools();
}

app.whenReady().then(() => {
    // Registra o handler para o protocolo app:// servir a pasta dist
    protocol.handle('app', (request) => {
        const url = new URL(request.url);
        let pathName = decodeURIComponent(url.pathname);
        if (pathName === '/' || pathName === '') {
            pathName = '/index.html';
        }
        const distRoot = path.join(__dirname, 'dist');
        const filePath = path.resolve(distRoot, `.${pathName}`);
        if (filePath !== distRoot && !filePath.startsWith(distRoot + path.sep)) {
            return new Response('Not found', { status: 404 });
        }
        return net.fetch(pathToFileURL(filePath).toString());
    });

    // A janela de impressão não acessa a rede.
    session.fromPartition('print-window').webRequest.onBeforeRequest((details, callback) => {
        callback({ cancel: !details.url.startsWith('data:') });
    });

    createWindow();
    setupAutoUpdate();

    // --- A MÁGICA DA IMPRESSORA ---
    // Quando o React pedir, o Electron busca as impressoras do Windows
    handleTrusted('get-printers', async () => {
        return await mainWindow.webContents.getPrintersAsync();
    });

    handleTrusted('imprimir-texto-bruto', async (event, texto, printerName = 'Cozinha', rawPaperSize = '58mm') => {
        const paperSize = safePaperSize(rawPaperSize);
        const { PosPrinter } = require('electron-pos-printer');
        const pName = printerName.trim();
        console.log(`[PRINT] Imprimindo via electron-pos-printer: ${pName}`);

        try {
            const printers = await mainWindow.webContents.getPrintersAsync();
            const printerExists = printers.some(p => p.name === pName);

            if (!printerExists) {
                console.error(`[PRINT] Impressora '${pName}' não encontrada no sistema.`);
                return { success: false, error: 'PrinterNotFound' };
            }

            // Limpa caracteres de controle antes de imprimir
            const cleanText = (texto || '').replace(/[\x00-\x09\x0B\x0C\x0E-\x1F\x7F-\x9F]/g, '');
            const linhas = cleanText.split('\n');
            
            const dataToPrint = linhas.map(linha => ({
                type: 'text',
                value: escapeHtml(linha),
                // whiteSpace: 'pre' preserva os espaços em branco para alinhamento e monospace
                style: { fontFamily: "'Courier New', Courier, monospace", fontSize: "13px", fontWeight: "bold", margin: "0", whiteSpace: "pre-wrap", wordBreak: "break-all" }
            }));

            // Removido espaços extras no final para economizar papel

            const options = {
                preview: false,               // Sem tela de pré-visualização
                margins: { marginType: 'none' }, // Remove margens do sistema
                copies: 1,
                printerName: pName,
                timeOutPerLine: 400,
                silent: true,
                pageSize: paperSize === '80mm' ? '76mm' : paperSize // Workaround para drivers 80mm que rejeitam 80000 microns exatos
            };

            await PosPrinter.print(dataToPrint, options);
            console.log('[PRINT] Sucesso via electron-pos-printer!');
            return { success: true };
        } catch (error) {
            console.error('[PRINT] Erro no electron-pos-printer:', error);
            return { success: false, erro: error.toString() };
        }
    });

    handleTrusted('imprimir-dados-pos', async (event, rawData, printerName, rawPaperSize = '58mm') => {
        const paperSize = safePaperSize(rawPaperSize);
        const { PosPrinter } = require('electron-pos-printer');
        const pName = printerName.trim();
        console.log(`[PRINT] Imprimindo dados diretos via electron-pos-printer: ${pName}`);

        try {
            const printers = await mainWindow.webContents.getPrintersAsync();
            const printerExists = printers.some(p => p.name === pName);

            if (!printerExists) {
                console.error(`[PRINT] Impressora '${pName}' não encontrada no sistema.`);
                return { success: false, error: 'PrinterNotFound' };
            }

            const options = {
                preview: false,
                margins: { marginType: 'none' },
                copies: 1,
                printerName: pName,
                timeOutPerLine: 400,
                silent: true,
                pageSize: paperSize === '80mm' ? '76mm' : paperSize
            };

            await PosPrinter.print(safePosData(rawData), options);
            console.log('[PRINT] Sucesso ao imprimir dados diretos!');
            return { success: true };
        } catch (error) {
            console.error('[PRINT] Erro ao imprimir dados diretos:', error);
            return { success: false, erro: error.toString() };
        }
    });

    handleTrusted('print', async (event, content, printerName, paperSize = '58mm') => {
        const printWindow = new BrowserWindow({
            show: false,
            width: 800,
            height: 600,
            webPreferences: {
                partition: 'print-window',
                sandbox: true,
                contextIsolation: true,
                nodeIntegration: false,
                javascript: false
            }
        });

        await printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(content)}`);

        // Verifica se a impressora existe no sistema para não travar num dispositivo apagado
        const printers = await printWindow.webContents.getPrintersAsync();
        const printerExists = printers.some(p => p.name === printerName);

        if (!printerExists) {
            console.error(`Printer ${printerName} not found in system.`);
            printWindow.close();
            return { success: false, error: 'PrinterNotFound' };
        }

        const width = paperSize === '80mm' ? 80000 : 58000;
        const options = {
            silent: true,
            deviceName: printerName,
            color: false,
            margins: { marginType: 'none' }, // Sem margens
            headerFooterEnabled: false,      // Tira qualquer URL ou data que possa bugar
            printBackground: false,          // Impede de imprimir fundos em branco infinitos
            pageSize: { width: width, height: 1000000 } // Buffer longo ajustado para bobina
        };

        return new Promise((resolve) => {
            setTimeout(() => {
                printWindow.webContents.print(options, (success, errorType) => {
                    if (!success) {
                        console.error("Print failed:", errorType);
                        resolve({ success: false, error: errorType });
                    } else {
                        console.log("Print success");
                        resolve({ success: true });
                    }
                    printWindow.close();
                });
            }, 1000);
        });
    });
});

// --- ATUALIZAÇÃO AUTOMÁTICA ---
// O executável instalado procura versões novas nas Releases do GitHub (costxs/PDV-),
// baixa em segundo plano e avisa a tela. A instalação só acontece quando o usuário
// clica em "Reiniciar e atualizar" ou ao fechar o programa.
let updateStatus = { state: 'idle' };
const sendUpdateStatus = (status) => {
    updateStatus = status;
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('update-status', status);
};

function setupAutoUpdate() {
    handleTrusted('get-update-status', () => updateStatus);
    if (!app.isPackaged) {
        handleTrusted('install-update', () => false);
        return;
    }
    let autoUpdater;
    try {
        ({ autoUpdater } = require('electron-updater'));
    } catch (error) {
        console.error('[UPDATE] electron-updater indisponível:', error.message);
        handleTrusted('install-update', () => false);
        return;
    }
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.on('update-available', (info) => sendUpdateStatus({ state: 'downloading', version: info.version }));
    autoUpdater.on('download-progress', (p) => sendUpdateStatus({ ...updateStatus, state: 'downloading', percent: Math.round(p.percent) }));
    autoUpdater.on('update-downloaded', (info) => sendUpdateStatus({ state: 'ready', version: info.version }));
    autoUpdater.on('error', (error) => {
        console.error('[UPDATE] Falha ao verificar/baixar atualização:', error?.message || error);
        if (updateStatus.state === 'downloading') sendUpdateStatus({ state: 'idle' });
    });

    handleTrusted('install-update', () => {
        if (updateStatus.state !== 'ready') return false;
        setImmediate(() => autoUpdater.quitAndInstall(false, true));
        return true;
    });

    const check = () => {
        if (updateStatus.state === 'downloading' || updateStatus.state === 'ready') return;
        autoUpdater.checkForUpdates().catch((error) => console.error('[UPDATE]', error?.message || error));
    };
    setTimeout(check, 10 * 1000);
    setInterval(check, 30 * 60 * 1000); // PDV fica aberto o dia todo: confere a cada 30 min.
}

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
});
