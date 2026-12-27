/**
 * Central de notificações in-app do viajante.
 * Sempre escopada ao travelerId da sessão: ninguém lê ou marca a de outra conta.
 */
import { Response } from 'express';
import { Router } from '../lib/router';
import prisma from '../lib/prisma';
import { travelerAuthMiddleware, TravelerAuthRequest } from '../middleware/traveler-auth';

const router = Router();

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;

function parsePage(raw: unknown): number {
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 1) return 1;
    return Math.min(Math.trunc(n), 10_000);
}

function parseLimit(raw: unknown): number {
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 1) return DEFAULT_LIMIT;
    return Math.min(Math.trunc(n), MAX_LIMIT);
}

function serialize(row: {
    id: string;
    type: string;
    title: string;
    body: string;
    read: boolean;
    data: unknown;
    createdAt: Date;
}) {
    return {
        id: row.id,
        type: row.type,
        title: row.title,
        body: row.body,
        read: row.read,
        data: row.data ?? null,
        createdAt: row.createdAt.toISOString(),
    };
}

// GET /api/notifications?page=1&limit=20
router.get('/', travelerAuthMiddleware, async (req: TravelerAuthRequest, res: Response) => {
    try {
        const travelerId = req.traveler!.travelerId;
        const page = parsePage(req.query.page);
        const limit = parseLimit(req.query.limit);
        const skip = (page - 1) * limit;

        const [rows, total, unreadCount] = await Promise.all([
            prisma.notification.findMany({
                where: { travelerId },
                orderBy: { createdAt: 'desc' },
                skip,
                take: limit,
            }),
            prisma.notification.count({ where: { travelerId } }),
            prisma.notification.count({ where: { travelerId, read: false } }),
        ]);

        res.json({
            notifications: rows.map(serialize),
            unreadCount,
            page,
            limit,
            total,
            hasMore: skip + rows.length < total,
        });
    } catch (error) {
        console.error('[notifications] list error:', error);
        res.status(500).json({ error: 'Failed to load notifications' });
    }
});

// PATCH /api/notifications/read-all  — registrar ANTES de /:id/read
router.patch('/read-all', travelerAuthMiddleware, async (req: TravelerAuthRequest, res: Response) => {
    try {
        const travelerId = req.traveler!.travelerId;
        const result = await prisma.notification.updateMany({
            where: { travelerId, read: false },
            data: { read: true },
        });
        res.json({ updated: result.count, unreadCount: 0 });
    } catch (error) {
        console.error('[notifications] read-all error:', error);
        res.status(500).json({ error: 'Failed to mark notifications as read' });
    }
});

// PATCH /api/notifications/:id/read
router.patch('/:id/read', travelerAuthMiddleware, async (req: TravelerAuthRequest, res: Response) => {
    try {
        const travelerId = req.traveler!.travelerId;
        const id = String(req.params.id || '');
        if (!id) {
            res.status(400).json({ error: 'Notification id is required' });
            return;
        }

        const existing = await prisma.notification.findFirst({
            where: { id, travelerId },
        });
        if (!existing) {
            res.status(404).json({ error: 'Notification not found' });
            return;
        }

        const updated = existing.read
            ? existing
            : await prisma.notification.update({
                where: { id: existing.id },
                data: { read: true },
            });

        const unreadCount = await prisma.notification.count({ where: { travelerId, read: false } });
        res.json({ notification: serialize(updated), unreadCount });
    } catch (error) {
        console.error('[notifications] read error:', error);
        res.status(500).json({ error: 'Failed to mark notification as read' });
    }
});

export default router;
