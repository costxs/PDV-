import { createHash, timingSafeEqual } from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { NextFunction, Request, Response } from 'express';
import type { PrismaClient } from '@prisma/client';

try {
    process.loadEnvFile?.();
} catch {
    // Sem arquivo .env: as variáveis vêm do ambiente (Docker/Vercel).
}

export type Role = 'ADMIN' | 'MANAGER' | 'CASHIER' | 'WAITER' | 'KITCHEN';
export const ROLES: readonly Role[] = ['ADMIN', 'MANAGER', 'CASHIER', 'WAITER', 'KITCHEN'];

export interface AuthContext {
    userId: number;
    role: Role;
    restaurantId: number;
}

declare global {
    namespace Express {
        interface Request {
            auth?: AuthContext;
        }
    }
}

const JWT_SECRET = process.env.JWT_SECRET || '';
if (JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET ausente ou curto. Defina um valor aleatório com pelo menos 32 caracteres.');
}

const BCRYPT_ROUNDS = 12;
const DUMMY_HASH = bcrypt.hashSync('senha-inexistente-para-tempo-constante', BCRYPT_ROUNDS);

export const isHashed = (stored: string) => /^\$2[aby]\$\d{2}\$/.test(stored);
export const hashPassword = (password: string) => bcrypt.hash(password, BCRYPT_ROUNDS);

const safeEqual = (a: string, b: string) =>
    timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());

/** Aceita senhas antigas em texto puro para que possam ser convertidas no próximo login. */
export const verifyPassword = async (password: string, stored: string | null) => {
    if (!stored) {
        await bcrypt.compare(password, DUMMY_HASH);
        return false;
    }
    return isHashed(stored) ? bcrypt.compare(password, stored) : safeEqual(password, stored);
};

export const signToken = (auth: AuthContext) =>
    jwt.sign(auth, JWT_SECRET, { algorithm: 'HS256', expiresIn: '12h' });

export class HttpError extends Error {
    constructor(public status: number, message: string) {
        super(message);
    }
}

export const money = (value: unknown, field: string, fallback?: number) => {
    if ((value === undefined || value === null || value === '') && fallback !== undefined) return fallback;
    const parsed = Number(String(value).trim().replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 10_000_000) {
        throw new HttpError(400, `Valor inválido em ${field}.`);
    }
    return Math.round(parsed * 100) / 100;
};

export const intId = (value: unknown, field: string) => {
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 2_147_483_647) {
        throw new HttpError(400, `Campo inválido: ${field}.`);
    }
    return parsed;
};

export const text = (value: unknown, field: string, max = 120) => {
    if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
        throw new HttpError(400, `Campo inválido: ${field}.`);
    }
    return value.trim();
};

export const validPassword = (value: unknown) => {
    if (typeof value !== 'string' || value.length < 8 || value.length > 72) {
        throw new HttpError(400, 'A senha deve ter entre 8 e 72 caracteres.');
    }
    return value;
};

type Resource = 'order' | 'item' | 'cashier' | 'product' | 'category' | 'payment' | 'shift' | 'print' | 'restaurant';
type Rule = { method: string; path: RegExp; roles: readonly Role[]; owns?: Resource };

const ALL = ROLES;
const MANAGERS: readonly Role[] = ['ADMIN', 'MANAGER'];
const CASH: readonly Role[] = ['ADMIN', 'MANAGER', 'CASHIER'];
const FLOOR: readonly Role[] = ['ADMIN', 'MANAGER', 'CASHIER', 'WAITER'];
const KITCHEN: readonly Role[] = ['ADMIN', 'MANAGER', 'KITCHEN'];

const rule = (method: string, path: string, roles: readonly Role[], owns?: Resource): Rule => ({
    method,
    path: new RegExp(`^${path.replace(':id', '(\\d{1,10})')}/?$`, 'i'),
    roles,
    owns,
});

/** Política central: uma rota que não estiver aqui é negada. */
const POLICY: Rule[] = [
    rule('GET', '/cashier/status', ALL),
    rule('GET', '/cashier/history', CASH),
    rule('POST', '/cashier/open', CASH),
    rule('POST', '/cashier/close', CASH),
    rule('GET', '/cashier/tips', CASH),
    rule('GET', '/cashier/active-sales', CASH),
    rule('GET', '/cashier/:id/report', CASH, 'cashier'),

    rule('GET', '/orders/open', FLOOR),
    rule('POST', '/orders', FLOOR),
    rule('POST', '/orders/close', FLOOR),
    rule('POST', '/orders/pay', FLOOR),
    rule('GET', '/orders/:id', ALL, 'order'),
    rule('DELETE', '/orders/:id', MANAGERS, 'order'),
    rule('DELETE', '/orders/items/:id', CASH, 'item'),

    rule('POST', '/print-requests', FLOOR),
    rule('PATCH', '/print-requests/:id', ALL, 'print'),

    rule('GET', '/products', ALL),
    rule('POST', '/products', MANAGERS),
    rule('PUT', '/products/:id', MANAGERS, 'product'),
    rule('DELETE', '/products/:id', MANAGERS, 'product'),

    rule('GET', '/categories', ALL),
    rule('POST', '/categories', MANAGERS),
    rule('DELETE', '/categories/:id', MANAGERS, 'category'),

    rule('GET', '/payments', ALL),
    rule('POST', '/payments', MANAGERS),
    rule('PUT', '/payments/:id', MANAGERS, 'payment'),
    rule('DELETE', '/payments/:id', MANAGERS, 'payment'),

    rule('GET', '/shifts', ALL),
    rule('POST', '/shifts', MANAGERS),
    rule('PUT', '/shifts/:id', MANAGERS, 'shift'),
    rule('DELETE', '/shifts/:id', MANAGERS, 'shift'),

    rule('GET', '/kitchen/orders', KITCHEN),
    rule('PATCH', '/kitchen/orders/:id/status', KITCHEN, 'order'),

    rule('GET', '/financial/kpi', MANAGERS),
    rule('GET', '/financial/evolution', MANAGERS),
    rule('GET', '/financial/dre', MANAGERS),
    rule('GET', '/financial/payables', MANAGERS),
    rule('POST', '/financial/payables', MANAGERS),

    rule('GET', '/users/:id', ALL, 'restaurant'),
    rule('POST', '/users', MANAGERS),
];

const PUBLIC = new Set(['POST /login', 'POST /restaurants', 'GET /health']);

const belongsTo = async (prisma: PrismaClient, resource: Resource, id: number, restaurantId: number) => {
    switch (resource) {
        case 'restaurant': return id === restaurantId;
        case 'order': return (await prisma.order.count({ where: { id, restaurantId } })) > 0;
        case 'item': return (await prisma.orderItem.count({ where: { id, order: { restaurantId } } })) > 0;
        case 'cashier': return (await prisma.cashier.count({ where: { id, restaurantId } })) > 0;
        case 'product': return (await prisma.product.count({ where: { id, restaurantId } })) > 0;
        case 'category': return (await prisma.category.count({ where: { id, restaurantId } })) > 0;
        case 'payment': return (await prisma.paymentMethod.count({ where: { id, restaurantId } })) > 0;
        case 'shift': return (await prisma.shift.count({ where: { id, restaurantId } })) > 0;
        case 'print': {
            const request = await prisma.printRequest.findUnique({ where: { id }, select: { orderId: true } });
            return !!request && (await prisma.order.count({ where: { id: request.orderId, restaurantId } })) > 0;
        }
    }
};

export const guard = (prisma: PrismaClient) => async (req: Request, res: Response, next: NextFunction) => {
    if (req.method === 'OPTIONS') return next();

    const path = req.path.length > 1 ? req.path.replace(/\/+$/, '') : req.path;
    if (PUBLIC.has(`${req.method} ${path.toLowerCase()}`)) return next();

    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) return res.status(401).json({ error: 'Faça login para continuar.' });

    let userId: number;
    try {
        const payload = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] }) as jwt.JwtPayload;
        userId = intId(payload.userId, 'userId');
    } catch {
        return res.status(401).json({ error: 'Sessão expirada. Faça login novamente.' });
    }

    try {
        // Lê o usuário a cada requisição para que remoção ou troca de cargo valham na hora.
        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: { id: true, role: true, restaurantId: true },
        });
        if (!user) return res.status(401).json({ error: 'Sessão inválida. Faça login novamente.' });

        const role = user.role as Role;
        const matched = POLICY.find((r) => r.method === req.method && r.path.test(path));
        if (!matched || !ROLES.includes(role) || !matched.roles.includes(role)) {
            return res.status(403).json({ error: 'Você não tem permissão para esta ação.' });
        }

        if (matched.owns) {
            const id = Number(matched.path.exec(path)![1]);
            if (!(await belongsTo(prisma, matched.owns, id, user.restaurantId))) {
                return res.status(404).json({ error: 'Registro não encontrado.' });
            }
        }

        req.auth = { userId: user.id, role, restaurantId: user.restaurantId };

        // O restaurante vem sempre do token. Valores enviados pelo cliente são ignorados.
        Object.defineProperty(req, 'query', {
            value: { ...req.query, rid: String(user.restaurantId) },
            writable: true,
            configurable: true,
        });
        if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
            req.body.restaurantId = user.restaurantId;
        }
        return next();
    } catch (error) {
        return next(error);
    }
};
