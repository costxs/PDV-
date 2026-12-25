import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { PrismaClient } from '@prisma/client';
import {
    guard, hashPassword, HttpError, intId, isHashed, money, ROLES, signToken, text, validPassword, verifyPassword,
} from './security';
import type { Role } from './security';

const app = express();
const prisma = new PrismaClient();

const allowedOrigins = new Set(
    (process.env.CORS_ORIGINS || 'app://.,http://localhost:5199')
        .split(',').map((origin) => origin.trim()).filter(Boolean)
);

app.disable('x-powered-by');
app.set('trust proxy', Number(process.env.TRUST_PROXY || 0));
app.use(helmet());
app.use(cors({
    origin: (origin, callback) => callback(null, !origin || allowedOrigins.has(origin)),
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json({ limit: '200kb' }));

app.use((req, res, next) => {
    console.log(`[${new Date().toLocaleTimeString()}] ${req.method} ${req.path}`);
    next();
});

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => `${req.ip}|${String(req.body?.restaurantSlug).toLowerCase()}|${String(req.body?.username).toLowerCase()}`,
    validate: { keyGeneratorIpFallback: false },
    message: { error: 'Muitas tentativas. Aguarde 15 minutos.' },
});
const registerLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Muitos cadastros. Tente mais tarde.' },
});
app.use('/login', loginLimiter);
app.post('/restaurants', registerLimiter);

app.use(guard(prisma));

app.get('/health', (req, res) => { res.json({ status: 'ok' }); });

const validatePayment = (req: Request, res: Response, next: NextFunction) => {
    for (const field of ['paidCash', 'paidPix', 'paidCard', 'change', 'tip']) {
        req.body[field] = money(req.body[field], field, 0);
    }
    req.body.tableNum = intId(req.body.tableNum, 'tableNum');
    next();
};

// ROTA DE LOGIN
app.post('/login', async (req, res) => {
    const { restaurantSlug, username, password } = req.body ?? {};
    const invalid = () => res.status(401).json({ error: 'Restaurante, usuário ou senha incorretos.' });

    if (typeof restaurantSlug !== 'string' || typeof username !== 'string' || typeof password !== 'string'
        || password.length > 200) {
        return invalid();
    }

    try {
        const restaurant = await prisma.restaurant.findUnique({ where: { slug: restaurantSlug.trim() } });
        const user = restaurant
            ? await prisma.user.findFirst({ where: { restaurantId: restaurant.id, username } })
            : null;

        if (!(await verifyPassword(password, user?.password ?? null)) || !user || !restaurant) {
            return invalid();
        }

        // Converte senhas antigas em texto puro no primeiro login válido.
        if (!isHashed(user.password)) {
            await prisma.user.update({ where: { id: user.id }, data: { password: await hashPassword(password) } });
        }

        const token = signToken({ userId: user.id, role: user.role as Role, restaurantId: restaurant.id });

        res.json({
            token,
            user: {
                id: user.id,
                name: user.name,
                username: user.username,
                role: user.role,
                restaurantId: restaurant.id,
                restaurantName: restaurant.name
            }
        });
    } catch (error) {
        console.error("ERRO NO LOGIN:", error);
        res.status(500).json({ error: 'Erro no servidor' });
    }
});

// --- ROTAS DO CAIXA ---

// 1. Pega o status atual (Se tem algum aberto)
app.get('/cashier/status', async (req, res) => {
    const rid = req.query.rid ? Number(req.query.rid) : undefined;
    try {
        const cashier = await prisma.cashier.findFirst({
            where: { status: 'Aberto', ...(rid ? { restaurantId: rid } : {}) },
            include: { orders: true }
        });

        if (!cashier) return res.json(null);

        let orders = cashier.orders;

        // Filtro por Jornada (Opcional)
        const { start, end } = req.query;
        if (start && end) {
            orders = orders.filter(o => {
                const time = o.createdAt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: false });
                const [h, m] = time.split(':').map(Number);
                const [sh, sm] = (start as string).split(':').map(Number);
                const [eh, em] = (end as string).split(':').map(Number);

                const orderMins = h * 60 + m;
                const startMins = sh * 60 + sm;
                const endMins = eh * 60 + em;

                if (startMins <= endMins) {
                    return orderMins >= startMins && orderMins <= endMins;
                } else {
                    return orderMins >= startMins || orderMins <= endMins;
                }
            });
        }

        const totalSales = orders.reduce((acc, order) => acc + order.total, 0);
        res.json({ ...cashier, totalSales });
    } catch (error) {
        res.status(500).json({ error: 'Erro ao buscar status' });
    }
});

// 2. Histórico de fechamentos (Apenas os fechados)
app.get('/cashier/history', async (req, res) => {
    const history = await prisma.cashier.findMany({
        where: { status: 'Fechado', restaurantId: req.auth!.restaurantId },
        orderBy: { openedAt: 'desc' },
        take: 10 // Pega os últimos 10
    });
    res.json(history);
});

// 3. Abrir Caixa (Impede abrir se já tiver um aberto)
app.post('/cashier/open', async (req, res) => {
    const { initialVal, operator, restaurantId } = req.body;
    const rid = restaurantId ? Number(restaurantId) : undefined;

    const alreadyOpen = await prisma.cashier.findFirst({ where: { status: 'Aberto', ...(rid ? { restaurantId: rid } : {}) } });
    if (alreadyOpen) {
        return res.status(400).json({ error: 'Já existe um caixa aberto.' });
    }

    const newCashier = await prisma.cashier.create({
        data: {
            initialVal: money(initialVal, 'initialVal'),
            operator: operator ? text(operator, 'operator', 80) : 'Caixa 01',
            status: 'Aberto',
            ...(rid ? { restaurantId: rid } : {})
        }
    });
    res.json(newCashier);
});

// 4. Fechar Caixa
app.post('/cashier/close', async (req, res) => {
    const { cashierId, finalVal, finalCash, finalPix, finalCard } = req.body;
    const id = intId(cashierId, 'cashierId');

    const open = await prisma.cashier.findFirst({
        where: { id, status: 'Aberto', restaurantId: req.auth!.restaurantId }
    });
    if (!open) return res.status(404).json({ error: 'Caixa aberto não encontrado.' });

    const closedCashier = await prisma.cashier.update({
        where: { id },
        data: {
            status: 'Fechado',
            closedAt: new Date(),
            finalVal: money(finalVal, 'finalVal'),
            finalCash: money(finalCash, 'finalCash', 0),
            finalPix: money(finalPix, 'finalPix', 0),
            finalCard: money(finalCard, 'finalCard', 0)
        }
    });
    res.json(closedCashier);
});

// 4.1 Pegar Relatório Detalhado do Caixa
app.get('/cashier/:id/report', async (req, res) => {
    const { id } = req.params;
    try {
        const cashier = await prisma.cashier.findUnique({
            where: { id: Number(id) },
            include: { orders: true }
        });

        if (!cashier) return res.status(404).json({ error: 'Caixa não encontrado' });

        const systemData = cashier.orders.reduce((acc, o) => {
            acc.totalSales += o.total;
            acc.totalTips += o.tip;
            acc.expectedCash += (o.paidCash - o.change);
            acc.expectedPix += o.paidPix;
            acc.expectedCard += o.paidCard;
            return acc;
        }, { totalSales: 0, totalTips: 0, expectedCash: 0, expectedPix: 0, expectedCard: 0 });

        // Adiciona fundo inicial ao dinheiro esperado
        systemData.expectedCash += cashier.initialVal;

        res.json({
            cashier,
            system: systemData
        });
    } catch (error) {
        res.status(500).json({ error: 'Erro ao buscar relatório' });
    }
});

// 5. Buscar gorjetas do Caixa Atual
app.get('/cashier/tips', async (req, res) => {
    const rid = req.query.rid ? Number(req.query.rid) : undefined;
    try {
        const openCashier = await prisma.cashier.findFirst({
            where: { status: 'Aberto', ...(rid ? { restaurantId: rid } : {}) }
        });

        if (!openCashier) {
            return res.json({ total: 0, byWaiter: [] });
        }

        // Busca todas as ordens finalizadas neste caixa que tenham gorjeta > 0
        let orders = await prisma.order.findMany({
            where: {
                cashierId: openCashier.id,
                status: 'CONCLUIDO',
                tip: { gt: 0 }
            }
        });

        // Filtro por Jornada (Opcional)
        const { start, end } = req.query;
        if (start && end) {
            orders = orders.filter(o => {
                const time = o.createdAt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: false });
                const [h, m] = time.split(':').map(Number);
                const [sh, sm] = (start as string).split(':').map(Number);
                const [eh, em] = (end as string).split(':').map(Number);

                const orderMins = h * 60 + m;
                const startMins = sh * 60 + sm;
                const endMins = eh * 60 + em;

                if (startMins <= endMins) {
                    return orderMins >= startMins && orderMins <= endMins;
                } else {
                    // Turno da noite (atravessa meia noite)
                    return orderMins >= startMins || orderMins <= endMins;
                }
            });
        }

        let total = 0;
        const tipsMap: Record<string, number> = {};

        // Agrupa por waiterId
        orders.forEach(order => {
            total += order.tip;
            const wId = order.waiterId || 'sem_garcom';
            tipsMap[wId] = (tipsMap[wId] || 0) + order.tip;
        });

        // Busca os nomes dos garçons
        const byWaiter = [];
        const waiterIds = Object.keys(tipsMap).filter(id => id !== 'sem_garcom').map(Number);
        
        const users = await prisma.user.findMany({
            where: { id: { in: waiterIds }, restaurantId: req.auth!.restaurantId },
            select: { id: true, name: true }
        });
        const usersMap = Object.fromEntries(users.map(u => [u.id, u.name]));

        for (const [wId, amount] of Object.entries(tipsMap)) {
            let name = "Não identificado";
            if (wId === 'sem_garcom') {
                name = "Sem garçom";
            } else {
                name = usersMap[Number(wId)] || "Não identificado";
            }
            byWaiter.push({ waiterId: wId, name, amount });
        }

        // Ordena por maior valor
        byWaiter.sort((a, b) => b.amount - a.amount);

        res.json({ total, byWaiter });
    } catch (e) {
        console.error("Erro ao buscar gorjetas:", e);
        res.status(500).json({ error: 'Erro ao buscar gorjetas' });
    }
});

// 6. Listar Vendas do Caixa Atual (Abertas e Fechadas)
app.get('/cashier/active-sales', async (req, res) => {
    const rid = req.query.rid ? Number(req.query.rid) : undefined;
    try {
        const openCashier = await prisma.cashier.findFirst({
            where: { status: 'Aberto', ...(rid ? { restaurantId: rid } : {}) }
        });

        let whereCondition: any = rid ? { restaurantId: rid } : {};

        if (openCashier) {
            whereCondition = {
                ...whereCondition,
                OR: [
                    { status: 'PENDENTE' },
                    { cashierId: openCashier.id }
                ]
            };
        } else {
            const oneDayAgo = new Date(new Date().getTime() - 24 * 60 * 60 * 1000);
            whereCondition = {
                ...whereCondition,
                OR: [
                    { status: 'PENDENTE' },
                    { createdAt: { gte: oneDayAgo } }
                ]
            };
        }

        const sales = await prisma.order.findMany({
            where: whereCondition,
            include: { items: { include: { product: true } } },
            orderBy: { createdAt: 'desc' }
        });

        res.json(sales);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Erro ao buscar vendas' });
    }
});

// --- ROTA: BUSCAR PEDIDOS ABERTOS (Para pintar as mesas) ---
app.get('/orders/open', async (req, res) => {
    const filtered = await prisma.order.findMany({
        where: { status: 'PENDENTE', restaurantId: req.auth!.restaurantId },
        include: { items: { include: { product: true } } }
    });

    // Group and merge orders by tableNum to handle potential duplicate PENDENTE orders per table
    const mergedOrdersMap: Record<number, any> = {};
    for (const order of filtered) {
        const tNum = order.tableNum;
        if (!tNum) continue;
        if (!mergedOrdersMap[tNum]) {
            mergedOrdersMap[tNum] = {
                ...order,
                items: [...order.items]
            };
        } else {
            const existing = mergedOrdersMap[tNum];
            existing.total += order.total;
            existing.paidCash += order.paidCash;
            existing.paidPix += order.paidPix;
            existing.paidCard += order.paidCard;
            existing.change += order.change;
            existing.tip += order.tip;
            existing.items.push(...order.items);
            if (order.id > existing.id) {
                existing.id = order.id;
                existing.createdAt = order.createdAt;
                existing.clientName = order.clientName || existing.clientName;
                existing.waiterId = order.waiterId || existing.waiterId;
                existing.kitchenStatus = order.kitchenStatus;
            }
        }
    }
    const mergedOrders = Object.values(mergedOrdersMap);
    res.json(mergedOrders);
});

// --- ROTA: SALVAR/ATUALIZAR PEDIDO DA MESA ---
app.post('/orders', async (req, res) => {
    const { orderId, tableNum, items, clientName, skipPrint } = req.body;
    const { restaurantId, userId } = req.auth!;
    const table = intId(tableNum, 'tableNum');

    if (!Array.isArray(items) || items.length === 0 || items.length > 200) {
        throw new HttpError(400, 'Lista de itens inválida.');
    }

    const requested = items.map((item: any) => {
        const quantity = Number(item?.quantity);
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999) {
            throw new HttpError(400, 'Quantidade inválida.');
        }
        return { productId: intId(item?.id, 'item.id'), quantity };
    });

    // O preço vem sempre do cadastro, nunca do cliente.
    const productIds = [...new Set(requested.map((item) => item.productId))];
    const products = await prisma.product.findMany({
        where: { id: { in: productIds }, restaurantId },
        select: { id: true, price: true }
    });
    if (products.length !== productIds.length) throw new HttpError(400, 'Produto inválido.');
    const prices = new Map(products.map((product) => [product.id, product.price]));
    const lines = requested.map((item) => ({ ...item, price: prices.get(item.productId)! }));
    const total = Math.round(lines.reduce((acc, line) => acc + line.price * line.quantity, 0) * 100) / 100;

    try {
        const order = await prisma.$transaction(async (tx) => {
            const existing = await tx.order.findFirst({
                where: {
                    status: 'PENDENTE',
                    restaurantId,
                    ...(orderId ? { id: intId(orderId, 'orderId') } : { tableNum: table })
                }
            });
            if (orderId && !existing) throw new HttpError(404, 'Pedido aberto não encontrado.');

            const saved = existing
                ? await tx.order.update({
                    where: { id: existing.id },
                    data: { total: { increment: total }, kitchenStatus: 'PENDING' }
                })
                : await tx.order.create({
                    data: {
                        tableNum: table,
                        total,
                        clientName: clientName ? text(clientName, 'clientName', 80) : `Mesa ${table}`,
                        status: 'PENDENTE',
                        kitchenStatus: 'PENDING',
                        waiterId: String(userId),
                        restaurantId
                    }
                });

            await tx.orderItem.createMany({ data: lines.map((line) => ({ ...line, orderId: saved.id })) });

            if (!skipPrint) {
                await tx.printRequest.create({ data: { tableNum: table, orderId: saved.id, status: 'pending' } });
            }
            return saved;
        });

        res.json(order);
    } catch (error) {
        if (error instanceof HttpError) throw error;
        console.error("ERRO NO CREATE ORDER:", error);
        res.status(500).json({ error: 'Erro ao salvar pedido' });
    }
});

// --- ROTA: FECHAR MESA (PAGAMENTO) ---
app.post('/orders/close', validatePayment, async (req, res) => {
    const { tableNum, paidCash, paidPix, paidCard, change, restaurantId, tip } = req.body;
    const rid = restaurantId ? Number(restaurantId) : undefined;

    console.log(`[CLOSE_ORDER] Solicitado fechamento Mesa ${tableNum} (Restaurante: ${rid})`);

    try {
        // 1. Procura o Caixa que está ABERTO no momento
        const openCashier = await prisma.cashier.findFirst({
            where: { status: 'Aberto', ...(rid ? { restaurantId: rid } : {}) }
        });

        if (!openCashier) {
            console.warn(`[CLOSE_ORDER] Tentativa de fechar mesa sem caixa aberto!`);
            return res.status(400).json({ error: 'Não há um caixa aberto para registrar o pagamento.' });
        }

        // 2. Encontra TODOS os pedidos pendentes da mesa
        const orders = await prisma.order.findMany({
            where: { tableNum: Number(tableNum), status: 'PENDENTE', ...(rid ? { restaurantId: rid } : {}) }
        });

        console.log(`[CLOSE_ORDER] Encontrados ${orders.length} pedidos pendentes para a mesa ${tableNum}`);

        if (orders.length === 0) {
            return res.status(400).json({ error: 'Nenhum pedido encontrado para esta mesa.' });
        }

        const lastOrderId = orders[orders.length - 1].id;

        // Atualiza todos para CONCLUIDO e vincula ao caixa
        await prisma.order.updateMany({
            where: { tableNum: Number(tableNum), status: 'PENDENTE', ...(rid ? { restaurantId: rid } : {}) },
            data: {
                status: 'CONCLUIDO',
                cashierId: openCashier.id,
                kitchenStatus: 'DELIVERED'
            }
        });

        const updatedOrder = await prisma.order.update({
            where: { id: lastOrderId },
            data: {
                paidCash: parseFloat(paidCash || 0),
                paidPix: parseFloat(paidPix || 0),
                paidCard: parseFloat(paidCard || 0),
                change: parseFloat(change || 0),
                tip: parseFloat(tip || 0)
            }
        });

        console.log(`[CLOSE_ORDER] Mesa ${tableNum} fechada com sucesso! Order ID: ${lastOrderId}`);
        res.json(updatedOrder);

    } catch (error) {
        console.error("[CLOSE_ORDER] Erro crítico ao fechar mesa:", error);
        res.status(500).json({ error: 'Erro interno ao fechar mesa' });
    }
});

// --- ROTA: PAGAMENTO PARCIAL OU TOTAL ---
app.post('/orders/pay', validatePayment, async (req, res) => {
    const { tableNum, paidCash, paidPix, paidCard, tip, restaurantId } = req.body;
    const rid = restaurantId ? Number(restaurantId) : undefined;

    console.log(`[PAY_ORDER] Pagamento recebido para Mesa ${tableNum}.`);

    try {
        // 1. Procura o Caixa que está ABERTO no momento
        const openCashier = await prisma.cashier.findFirst({
            where: { status: 'Aberto', ...(rid ? { restaurantId: rid } : {}) }
        });

        if (!openCashier) {
            return res.status(400).json({ error: 'Não há um caixa aberto para registrar o pagamento.' });
        }

        // 2. Encontra TODOS os pedidos pendentes da mesa
        const orders = await prisma.order.findMany({
            where: { tableNum: Number(tableNum), status: 'PENDENTE', ...(rid ? { restaurantId: rid } : {}) }
        });

        if (orders.length === 0) {
            return res.status(400).json({ error: 'Nenhum pedido aberto encontrado para esta mesa.' });
        }

        const lastOrderId = orders[orders.length - 1].id;

        // 3. Atualiza os valores pagos e gorjeta incrementando os existentes na última ordem
        const lastOrder = orders[orders.length - 1];
        const newPaidCash = lastOrder.paidCash + parseFloat(paidCash || 0);
        const newPaidPix = lastOrder.paidPix + parseFloat(paidPix || 0);
        const newPaidCard = lastOrder.paidCard + parseFloat(paidCard || 0);
        const newTip = lastOrder.tip + parseFloat(tip || 0);

        // Calcula o total acumulado da mesa
        const totalTableBill = orders.reduce((acc, o) => acc + o.total, 0);
        const totalPaidSoFar = newPaidCash + newPaidPix + newPaidCard;

        // Verifica se a conta foi totalmente paga
        const isFullyPaid = Math.round((totalPaidSoFar - totalTableBill) * 100) >= 0;

        let updatedOrder;

        if (isFullyPaid) {
            // Se quitado, atualiza todas as ordens da mesa para CONCLUIDO
            await prisma.order.updateMany({
                where: { tableNum: Number(tableNum), status: 'PENDENTE', ...(rid ? { restaurantId: rid } : {}) },
                data: {
                    status: 'CONCLUIDO',
                    cashierId: openCashier.id,
                    kitchenStatus: 'DELIVERED'
                }
            });

            updatedOrder = await prisma.order.update({
                where: { id: lastOrderId },
                data: {
                    paidCash: newPaidCash,
                    paidPix: newPaidPix,
                    paidCard: newPaidCard,
                    tip: newTip
                }
            });
        } else {
            // Pagamento parcial: vincula ao caixa, mas mantém o status PENDENTE
            updatedOrder = await prisma.order.update({
                where: { id: lastOrderId },
                data: {
                    paidCash: newPaidCash,
                    paidPix: newPaidPix,
                    paidCard: newPaidCard,
                    tip: newTip,
                    cashierId: openCashier.id
                }
            });
        }

        console.log(`[PAY_ORDER] Pagamento registrado na Mesa ${tableNum}. Concluído: ${isFullyPaid}`);
        res.json({ order: updatedOrder, isFullyPaid });

    } catch (error) {
        console.error("[PAY_ORDER] Erro ao registrar pagamento:", error);
        res.status(500).json({ error: 'Erro interno ao registrar pagamento' });
    }
});

// --- ROTA: PEDIR CONTA (Imprimir) ---
app.post('/print-requests', async (req, res) => {
    const { orderId, type } = req.body;
    const { restaurantId } = req.auth!;
    try {
        const order = await prisma.order.findFirst({ where: { id: intId(orderId, 'orderId'), restaurantId } });
        if (!order || !order.tableNum) return res.status(404).json({ error: 'Pedido não encontrado.' });

        const status = type === 'bill' ? 'pending_bill' : 'pending';
        const reqBill = await prisma.printRequest.create({
            data: { tableNum: order.tableNum, orderId: order.id, status }
        });

        if (type === 'bill') {
            await prisma.table.updateMany({
                where: { number: order.tableNum, restaurantId },
                data: { status: 'billing' }
            });
        }
        res.json(reqBill);
    } catch (e) {
        if (e instanceof HttpError) throw e;
        console.error(e);
        res.status(500).json({ error: 'Erro interno ao enviar pedido para a printer' });
    }
});

// --- ROTA: ATUALIZAR STATUS DA IMPRESSÃO ---
app.patch('/print-requests/:id', async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    if (status !== 'printed' && status !== 'failed') throw new HttpError(400, 'Status inválido.');
    try {
        const updated = await prisma.printRequest.update({
            where: { id: Number(id) },
            data: { status }
        });
        res.json(updated);
    } catch (e) {
        res.status(500).json({ error: 'Erro ao atualizar status de impressão' });
    }
});

// --- ROTA: BUSCAR UM PEDIDO ESPECÍFICO ---
app.get('/orders/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const order = await prisma.order.findUnique({
            where: { id: Number(id) },
            include: { items: { include: { product: true } } }
        });

        if (!order) return res.status(404).json({ error: 'Pedido não encontrado' });

        // Busca o nome do garçom se houver waiterId
        let waiterName = "Não informado";
        if (order.waiterId) {
            const waiter = await prisma.user.findFirst({
                where: { id: Number(order.waiterId), restaurantId: req.auth!.restaurantId },
                select: { name: true }
            });
            if (waiter) waiterName = waiter.name;
        }

        res.json({ ...order, waiterName });
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: 'Erro ao buscar pedido' });
    }
});

// --- ROTA: EXCLUIR UM PEDIDO ---
app.delete('/orders/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const orderId = Number(id);

        const target = await prisma.order.findUnique({ where: { id: orderId }, select: { status: true } });
        if (target?.status === 'CONCLUIDO') {
            return res.status(409).json({ error: 'Vendas concluídas não podem ser excluídas.' });
        }

        await prisma.$transaction([
            prisma.orderItem.deleteMany({ where: { orderId } }),
            prisma.printRequest.deleteMany({ where: { orderId } }),
            prisma.order.delete({ where: { id: orderId } }),
        ]);

        console.log(`[DELETE_ORDER] Pedido ${orderId} excluído permanentemente.`);
        res.json({ success: true, message: 'Pedido excluído com sucesso.' });
    } catch (error) {
        console.error("[DELETE_ORDER] Erro ao excluir pedido:", error);
        res.status(500).json({ error: 'Erro ao excluir pedido' });
    }
});

// --- ROTA: EXCLUIR ITEM DO PEDIDO ---
app.delete('/orders/items/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const itemId = Number(id);

        // 1. Buscar o item para saber o valor e a quantidade
        const item = await prisma.orderItem.findUnique({
            where: { id: itemId }
        });

        if (!item) {
            return res.status(404).json({ error: 'Item não encontrado.' });
        }

        const parent = await prisma.order.findUnique({ where: { id: item.orderId }, select: { status: true } });
        if (parent?.status !== 'PENDENTE') {
            return res.status(409).json({ error: 'Só é possível remover itens de pedidos abertos.' });
        }

        const amountToDeduct = item.price; // Subtrai o valor de UMA unidade

        await prisma.$transaction([
            item.quantity > 1
                ? prisma.orderItem.update({ where: { id: itemId }, data: { quantity: { decrement: 1 } } })
                : prisma.orderItem.delete({ where: { id: itemId } }),
            prisma.order.update({ where: { id: item.orderId }, data: { total: { decrement: amountToDeduct } } }),
        ]);

        console.log(`[DELETE_ITEM] Subtraído R$${amountToDeduct} do pedido ${item.orderId}.`);
        res.json({ success: true, message: 'Unidade do item removida e total atualizado.' });
    } catch (error) {
        console.error("[DELETE_ITEM] Erro ao excluir item:", error);
        res.status(500).json({ error: 'Erro ao excluir item' });
    }
});

// --- ROTAS DE GERENCIAMENTO DE PRODUTOS ---

// 1. LISTAR PRODUTOS
app.get('/products', async (req, res) => {
    const rid = req.query.rid ? Number(req.query.rid) : undefined;
    try {
        const products = await prisma.product.findMany({
            where: rid ? { restaurantId: rid } : {},
            include: { category: true }
        });
        res.json(products);
    } catch (error) {
        console.error("Erro ao buscar produtos:", error);
        res.status(500).json({ error: 'Erro ao buscar produtos' });
    }
});

// 2. CADASTRAR PRODUTO
const productData = async (body: any, restaurantId: number) => {
    const categoryId = intId(body.categoryId, 'categoryId');
    if (!(await prisma.category.count({ where: { id: categoryId, restaurantId } }))) {
        throw new HttpError(400, 'Categoria inválida.');
    }
    return {
        name: text(body.name, 'name'),
        price: money(body.price, 'price'),
        cost: money(body.cost, 'cost', 0),
        code: typeof body.code === 'string' ? body.code.trim().slice(0, 40) : '',
        categoryId,
    };
};

app.post('/products', async (req, res) => {
    const { restaurantId } = req.auth!;
    const data = await productData(req.body, restaurantId);
    const product = await prisma.product.create({ data: { ...data, restaurantId } });
    res.json(product);
});

// 3. ATUALIZAR PRODUTO
app.put('/products/:id', async (req, res) => {
    const data = await productData(req.body, req.auth!.restaurantId);
    const product = await prisma.product.update({ where: { id: Number(req.params.id) }, data });
    res.json(product);
});

// 4. DELETAR PRODUTO
app.delete('/products/:id', async (req, res) => {
    const { id } = req.params;
    try {
        await prisma.product.delete({ where: { id: Number(id) } });
        res.json({ success: true });
    } catch (error) {
        console.error("ERRO DETALHADO AO DELETAR PRODUTO:", error);
        res.status(500).json({ error: 'Erro ao deletar produto' });
    }
});

// --- ROTAS DE PAGAMENTO ---
app.get('/payments', async (req, res) => {
    const rid = req.query.rid ? Number(req.query.rid) : undefined;
    try {
        const methods = await prisma.paymentMethod.findMany({
            where: rid ? { restaurantId: rid } : {}
        });
        res.json(methods);
    } catch (error) {
        res.status(500).json({ error: 'Erro ao buscar métodos de pagamento' });
    }
});

// --- ROTAS DE CATEGORIAS ---

app.get('/categories', async (req, res) => {
    const rid = req.query.rid ? Number(req.query.rid) : undefined;
    const categories = await prisma.category.findMany({
        where: rid ? { restaurantId: rid } : {},
        include: { _count: { select: { products: true } } }
    });
    res.json(categories);
});

app.post('/categories', async (req, res) => {
    const { name, kitchen } = req.body;
    const categoryName = text(name, 'name');
    const kitchenName = kitchen ? text(kitchen, 'kitchen', 60) : null;
    try {
        const category = await prisma.category.create({
            data: { name: categoryName, kitchen: kitchenName, restaurantId: req.auth!.restaurantId }
        });
        res.json(category);
    } catch (error) {
        console.error("Erro ao criar categoria:", error);
        res.status(500).json({ error: 'Erro ao criar categoria. Verifique o console do servidor.' });
    }
});

app.delete('/categories/:id', async (req, res) => {
    const { id } = req.params;
    try {
        await prisma.category.delete({ where: { id: Number(id) } });
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: 'Erro ao deletar categoria' });
    }
});

// --- ROTAS DA COZINHA (KDS) ---

// 1. Listar pedidos da cozinha (Não entregues)
app.get('/kitchen/orders', async (req, res) => {
    const rid = req.query.rid ? Number(req.query.rid) : undefined;
    try {
        const orders = await prisma.order.findMany({
            where: {
                kitchenStatus: { not: 'DELIVERED' },
                status: { not: 'Cancelado' },
                ...(rid ? { restaurantId: rid } : {})
            },
            include: { items: { include: { product: true } } },
            orderBy: { createdAt: 'asc' }
        });
        res.json(orders);
    } catch (error) {
        res.status(500).json({ error: 'Erro ao buscar pedidos da cozinha' });
    }
});

// 2. Atualizar status da cozinha
app.patch('/kitchen/orders/:id/status', async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    if (!['PENDING', 'PREPARING', 'READY', 'DELIVERED'].includes(status)) {
        throw new HttpError(400, 'Status inválido.');
    }

    try {
        const order = await prisma.order.update({
            where: { id: Number(id) },
            data: { kitchenStatus: status }
        });
        res.json(order);
    } catch (error) {
        res.status(500).json({ error: 'Erro ao atualizar status do pedido' });
    }
});

// --- ROTAS FINANCEIRAS (DASHBOARD) ---

// 1. KPI (Receita, Despesas, Lucro)
app.get('/financial/kpi', async (req, res) => {
    const rid = req.query.rid ? Number(req.query.rid) : undefined;
    try {
        const aggregate = await prisma.order.aggregate({
            _sum: { total: true },
            where: { status: 'CONCLUIDO', ...(rid ? { restaurantId: rid } : {}) }
        });
        const revenue = aggregate._sum.total || 0;

        const expensesAggregate = await prisma.expense.aggregate({
            _sum: { amount: true },
            where: { restaurantId: req.auth!.restaurantId }
        });
        const expenses = expensesAggregate._sum.amount || 0;
        const profit = revenue - expenses;
        const margin = revenue > 0 ? ((profit / revenue) * 100).toFixed(2) : 0;

        res.json({ revenue, expenses, profit, margin });
    } catch (error) {
        res.status(500).json({ error: 'Erro ao calcular KPIs' });
    }
});

app.get('/financial/evolution', async (req, res) => {
    const rid = req.query.rid ? Number(req.query.rid) : undefined;
    try {
        const today = new Date();
        const sixMonthsAgo = new Date(today.getFullYear(), today.getMonth() - 5, 1);

        const orders = await prisma.order.findMany({
            where: { status: 'CONCLUIDO', createdAt: { gte: sixMonthsAgo }, ...(rid ? { restaurantId: rid } : {}) }
        });

        const expenses = await prisma.expense.findMany({
            where: { createdAt: { gte: sixMonthsAgo }, restaurantId: req.auth!.restaurantId }
        });

        const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
        const result = [];

        for (let i = 0; i < 6; i++) {
            const d = new Date(today.getFullYear(), today.getMonth() - 5 + i, 1);
            const monthName = months[d.getMonth()];

            const monthOrders = orders.filter(o =>
                o.createdAt.getMonth() === d.getMonth() && o.createdAt.getFullYear() === d.getFullYear()
            );
            const receita = monthOrders.reduce((acc, o) => acc + o.total, 0);

            const monthExpenses = expenses.filter(e =>
                e.createdAt.getMonth() === d.getMonth() && e.createdAt.getFullYear() === d.getFullYear()
            );
            const despesas = monthExpenses.reduce((acc, e) => acc + e.amount, 0);

            result.push({ name: monthName, receita, despesas, lucro: receita - despesas });
        }

        res.json(result);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Erro ao calcular evolução' });
    }
});

// 3. DRE (Demonstração do Resultado)
app.get('/financial/dre', async (req, res) => {
    try {
        // Simplificado: Pega TUDO (ideal seria filtrar por período, ex: este mês)
        const { restaurantId } = req.auth!;
        const orders = await prisma.order.findMany({ where: { status: 'CONCLUIDO', restaurantId }, include: { items: { include: { product: true } } } });
        const expenses = await prisma.expense.findMany({ where: { restaurantId } });

        const receitaBruta = orders.reduce((acc, o) => acc + o.total, 0);
        const deducoes = receitaBruta * 0.06; // Simulação: 6% de imposto
        const receitaLiquida = receitaBruta - deducoes;

        // CMV (Custo da Mercadoria Vendida)
        let cmv = 0;
        orders.forEach(order => {
            order.items.forEach(item => {
                // Se tiver custo cadastrado no produto, usa. Senão estima 30% do preço.
                const custoItem = item.product.cost > 0 ? item.product.cost : (item.price * 0.3);
                cmv += custoItem * item.quantity;
            });
        });

        const lucroBruto = receitaLiquida - cmv;

        const despesasOperacionais = expenses.filter(e => e.category === 'OPERATIONAL').reduce((acc, e) => acc + e.amount, 0);
        const despesasFinanceiras = expenses.filter(e => e.category === 'FINANCIAL').reduce((acc, e) => acc + e.amount, 0);

        // Outras despesas não categorizadas
        const outrasDespesas = expenses.filter(e => e.category !== 'OPERATIONAL' && e.category !== 'FINANCIAL').reduce((acc, e) => acc + e.amount, 0);

        const totalDespesas = despesasOperacionais + despesasFinanceiras + outrasDespesas;
        const lucroLiquido = lucroBruto - totalDespesas;

        const dre = [
            { label: 'Receita Bruta', value: receitaBruta, type: 'positive', bold: true },
            { label: '(-) Deduções / Impostos (Est. 6%)', value: -deducoes, type: 'negative' },
            { label: '= Receita Líquida', value: receitaLiquida, type: 'result', bold: true },
            { label: '(-) CMV (Custo Mercadoria)', value: -cmv, type: 'negative' },
            { label: '= Lucro Bruto', value: lucroBruto, type: 'result', bold: true },
            { label: '(-) Despesas Operacionais', value: -despesasOperacionais, type: 'negative' },
            { label: '(-) Despesas Financeiras', value: -despesasFinanceiras, type: 'negative' },
            { label: '= Lucro Líquido', value: lucroLiquido, type: 'final', bold: true },
        ];

        res.json(dre);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Erro ao calcular DRE' });
    }
});

// 4. Contas a Pagar (Listar)
app.get('/financial/payables', async (req, res) => {
    try {
        const expenses = await prisma.expense.findMany({
            where: { restaurantId: req.auth!.restaurantId },
            orderBy: { dueDate: 'asc' }
        });
        res.json(expenses);
    } catch (error) {
        res.status(500).json({ error: 'Erro ao listar contas' });
    }
});

// 5. Adicionar Conta a Pagar
app.post('/financial/payables', async (req, res) => {
    const { description, amount, dueDate, category } = req.body;
    const due = new Date(dueDate);
    if (Number.isNaN(due.getTime())) throw new HttpError(400, 'Data inválida.');
    const data = {
        description: text(description, 'description', 200),
        amount: money(amount, 'amount'),
        dueDate: due,
        category: category ? text(category, 'category', 40) : 'OPERATIONAL',
        status: 'PENDING',
        restaurantId: req.auth!.restaurantId,
    };
    try {
        const expense = await prisma.expense.create({ data });
        res.json(expense);
    } catch (error) {
        res.status(500).json({ error: 'Erro ao criar despesa' });
    }
});

// --- ROTAS: GERENCIAMENTO DE USUÁRIOS ---

// ROTA: LISTAR USUÁRIOS DO RESTAURANTE
app.get('/users/:restaurantId', async (req, res) => {
    const { restaurantId, role } = req.auth!;
    const canManage = role === 'ADMIN' || role === 'MANAGER';
    try {
        const users = await prisma.user.findMany({
            where: { restaurantId },
            select: { id: true, name: true, ...(canManage ? { username: true, role: true } : {}) }
        });
        res.json(users);
    } catch (error) {
        res.status(500).json({ error: 'Erro ao buscar usuários' });
    }
});

// ROTA: CRIAR NOVO USUÁRIO
app.post('/users', async (req, res) => {
    const { restaurantId, role: actorRole } = req.auth!;
    const name = text(req.body.name, 'name');
    const username = text(req.body.username, 'username', 40);
    const password = validPassword(req.body.password);
    const role = req.body.role as Role;

    if (!ROLES.includes(role) || (role === 'ADMIN' && actorRole !== 'ADMIN')) {
        throw new HttpError(403, 'Cargo não permitido.');
    }

    try {
        const existingUser = await prisma.user.findFirst({ where: { username, restaurantId } });
        if (existingUser) {
            return res.status(400).json({ error: 'Nome de usuário já existe neste restaurante.' });
        }

        const user = await prisma.user.create({
            data: { name, username, password: await hashPassword(password), role, restaurantId }
        });

        res.json({ success: true, user: { id: user.id, name: user.name, username: user.username, role: user.role } });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Erro ao cadastrar usuário' });
    }
});

// --- ROTA: CRIAR RESTAURANTE (Registro Inicial) ---
app.post('/restaurants', async (req, res) => {
    const restaurantName = text(req.body?.restaurantName, 'restaurantName');
    const restaurantSlug = text(req.body?.restaurantSlug, 'restaurantSlug', 40).toLowerCase();
    const ownerName = text(req.body?.ownerName, 'ownerName');
    const username = text(req.body?.username, 'username', 40);
    const password = validPassword(req.body?.password);

    if (!/^[a-z0-9_.-]{3,40}$/.test(restaurantSlug)) {
        throw new HttpError(400, 'O @ deve ter de 3 a 40 letras, números, ponto, hífen ou sublinhado.');
    }

    try {
        const existingRestaurant = await prisma.restaurant.findUnique({ where: { slug: restaurantSlug } });
        if (existingRestaurant) {
            return res.status(400).json({ error: 'Este @ já está em uso por outro restaurante.' });
        }

        const passwordHash = await hashPassword(password);
        const restaurant = await prisma.$transaction(async (tx) => {
            const created = await tx.restaurant.create({ data: { name: restaurantName, slug: restaurantSlug } });
            await tx.user.create({
                data: { name: ownerName, username, password: passwordHash, role: 'ADMIN', restaurantId: created.id }
            });
            return created;
        });

        res.json({ success: true, message: 'Restaurante criado com sucesso!', data: { restaurant } });
    } catch (error) {
        console.error("Erro ao criar restaurante:", error);
        res.status(500).json({ error: 'Erro ao criar restaurante.' });
    }
});

// --- ROTAS: MÉTODOS DE PAGAMENTO ---

app.post('/payments', async (req, res) => {
    const { name, type, active } = req.body;
    try {
        const method = await prisma.paymentMethod.create({
            data: {
                name: text(name, 'name', 60),
                type: ['CASH', 'PIX', 'CARD', 'OTHER'].includes(type) ? type : 'OTHER',
                active: active !== false,
                restaurantId: req.auth!.restaurantId
            }
        });
        res.json(method);
    } catch (error) {
        if (error instanceof HttpError) throw error;
        console.error("ERRO NO CREATE PAYMENT", error);
        res.status(500).json({ error: 'Erro ao criar método de pagamento' });
    }
});

app.put('/payments/:id', async (req, res) => {
    const { id } = req.params;
    const { active } = req.body;
    try {
        const method = await prisma.paymentMethod.update({
            where: { id: Number(id) },
            data: { active: active === true }
        });
        res.json(method);
    } catch (error) {
        res.status(500).json({ error: 'Erro ao atualizar método de pagamento' });
    }
});

app.delete('/payments/:id', async (req, res) => {
    const { id } = req.params;
    try {
        await prisma.paymentMethod.delete({ where: { id: Number(id) } });
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: 'Erro ao deletar método' });
    }
});

// --- ROTAS DE JORNADAS (SHIFTS) ---

app.get('/shifts', async (req, res) => {
    const rid = req.query.rid ? Number(req.query.rid) : undefined;
    try {
        const shifts = await prisma.shift.findMany({
            where: rid ? { restaurantId: rid } : {}
        });
        res.json(shifts);
    } catch (error) {
        res.status(500).json({ error: 'Erro ao buscar jornadas' });
    }
});

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const validateShift = (req: Request, res: Response, next: NextFunction) => {
    req.body.name = text(req.body.name, 'name', 60);
    if (!HHMM.test(req.body.startTime) || !HHMM.test(req.body.endTime)) {
        throw new HttpError(400, 'Horário inválido.');
    }
    next();
};

app.post('/shifts', validateShift, async (req, res) => {
    const { name, startTime, endTime, restaurantId } = req.body;
    try {
        const shift = await prisma.shift.create({
            data: {
                name,
                startTime,
                endTime,
                restaurantId: restaurantId ? Number(restaurantId) : null
            }
        });
        res.json(shift);
    } catch (error) {
        res.status(500).json({ error: 'Erro ao criar jornada' });
    }
});

app.put('/shifts/:id', validateShift, async (req, res) => {
    const { id } = req.params;
    const { name, startTime, endTime } = req.body;
    try {
        const shift = await prisma.shift.update({
            where: { id: Number(id) },
            data: { name, startTime, endTime }
        });
        res.json(shift);
    } catch (error) {
        res.status(500).json({ error: 'Erro ao atualizar jornada' });
    }
});

app.delete('/shifts/:id', async (req, res) => {
    const { id } = req.params;
    try {
        await prisma.shift.delete({ where: { id: Number(id) } });
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: 'Erro ao deletar jornada' });
    }
});

app.use((req, res) => {
    res.status(404).json({ error: 'Rota não encontrada.' });
});

app.use((error: any, req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) return next(error);
    if (error instanceof HttpError) return res.status(error.status).json({ error: error.message });
    if (error?.type === 'entity.parse.failed' || error?.type === 'entity.too.large') {
        return res.status(400).json({ error: 'Requisição inválida.' });
    }
    console.error('[ERRO]', error);
    res.status(500).json({ error: 'Erro interno do servidor.' });
});

if (!process.env.VERCEL) {
    const port = Number(process.env.PORT || 3001);
    app.listen(port, '0.0.0.0', () => {
        console.log(`Servidor PDV rodando na porta ${port}`);
    });
}

// Exportamos o 'app' para a Vercel poder usar no modo Serverless
export default app;
