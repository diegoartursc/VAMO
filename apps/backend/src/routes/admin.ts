import { Request, Response } from 'express';
import { Router } from '../lib/router';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { adminAuthMiddleware } from '../middleware/admin-auth';
import { generateAdminToken } from '../lib/auth';
import { signDocRefs, signedDocUrl } from '../lib/privateDocs';
import prisma from '../lib/prisma';
import { sendItineraryApprovedEmail, sendItineraryRejectedEmail, sendCreatorApprovedEmail } from '../lib/mailer';
import { recalculateItineraryAndCreatorRating } from './reviews';
import { BASE_CURRENCY, findEmptyActiveModules } from '@vamo/shared/itinerary';
import { payoutDueCents } from '../lib/money';

const router = Router();

// Um só verificador de admin para todo o painel (middleware/admin-auth.ts):
// token de finalidade `admin`, conta ativa e sessionVersion conferida no banco.
// Não existe mais atalho de desenvolvimento (o antigo `mock-admin-token`).
const verifyAdmin = adminAuthMiddleware;

const adminLoginSchema = z.object({
    email: z.string().trim().toLowerCase().email().max(254),
    password: z.string().min(1).max(200),
});

const adminSeedSchema = z.object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().toLowerCase().email().max(254),
    password: z.string().min(12).max(200),
});

// Tentativas de login por IP + e-mail (força bruta / credential stuffing).
// Bloqueio por CONTA (independe do IP: IPv6 troca fácil): 20 erros por hora.
const adminLoginLimiterPerAccount = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    keyGenerator: (req) => `account|${String(req.body?.email ?? '').trim().toLowerCase().slice(0, 254)}`,
    message: { error: 'Too many failed attempts for this account. Please wait and try again, or reset your password.' },
});

const adminLoginLimiter = rateLimit({
    skipSuccessfulRequests: true,
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => `${req.ip}|${String(req.body?.email ?? '').trim().toLowerCase().slice(0, 254)}`,
    message: { error: 'Too many login attempts. Please wait a few minutes and try again.' },
});

// POST /api/admin/login
router.post('/login', adminLoginLimiterPerAccount, adminLoginLimiter, async (req: Request, res: Response) => {
    const parsed = adminLoginSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
        res.status(400).json({ error: 'Email and password are required' });
        return;
    }
    const { email, password } = parsed.data;
    try {
        const admin = await prisma.admin.findUnique({ where: { email } });
        if (!admin || !admin.active) {
            res.status(401).json({ error: 'Invalid credentials' });
            return;
        }
        const valid = await bcrypt.compare(password, admin.passwordHash);
        if (!valid) {
            res.status(401).json({ error: 'Invalid credentials' });
            return;
        }
        const token = generateAdminToken({ adminId: admin.id, role: admin.role, sv: admin.sessionVersion ?? 0 });
        res.json({ token, admin: { id: admin.id, name: admin.name, email: admin.email, role: admin.role } });
    } catch (err: any) {
        console.error('[admin.login] erro:', err?.message || err);
        res.status(500).json({ error: 'Login failed' });
    }
});

// POST /api/admin/logout — derruba todos os tokens deste admin (sessionVersion + 1).
router.post('/logout', verifyAdmin, async (req: Request, res: Response) => {
    try {
        await prisma.admin.update({
            where: { id: (req as any).admin.id },
            data: { sessionVersion: { increment: 1 } },
        });
        res.json({ ok: true });
    } catch (err: any) {
        console.error('[admin.logout] erro:', err?.message || err);
        res.status(500).json({ error: 'Logout failed' });
    }
});

// POST /api/admin/seed — create first super admin (only if none exist)
router.post('/seed', async (req: Request, res: Response) => {
    const configuredSecret = process.env.ADMIN_SEED_SECRET;
    const providedSecret = req.header('x-admin-seed-secret');
    if (!configuredSecret || typeof providedSecret !== 'string' || providedSecret !== configuredSecret) {
        res.status(403).json({ error: 'Admin bootstrap not authorized' });
        return;
    }
    const parsed = adminSeedSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
        res.status(400).json({ error: 'name, email and password (12+ characters) are required' });
        return;
    }
    try {
        const count = await prisma.admin.count();
        if (count > 0) {
            res.status(409).json({ error: 'An admin already exists. Use the login endpoint.' });
            return;
        }
        const { name, email, password } = parsed.data;
        const passwordHash = await bcrypt.hash(password, 10);
        const admin = await prisma.admin.create({
            data: { name, email, passwordHash, role: 'SUPER_ADMIN' },
        });
        res.status(201).json({ id: admin.id, email: admin.email, role: admin.role });
    } catch (err: any) {
        console.error('[admin.seed] erro:', err?.message || err);
        res.status(500).json({ error: 'Failed to create admin' });
    }
});

// GET /api/admin/travelers
// GET /api/admin/private-docs/link/:id — link assinado NOVO de um comprovante.
// O link que vem junto dos dados vence em 30 min; o painel pede um novo no clique.
router.get('/private-docs/link/:id', verifyAdmin, async (req: Request, res: Response) => {
    const doc = await prisma.privateDocument.findUnique({
        where: { id: String(req.params.id) },
        select: { id: true, originalFileName: true },
    });
    if (!doc) {
        res.status(404).json({ error: 'File not found' });
        return;
    }
    res.json({ url: signedDocUrl(req, doc.id, doc.originalFileName) });
});

router.get('/travelers', verifyAdmin, async (_req: Request, res: Response) => {
    try {
        const travelers = await prisma.traveler.findMany({
            select: {
                id: true,
                name: true,
                email: true,
                authProvider: true,
                createdAt: true,
                updatedAt: true,
                creator: {
                    select: {
                        id: true,
                        verificationLevel: true,
                        _count: { select: { itineraries: true } },
                    },
                },
                _count: {
                    select: {
                        reviews: true,
                        purchases: true,
                        itinerarySales: true,
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
        });
        res.json(travelers);
    } catch (error) {
        console.error('Error fetching travelers:', error);
        res.status(500).json({ error: 'Failed to load users' });
    }
});

// GET /api/admin/creators/pending
router.get('/creators/pending', verifyAdmin, async (_req: Request, res: Response) => {
    try {
        const creators = await prisma.creator.findMany({
            where: { verificationLevel: 'BASIC' },
            select: {
                id: true,
                bio: true,
                createdAt: true,
                traveler: { select: { name: true, email: true, avatar: true } },
            },
            orderBy: { createdAt: 'asc' },
        });
        res.json(creators);
    } catch (error) {
        console.error('Error fetching pending creators:', error);
        res.status(500).json({ error: 'Failed to load pending creators' });
    }
});

// POST /api/admin/creators/:id/approve
router.post('/creators/:id/approve', verifyAdmin, async (req: Request, res: Response) => {
    try {
        const id = String(req.params.id);
        const existing = await prisma.creator.findUnique({ where: { id }, select: { id: true } });
        if (!existing) {
            res.status(404).json({ error: 'Creator not found' });
            return;
        }
        // Transição atômica BASIC → TRUSTED: só ela gera e-mail. Chamada repetida
        // (ou roteirista já em outro nível) mantém o comportamento antigo, sem e-mail.
        const promoted = await prisma.creator.updateMany({
            where: { id, verificationLevel: 'BASIC' },
            data: { verificationLevel: 'TRUSTED' },
        });
        const creator = promoted.count === 1
            ? await prisma.creator.findUniqueOrThrow({
                where: { id },
                select: { id: true, verificationLevel: true, traveler: { select: { email: true, name: true } } },
            })
            : await prisma.creator.update({
                where: { id },
                data: { verificationLevel: 'TRUSTED' },
                select: { id: true, verificationLevel: true, traveler: { select: { email: true, name: true } } },
            });
        if (promoted.count === 1 && creator.traveler) {
            void sendCreatorApprovedEmail({ to: creator.traveler.email, name: creator.traveler.name });
        }
        res.json({ id: creator.id, verificationLevel: creator.verificationLevel });
    } catch (error) {
        console.error('Error approving creator:', error);
        res.status(500).json({ error: 'Failed to approve creator' });
    }
});

// GET /api/admin/stats
// ─── Moderação de avaliações ─────────────────────────────────────
// GET /api/admin/reviews?filter=reported|hidden|all — avaliações com denúncia (padrão), escondidas ou todas.
router.get('/reviews', verifyAdmin, async (req: Request, res: Response) => {
    try {
        const filter = String(req.query.filter || 'reported');
        const where: any = filter === 'hidden' ? { hidden: true } : filter === 'all' ? {} : { reports: { some: {} } };
        const reviews = await prisma.review.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            take: 100,
            include: {
                itinerary: { select: { id: true, title: true } },
                reports: { select: { reason: true, details: true, createdAt: true }, orderBy: { createdAt: 'desc' } },
            },
        });
        res.json(reviews.map(r => ({
            id: r.id,
            itineraryId: r.itineraryId,
            itineraryTitle: r.itinerary?.title ?? '',
            userName: r.userName,
            rating: r.rating,
            comment: r.comment,
            createdAt: r.createdAt,
            hidden: r.hidden,
            hiddenReason: r.hiddenReason,
            reports: r.reports,
        })));
    } catch (error) {
        console.error('Error loading reviews for moderation:', error);
        res.status(500).json({ error: 'Failed to load reviews' });
    }
});

// POST /api/admin/reviews/:id/hide { reason } — esconde (não apaga) e recalcula as notas.
router.post('/reviews/:id/hide', verifyAdmin, async (req: Request, res: Response) => {
    try {
        const id = String(req.params.id);
        const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 500) : '';
        if (!reason) { res.status(400).json({ error: 'Informe o motivo para esconder a avaliação.' }); return; }
        const review = await prisma.review.findUnique({ where: { id }, select: { id: true, itineraryId: true } });
        if (!review) { res.status(404).json({ error: 'Avaliação não encontrada' }); return; }
        await prisma.review.update({ where: { id }, data: { hidden: true, hiddenReason: reason, hiddenAt: new Date() } });
        if (review.itineraryId) await recalculateItineraryAndCreatorRating(review.itineraryId);
        res.json({ hidden: true });
    } catch (error) {
        console.error('Error hiding review:', error);
        res.status(500).json({ error: 'Failed to hide review' });
    }
});

// POST /api/admin/reviews/:id/unhide — volta a exibir e recalcula as notas.
router.post('/reviews/:id/unhide', verifyAdmin, async (req: Request, res: Response) => {
    try {
        const id = String(req.params.id);
        const review = await prisma.review.findUnique({ where: { id }, select: { id: true, itineraryId: true } });
        if (!review) { res.status(404).json({ error: 'Avaliação não encontrada' }); return; }
        await prisma.review.update({ where: { id }, data: { hidden: false, hiddenReason: null, hiddenAt: null } });
        if (review.itineraryId) await recalculateItineraryAndCreatorRating(review.itineraryId);
        res.json({ hidden: false });
    } catch (error) {
        console.error('Error unhiding review:', error);
        res.status(500).json({ error: 'Failed to unhide review' });
    }
});

router.get('/stats', verifyAdmin, async (_req: Request, res: Response) => {
    try {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const pendingPackages = await prisma.package.count({ where: { status: 'PENDING_REVIEW' } });
        const pendingItineraries = await prisma.itinerary.count({ where: { status: 'PENDING_REVIEW' } });
        const approvedPackagesToday = await prisma.package.count({ where: { status: 'APPROVED', approvedAt: { gte: today } } });
        // approvedAt é setado no momento da aprovação do admin (status vira
        // APPROVED) e não é tocado quando o criador publica depois (ACTIVE)
        // — por isso o filtro cobre os dois status pra "aprovado hoje" bater
        // com o que o admin realmente decidiu hoje.
        const approvedItinerariesToday = await prisma.itinerary.count({
            where: { status: { in: ['APPROVED', 'ACTIVE'] }, approvedAt: { gte: today } },
        });
        const rejectedPackages = await prisma.package.count({ where: { status: 'REJECTED' } });
        const rejectedItineraries = await prisma.itinerary.count({ where: { status: 'REJECTED' } });

        const [activeItineraries, approvedAwaitingPublish, travelers, creators, pendingCreators, sales] = await Promise.all([
            prisma.itinerary.count({ where: { status: 'ACTIVE' } }),
            prisma.itinerary.count({ where: { status: 'APPROVED' } }),
            prisma.traveler.count(),
            prisma.creator.count(),
            prisma.creator.count({ where: { verificationLevel: 'BASIC' } }),
            prisma.itinerarySale.count(),
        ]);

        res.json({
            pendingPackages,
            pendingItineraries,
            totalPending: pendingPackages + pendingItineraries,
            approvedToday: approvedPackagesToday + approvedItinerariesToday,
            rejectedTotal: rejectedPackages + rejectedItineraries,
            activeItineraries,
            approvedAwaitingPublish,
            travelers,
            creators,
            pendingCreators,
            sales,
        });
    } catch (error) {
        console.error('[admin stats] error:', error);
        res.status(500).json({ error: 'Failed to fetch admin stats' });
    }
});

// GET /api/admin/sales — vendas de roteiros para o Financeiro do painel.
router.get('/sales', verifyAdmin, async (_req: Request, res: Response) => {
    try {
        const sales = await prisma.itinerarySale.findMany({
            orderBy: { createdAt: 'desc' },
            take: 500,
            select: {
                id: true, price: true, commission: true, createdAt: true, purchaseData: true,
                paidAmountCents: true, paidCurrency: true, paymentStatus: true, creatorEarningCents: true,
                refundedCents: true, disputeStatus: true, disputeLostCents: true, payoutReversedCents: true,
                traveler: { select: { name: true, email: true } },
                itinerary: { select: { id: true, title: true, currency: true, creator: { select: { traveler: { select: { name: true } } } } } },
            },
        });
        res.json(sales.map((s) => {
            const payment = (s.purchaseData as any)?.payment || {};
            const paidCents = s.paidAmountCents ?? Math.round(s.price * 100);
            const refundedCents = s.refundedCents ?? 0;
            const disputeLostCents = s.disputeLostCents ?? 0;
            const lostCents = Math.min(paidCents, Math.max(0, refundedCents + disputeLostCents));
            const netCollectedCents = paidCents - lostCents;
            const commissionCents = Math.round(s.commission * 100);
            return {
                id: s.id,
                createdAt: s.createdAt,
                price: s.price,
                commission: s.commission,
                // `net` continua sendo o valor do roteirista (o painel soma como "A repassar").
                net: payoutDueCents(s) / 100,
                gross: paidCents / 100,
                netCollected: netCollectedCents / 100,
                netAfterCommission: Math.max(0, netCollectedCents - commissionCents) / 100,
                currency: String(s.paidCurrency || payment.currency || s.itinerary.currency || BASE_CURRENCY).toUpperCase(),
                itineraryId: s.itinerary.id,
                itineraryTitle: s.itinerary.title,
                creatorName: s.itinerary.creator?.traveler?.name ?? null,
                buyerName: s.traveler.name,
                buyerEmail: s.traveler.email,
                provider: payment.provider ?? null,
                paymentStatus: s.paymentStatus ?? payment.paymentStatus ?? null,
                amountPaid: paidCents / 100,
                refundedCents,
                disputeStatus: s.disputeStatus ?? null,
                disputeLostCents,
                payoutReversedCents: s.payoutReversedCents ?? 0,
            };
        }));
    } catch (error) {
        console.error('[admin sales] error:', error);
        res.status(500).json({ error: 'Failed to fetch sales' });
    }
});

// GET /api/admin/pending
router.get('/pending', verifyAdmin, async (req: Request, res: Response) => {
    try {
        const { type } = req.query as { type?: string };

        const packages = type === 'itinerary' ? [] : await prisma.package.findMany({
            where: { status: 'PENDING_REVIEW' },
            orderBy: { createdAt: 'asc' },
            include: {
                agency: { select: { id: true, name: true, logo: true } },
                images: { take: 1, orderBy: { order: 'asc' }, select: { url: true } },
            },
        });
        const itineraryRows = type === 'package' ? [] : await prisma.itinerary.findMany({
            where: { status: 'PENDING_REVIEW' },
            orderBy: { createdAt: 'asc' },
            include: {
                creator: { select: { id: true, traveler: { select: { name: true, avatar: true } } } },
                images: { take: 1, orderBy: { order: 'asc' }, select: { url: true } },
            },
        });
        const itineraries = itineraryRows.map((r: any) => ({
            // Resolve thumbnail server-side: prefere ItineraryImage[0], depois
            // highlightPhotos[0], depois mediaUrls[0]. Admin sempre vê algo.
            ...r,
            images: r.images?.length
                ? r.images
                : r.highlightPhotos?.[0]
                    ? [{ url: r.highlightPhotos[0] }]
                    : r.mediaUrls?.[0]
                        ? [{ url: r.mediaUrls[0] }]
                        : [],
        }));

        // Comprovantes privados viram links assinados só para o admin (SEC-03).
        res.json(await signDocRefs({ packages, itineraries }, req));
    } catch (error) {
        console.error('[admin pending] error:', error);
        res.status(500).json({ error: 'Failed to fetch pending admin items' });
    }
});

// GET /api/admin/all
router.get('/all', verifyAdmin, async (req: Request, res: Response) => {
    try {
        const { status, type } = req.query as { status?: string; type?: string };

        const pkgWhere: any = status ? { status } : {};
        const itWhere: any = status ? { status } : {};

        const packages = type === 'itinerary' ? [] : await prisma.package.findMany({
            where: pkgWhere,
            orderBy: { updatedAt: 'desc' },
            take: 50,
            select: {
                id: true, title: true, destination: true, status: true,
                approvalNote: true, approvedAt: true, createdAt: true, qualityScore: true,
                agency: { select: { name: true } },
            },
        });
        const itineraryRows = type === 'package' ? [] : await prisma.itinerary.findMany({
            where: itWhere,
            orderBy: { updatedAt: 'desc' },
            take: 50,
            select: {
                id: true, title: true, destination: true, country: true, status: true,
                approvalNote: true, approvedAt: true, createdAt: true, qualityScore: true,
                price: true, currency: true,
                travelProofUrl: true,
                // Galeria + capa (highlightPhotos) — admin precisa ver thumbnail
                images: { take: 1, orderBy: { order: 'asc' }, select: { url: true } },
                highlightPhotos: true,
                mediaUrls: true,
                creator: { select: { traveler: { select: { name: true } } } },
            },
        });
        const itineraries = itineraryRows.map((r: any) => ({
            ...r,
            images: r.images?.length
                ? r.images
                : r.highlightPhotos?.[0]
                    ? [{ url: r.highlightPhotos[0] }]
                    : r.mediaUrls?.[0]
                        ? [{ url: r.mediaUrls[0] }]
                        : [],
        }));

        // Comprovantes privados viram links assinados só para o admin (SEC-03).
        res.json(await signDocRefs({ packages, itineraries }, req));
    } catch (error) {
        console.error('[admin all] error:', error);
        res.status(500).json({ error: 'Failed to fetch admin items' });
    }
});

// GET /api/admin/itineraries/:id
router.get('/itineraries/:id', verifyAdmin, async (req: Request, res: Response) => {
    try {
        const id = req.params.id as string;
        const itinerary = await prisma.itinerary.findUnique({
            where: { id },
            include: {
                creator: { select: { id: true, traveler: { select: { id: true, name: true, avatar: true, email: true } } } },
                images: { orderBy: { order: 'asc' } },
                days: { orderBy: { dayNumber: 'asc' }, include: { activities: { orderBy: { order: 'asc' } } } },
                accommodations: { orderBy: { order: 'asc' } },
                transports: { orderBy: { order: 'asc' } },
                checklists: { orderBy: { order: 'asc' } },
                files: true,
                reviews: { orderBy: { createdAt: 'desc' }, take: 10, include: { images: true, responses: true } },
            },
        });
        if (!itinerary) {
            res.status(404).json({ error: 'Itinerary not found' });
            return;
        }
        res.json(await signDocRefs(itinerary, req));
    } catch (error) {
        console.error('[admin itinerary detail] error:', error);
        res.status(500).json({ error: 'Failed to fetch itinerary detail' });
    }
});

// POST /api/admin/packages/:id/approve
router.post('/packages/:id/approve', verifyAdmin, async (req: Request, res: Response) => {
    const id = req.params.id as string;
    const pkg = await prisma.package.update({
        where: { id },
        data: { status: 'APPROVED', approvedAt: new Date(), approvedBy: (req as any).admin.id, approvalNote: null },
    });
    res.json({ id: pkg.id, status: pkg.status, approvedAt: pkg.approvedAt });
});

// POST /api/admin/packages/:id/reject
router.post('/packages/:id/reject', verifyAdmin, async (req: Request, res: Response) => {
    const id = req.params.id as string;
    const { note } = req.body || {};
    const pkg = await prisma.package.update({
        where: { id },
        data: {
            status: 'REJECTED',
            approvalNote: note || 'Does not meet the platform\'s quality criteria.',
            approvedBy: (req as any).admin.id,
        },
    });
    res.json({ id: pkg.id, status: pkg.status, approvalNote: pkg.approvalNote });
});

// POST /api/admin/itineraries/:id/approve
router.post('/itineraries/:id/approve', verifyAdmin, async (req: Request, res: Response) => {
    try {
        const id = req.params.id as string;
        const existing = await prisma.itinerary.findUnique({
            where: { id },
            select: {
                id: true,
                status: true,
                updatedAt: true,
                duration: true,
                activeModules: true,
                flightInfo: true,
                attractions: true,
                restaurants: true,
                extraSpendingItems: true,
                generalTips: true,
                days: {
                    select: {
                        dayNumber: true,
                        description: true,
                        activities: { select: { title: true, description: true, location: true, mapLink: true } },
                    },
                    orderBy: { dayNumber: 'asc' },
                },
                accommodations: { select: { name: true } },
                transports: { select: { description: true, passTypes: true } },
                checklists: { select: { item: true } },
            },
        });
        if (!existing) {
            res.status(404).json({ error: 'Itinerary not found' });
            return;
        }
        if (existing.status !== 'PENDING_REVIEW') {
            res.status(400).json({ error: 'Only itineraries under review can be approved.' });
            return;
        }
        const emptyModules = findEmptyActiveModules(existing);
        if (emptyModules.length > 0) {
            res.status(422).json({
                error: 'This itinerary cannot be approved while an active module is empty.',
                emptyModules,
            });
            return;
        }
        // Aprovar = publicar (decisão das sócias em 2026-10-02): o roteiro vai
        // direto para ACTIVE e aparece no marketplace. O criador ainda pode
        // pausar depois (PATCH /:id/creator/status → PAUSED).
        // Transição atômica PENDING_REVIEW → APPROVED: numa corrida, só uma
        // chamada grava e só ela manda o e-mail.
        // `updatedAt` garante que o conteúdo publicado é o que foi conferido acima:
        // o criador pode salvar edições enquanto o roteiro está em análise.
        const moved = await prisma.itinerary.updateMany({
            where: { id, status: 'PENDING_REVIEW', updatedAt: existing.updatedAt },
            data: { status: 'ACTIVE', approvedAt: new Date(), approvedBy: (req as any).admin.id, approvalNote: null },
        });
        if (moved.count !== 1) {
            res.status(409).json({ error: 'This itinerary changed while you were reviewing it. Reload and check it again.' });
            return;
        }
        const it = await prisma.itinerary.findUniqueOrThrow({
            where: { id },
            select: { id: true, title: true, status: true, approvedAt: true, creator: { select: { traveler: { select: { email: true, name: true } } } } },
        });
        if (it.creator?.traveler) {
            void sendItineraryApprovedEmail({ to: it.creator.traveler.email, name: it.creator.traveler.name, itineraryId: it.id, itineraryTitle: it.title });
        }
        res.json({ id: it.id, status: it.status, approvedAt: it.approvedAt });
    } catch (error) {
        console.error('[admin itinerary approve] error:', error);
        res.status(500).json({ error: 'Failed to approve itinerary' });
    }
});

// POST /api/admin/itineraries/:id/reject
router.post('/itineraries/:id/reject', verifyAdmin, async (req: Request, res: Response) => {
    try {
        const id = req.params.id as string;
        const { note } = req.body || {};
        const rejectionNote = String(note || '').trim();
        if (!rejectionNote) {
            res.status(400).json({ error: 'Enter the reason for the rejection.' });
            return;
        }
        const existing = await prisma.itinerary.findUnique({ where: { id }, select: { id: true, status: true } });
        if (!existing) {
            res.status(404).json({ error: 'Itinerary not found' });
            return;
        }
        if (existing.status !== 'PENDING_REVIEW') {
            res.status(400).json({ error: 'Only itineraries under review can be rejected.' });
            return;
        }
        const moved = await prisma.itinerary.updateMany({
            where: { id, status: 'PENDING_REVIEW' },
            data: {
                status: 'REJECTED',
                approvalNote: rejectionNote,
                approvedBy: (req as any).admin.id,
            },
        });
        if (moved.count !== 1) {
            res.status(400).json({ error: 'Only itineraries under review can be rejected.' });
            return;
        }
        const it = await prisma.itinerary.findUniqueOrThrow({
            where: { id },
            select: { id: true, title: true, status: true, approvalNote: true, creator: { select: { traveler: { select: { email: true, name: true } } } } },
        });
        if (it.creator?.traveler) {
            void sendItineraryRejectedEmail({
                to: it.creator.traveler.email,
                name: it.creator.traveler.name,
                itineraryId: it.id,
                itineraryTitle: it.title,
                reason: rejectionNote,
            });
        }
        res.json({ id: it.id, status: it.status, approvalNote: it.approvalNote });
    } catch (error) {
        console.error('[admin itinerary reject] error:', error);
        res.status(500).json({ error: 'Failed to reject itinerary' });
    }
});

// ─────────────────────────────────────────────────────────────────────────
// COST DISCLOSURE — Admin review of cost proofs (transparência graduada)
// ─────────────────────────────────────────────────────────────────────────
//
// Para qualquer item com `cost.disclosureType === 'verified'` que tenha
// `proofFiles`, o admin pode revisar o comprovante e aprovar/rejeitar.
// Aprovação muda `proofStatus` para "approved" e habilita o selo
// "Verificado pela VAMO" na vitrine. Rejeição muda para "rejected".

interface CostProofRow {
    module: string;     // 'accommodation' | 'transport' | 'attraction' | 'restaurant' | 'flight' | 'extra'
    itemRef: string;    // 'accommodations[0]', 'attractions[2]', 'flightCost', etc.
    itemLabel?: string; // name/title do item (fallback)
    disclosureType: string;
    proofStatus: string;
    amount?: string | number | null;
    currency?: string;
    notes?: string;
    proofFiles: Array<{ url: string; name?: string; mimeType?: string }>;
}

function extractCostRowsFromItinerary(it: any): CostProofRow[] {
    const rows: CostProofRow[] = [];
    const pushItem = (
        module: CostProofRow['module'],
        itemRef: string,
        item: any,
        label?: string,
    ) => {
        const c = item?.cost;
        if (!c || c.disclosureType !== 'verified') return;
        const files = Array.isArray(c.proofFiles) ? c.proofFiles : [];
        if (files.length === 0) return; // Sem comprovante anexado, nada a revisar
        rows.push({
            module,
            itemRef,
            itemLabel: label || undefined,
            disclosureType: c.disclosureType,
            proofStatus: c.proofStatus || 'uploaded',
            amount: c.amount,
            currency: c.currency,
            notes: c.notes,
            proofFiles: files,
        });
    };

    (it.accommodations || []).forEach((a: any, i: number) =>
        pushItem('accommodation', `accommodations[${i}]`, a, a.name));
    (it.transports || []).forEach((t: any, i: number) =>
        pushItem('transport', `transports[${i}]`, t, t.description));
    (Array.isArray(it.attractions) ? it.attractions : []).forEach((a: any, i: number) =>
        pushItem('attraction', `attractions[${i}]`, a, a.name));
    (Array.isArray(it.restaurants) ? it.restaurants : []).forEach((r: any, i: number) =>
        pushItem('restaurant', `restaurants[${i}]`, r, r.name));
    (Array.isArray(it.extraSpendingItems) ? it.extraSpendingItems : []).forEach((e: any, i: number) =>
        pushItem('extra', `extraSpendingItems[${i}]`, e, e.title));

    if (it.flightInfo) {
        pushItem('flight', 'flightInfo', it.flightInfo, 'Airfare');
    }
    return rows;
}

// GET /api/admin/itineraries/:id/cost-proofs
// Lista todos os comprovantes anexados a itens com disclosureType=verified.
router.get('/itineraries/:id/cost-proofs', verifyAdmin, async (req: Request, res: Response) => {
    try {
        const id = req.params.id as string;
        const it = await prisma.itinerary.findUnique({
            where: { id },
            include: {
                accommodations: { orderBy: { order: 'asc' } },
                transports: { orderBy: { order: 'asc' } },
                creator: { include: { traveler: { select: { name: true, avatar: true } } } },
            },
        });
        if (!it) {
            res.status(404).json({ error: 'Itinerary not found' });
            return;
        }
        const rows = extractCostRowsFromItinerary(it);
        res.json(await signDocRefs({
            id: it.id,
            title: it.title,
            destination: it.destination,
            country: it.country,
            status: it.status,
            creator: {
                id: it.creator.id,
                name: it.creator.traveler.name,
            },
            totalProofs: rows.length,
            byStatus: {
                uploaded: rows.filter(r => r.proofStatus === 'uploaded').length,
                pending_review: rows.filter(r => r.proofStatus === 'pending_review').length,
                approved: rows.filter(r => r.proofStatus === 'approved').length,
                rejected: rows.filter(r => r.proofStatus === 'rejected').length,
            },
            proofs: rows,
        }, req));
    } catch (error) {
        console.error('[admin cost-proofs] error:', error);
        res.status(500).json({ error: 'Failed to fetch cost proofs' });
    }
});

// POST /api/admin/itineraries/:id/cost-proofs/decide
// body: { module, itemRef, decision: 'approved' | 'rejected' | 'pending_review', note?: string }
//
// Aprovação habilita selo "Verificado pela VAMO" no item. Rejeição
// mantém o valor visível mas remove o selo.
router.post('/itineraries/:id/cost-proofs/decide', verifyAdmin, async (req: Request, res: Response) => {
    try {
        const id = req.params.id as string;
        const { module, itemRef, decision, note } = req.body || {};

        const ALLOWED: ReadonlyArray<string> = ['approved', 'rejected', 'pending_review'];
        if (!module || !itemRef || !decision || !ALLOWED.includes(decision)) {
            res.status(400).json({
                error: 'Required: module, itemRef, decision (approved | rejected | pending_review)',
            });
            return;
        }

        const it = await prisma.itinerary.findUnique({
            where: { id },
            include: {
                accommodations: { orderBy: { order: 'asc' } },
                transports: { orderBy: { order: 'asc' } },
            },
        });
        if (!it) {
            res.status(404).json({ error: 'Itinerary not found' });
            return;
        }

        // Resolve item de acordo com itemRef. Formatos aceitos:
        //   accommodations[N], transports[N]  → tabela dedicada (updateById)
        //   attractions[N], restaurants[N], extraSpendingItems[N], flightInfo → JSON do Itinerary
        const match = /^(\w+)(?:\[(\d+)\])?$/.exec(String(itemRef));
        if (!match) {
            res.status(400).json({ error: 'Invalid itemRef format' });
            return;
        }
        const field = match[1] as string;
        const idx = match[2] != null ? parseInt(match[2], 10) : null;

        const setCostStatus = (existingCost: any): any => ({
            ...(existingCost || {}),
            proofStatus: decision,
            ...(decision === 'rejected' && note ? { adminNote: note } : {}),
            updatedAt: new Date().toISOString(),
        });

        if (field === 'accommodations' && idx != null) {
            const item = (it as any).accommodations?.[idx];
            if (!item) { res.status(404).json({ error: 'Accommodation not found' }); return; }
            await prisma.itineraryAccommodation.update({
                where: { id: item.id },
                data: { cost: setCostStatus(item.cost) },
            });
        } else if (field === 'transports' && idx != null) {
            const item = (it as any).transports?.[idx];
            if (!item) { res.status(404).json({ error: 'Transport not found' }); return; }
            await prisma.itineraryTransport.update({
                where: { id: item.id },
                data: { cost: setCostStatus(item.cost) },
            });
        } else if ((field === 'attractions' || field === 'restaurants' || field === 'extraSpendingItems') && idx != null) {
            const list = ((it as any)[field] || []).slice();
            if (!list[idx]) { res.status(404).json({ error: `${field}[${idx}] not found` }); return; }
            list[idx] = { ...list[idx], cost: setCostStatus(list[idx].cost) };
            await prisma.itinerary.update({
                where: { id },
                data: { [field]: list } as any,
            });
        } else if (field === 'flightInfo') {
            const fi = (it as any).flightInfo || {};
            const next = { ...fi, cost: setCostStatus(fi.cost) };
            await prisma.itinerary.update({
                where: { id },
                data: { flightInfo: next },
            });
        } else {
            res.status(400).json({ error: 'Unsupported module/itemRef combination' });
            return;
        }

        res.json({ id, module, itemRef, decision, note: note ?? null });
    } catch (error) {
        console.error('[admin cost-proofs decide] error:', error);
        res.status(500).json({ error: 'Failed to update cost proof decision' });
    }
});

export default router;
