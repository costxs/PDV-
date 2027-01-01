import { useEffect } from 'react';
import { toast } from 'sonner';
import { onServerConnected, onServerEvent, type ServerEvent } from '../lib/events';
import { useSettingsStore } from '../store/useSettingsStore';
import { generatePosBillData, generatePosBillDataHTML, generateKitchenHTML, generateKitchenData } from '../utils/printer';

import { API_URL } from '../config';

export function PrintListener() {
    useEffect(() => {
        // Only run this listener if we are inside the Electron environment.
        if (!(window as any).electronAPI) return;

        console.log('[PrintListener] Escutando pedidos de impressão do restaurante...');

        // Uma comanda pode chegar pelo evento e pela busca de pendentes: imprime uma vez só.
        // Fica guardado no computador para não repetir nada quando o programa é reaberto.
        const HANDLED_KEY = 'pdv_printed_requests';
        const handled = new Set<number>(JSON.parse(localStorage.getItem(HANDLED_KEY) || '[]'));
        const printedIds = [...handled];

        const handle = async (event: ServerEvent) => {
                    if (event.type !== 'print') return;
                    const newRequest = event;
                    if (newRequest.status !== 'pending' && newRequest.status !== 'pending_bill') return;

                    const requestId = newRequest.id;
                    if (handled.has(requestId)) return;
                    handled.add(requestId);
                    console.log('[PrintListener] Nova requisição detectada:', newRequest);

                    try {
                        // O evento já traz mesa, garçom e itens: imprime sem ir à API.
                        // A busca só acontece para eventos sem esses dados.
                        const orderId = newRequest.orderId;
                        let orderData: any = newRequest.items ? { ...newRequest, id: orderId } : null;
                        if (!orderData) {
                            const orderRes = await fetch(`${API_URL}/orders/${orderId}`);
                            if (orderRes.status === 404) return; // Pedido excluído antes da impressão.
                            if (!orderRes.ok) throw new Error('Erro ao buscar pedido na API');
                            orderData = await orderRes.json();
                        }

                        const itemsData = orderData.items || [];

                        const isBill = newRequest.status === 'pending_bill';
                        const tableNumber = orderData.tableNum || '?';
                        const waiterName = orderData.waiterName || 'Não informado';

                        let receiptText = '';
                        let baseOptionsForBill: any = null;

                        if (isBill) {
                            // --- CONFERÊNCIA DE MESA ---
                            // Dispara evento para o PDVScreen local saber que a mesa está pagando (roxa)
                            window.dispatchEvent(new CustomEvent('table-billing', { detail: { tableNum: orderData.tableNum } }));

                            baseOptionsForBill = {
                                tableNum: tableNumber,
                                items: itemsData.map((item: any) => ({
                                    name: item.product?.name || item.name || 'Item',
                                    quantity: Number(item.quantity) || 1,
                                    price: Number(item.price) || 0
                                })),
                                orderId: orderData.id || orderId,
                                waiterName,
                                createdDate: orderData.createdAt || orderData.created_at || new Date(),
                                peopleCount: 1,
                                discount: Number(orderData.discount) || 0
                            };
                        }

                        // 4. Send to Electron Print API
                        const { printers } = useSettingsStore.getState();
                        let sentToPrinter = false;

                        if (isBill) {
                            const tablePrinters = printers.filter((p: any) => p.tableControl);
                            if (tablePrinters.length === 0) {
                                console.warn('[PrintListener] Nenhuma impressora de mesa configurada para o fechamento.');
                            }
                            for (const printer of tablePrinters) {
                                const is80 = printer.paperSize === '80mm';
                                const options = { ...baseOptionsForBill, paperSize: printer.paperSize || '58mm' };

                                if (is80) {
                                    const htmlStr = generatePosBillDataHTML(options);
                                    console.log(`[PrintListener] Enviando conta (NATIVA HTML) para impressora: ${printer.printerName}`);
                                    const printResult = await (window as any).electronAPI.print(htmlStr, printer.printerName, printer.paperSize || '80mm');
                                    if (!printResult.success) {
                                        console.error(`[PrintListener] Falha NATIVA HTML para ${printer.printerName}: ${printResult.erro || printResult.error}`);
                                    } else {
                                        sentToPrinter = true;
                                    }
                                } else {
                                    const dataArray = generatePosBillData(options);
                                    console.log(`[PrintListener] Enviando conta via biblioteca para impressora: ${printer.printerName}`);
                                    const printResult = await (window as any).electronAPI.imprimirDadosPos(dataArray, printer.printerName, printer.paperSize || '58mm');
                                    if (!printResult.success) {
                                        console.error(`[PrintListener] Falha ao imprimir conta para ${printer.printerName}: ${printResult.erro || printResult.error}`);
                                    } else {
                                        sentToPrinter = true;
                                    }
                                }
                            }
                        } else {
                            const kitchenPrinters = printers.filter((p: any) => p.tableControl);
                            if (kitchenPrinters.length === 0) {
                                console.warn('[PrintListener] Nenhuma impressora com kitchenControl para a cozinha.');
                            }

                            for (const printer of kitchenPrinters) {
                                const is80 = printer.paperSize === '80mm';
                                const options = {
                                    tableNum: tableNumber,
                                    items: itemsData.map((item: any) => ({
                                        name: item.product?.name || item.name || 'Item',
                                        quantity: Number(item.quantity) || 1,
                                        observation: item.observation
                                    })),
                                    waiterName,
                                    openedAt: orderData.createdAt || orderData.created_at,
                                    paperSize: printer.paperSize || '58mm'
                                };

                                if (is80) {
                                    const htmlStr = generateKitchenHTML(options);
                                    console.log(`[PrintListener] Enviando comanda (NATIVA HTML) para cozinha (${printer.printerName})...`);
                                    const printResult = await (window as any).electronAPI.print(htmlStr, printer.printerName, printer.paperSize || '80mm');
                                    if (!printResult.success) {
                                        console.error(`[PrintListener] Falha NATIVA HTML cozinha para ${printer.printerName}: ${printResult.erro || printResult.error}`);
                                    } else {
                                        sentToPrinter = true;
                                    }
                                } else {
                                    const dataToPrint = generateKitchenData(options);
                                    console.log(`[PrintListener] Enviando comanda via biblioteca para cozinha (${printer.printerName})...`);
                                    const printResult = await (window as any).electronAPI.imprimirDadosPos(dataToPrint, printer.printerName, printer.paperSize || '58mm');
                                    if (!printResult.success) {
                                        console.error(`[PrintListener] Falha ao imprimir comanda cozinha para ${printer.printerName}: ${printResult.erro || printResult.error}`);
                                    } else {
                                        sentToPrinter = true;
                                    }
                                }
                            }
                        }

                        if (!sentToPrinter) {
                            throw new Error('Falha ao imprimir a requisição.');
                        }

                        printedIds.push(requestId);
                        localStorage.setItem(HANDLED_KEY, JSON.stringify(printedIds.slice(-300)));

                        // 5. Update local record to 'printed' via LOCAL API
                        await fetch(`${API_URL}/print-requests/${requestId}`, {
                            method: 'PATCH',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ status: 'printed' })
                        });

                        toast.success(isBill ? `Controle da mesa ${tableNumber} impresso.` : `Comanda da mesa ${tableNumber} impressa.`);

                    } catch (error) {
                        console.error('[PrintListener] Falha ao processar a impressão:', error);
                        toast.error('Falha na impressão automática.');

                        // Update to 'failed' via LOCAL API
                        await fetch(`${API_URL}/print-requests/${requestId}`, {
                            method: 'PATCH',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ status: 'failed' })
                        });
                    }
        };

        const stopEvents = onServerEvent(handle);
        // Ao (re)conectar, imprime o que o garçom lançou enquanto o computador estava fora do ar.
        const stopConnected = onServerConnected(async () => {
            try {
                const res = await fetch(`${API_URL}/print-requests/pending`);
                if (!res.ok) return;
                const pending: ServerEvent[] = await res.json();
                if (pending.length) console.log(`[PrintListener] ${pending.length} comanda(s) pendente(s) ao reconectar.`);
                for (const request of pending) await handle(request);
            } catch (error) {
                console.error('[PrintListener] Falha ao buscar comandas pendentes:', error);
            }
        });

        return () => {
            stopEvents();
            stopConnected();
        };
    }, []);

    return null; // Invisible component
}
