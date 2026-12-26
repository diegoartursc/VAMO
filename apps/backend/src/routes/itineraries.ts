import { Request, Response } from 'express';
import { Router } from '../lib/router';
import { ACTIVE_SALE_WHERE, summarizeEarnings } from '../lib/money';
import { authMiddleware, optionalAuthMiddleware, AuthRequest } from '../middleware/auth';
import { createAuditMiddleware } from '../middleware/audit';
import prisma from '../lib/prisma';
import { travelerAuthMiddleware, TravelerAuthRequest } from '../middleware/traveler-auth';
import { selectFeaturedRanked } from '../utils/featuredRanking';
import { PUBLIC_ITINERARY_WHERE, isPublicItineraryStatus, isPurchasableItineraryStatus } from '../lib/itineraryStatus';
import { sendItinerarySubmittedForReviewEmail } from '../lib/mailer';
import { BASE_CURRENCY, computeCommission, minPriceIssue } from '@vamo/shared/itinerary';
import { normalizeSaleCurrency } from '../lib/saleCurrency';
import { toListingModules, toPublicItineraryPreview, toBuyerItinerary } from '../lib/itineraryDto';
import { canonicalizeDocRefs, signDocRefs, existingProofRefs } from '../lib/privateDocs';
import { enforceProofStatus } from '../lib/costProofs';

import { getPublicCache, setPublicCache, publicCacheKey } from '../lib/publicCache';

const router = Router();

// GET /api/itineraries - List all itineraries
router.get('/', async (req: Request, res: Response) => {
    try {
        const cacheKey = publicCacheKey('catalog', { destination: req.query.destination ?? '', featured: req.query.featured ?? '', sort: req.query.sort ?? '' });
        const cached = getPublicCache(cacheKey);
        if (typeof cached === 'string') { res.setHeader('X-Cache', 'HIT'); res.type('application/json').send(cached); return; }
        const { destination, featured, sort } = req.query;
        // Vitrine pública: SOMENTE ACTIVE. APPROVED é "aprovado mas ainda não
        // publicado pelo criador" — nunca deve aparecer aqui (ver
        // lib/itineraryStatus.ts para a regra única).
        const where: any = { ...PUBLIC_ITINERARY_WHERE };
        if (destination) where.destination = { contains: destination as string, mode: 'insensitive' };
        if (featured === 'true') where.featured = true;

        // Default: featured first, then highest qualityScore, then best rating
        let orderBy: any = [{ featured: 'desc' }, { qualityScore: 'desc' }, { rating: 'desc' }];
        if (sort === 'price_asc')   orderBy = [{ price: 'asc' }];
        if (sort === 'price_desc')  orderBy = [{ price: 'desc' }];
        if (sort === 'rating')      orderBy = [{ rating: 'desc' }, { qualityScore: 'desc' }];
        if (sort === 'score')       orderBy = [{ qualityScore: 'desc' }, { rating: 'desc' }];
        // Marketplace-oriented sorts (Parte C)
        if (sort === 'newest')      orderBy = [{ createdAt: 'desc' }];
        if (sort === 'popular')     orderBy = [{ featured: 'desc' }, { qualityScore: 'desc' }, { rating: 'desc' }];
        // Ordena pela contagem real de vendas do roteiro.
        if (sort === 'sales') {
            orderBy = [
                { sales: { _count: 'desc' } },
                { qualityScore: 'desc' },
                { rating: 'desc' },
            ];
        }

        const itineraries = await prisma.itinerary.findMany({
            where, orderBy,
            include: {
                creator: { include: { traveler: { select: { name: true, avatar: true } } } },
                images: { orderBy: { order: 'asc' }, select: { url: true } },
                // Vendas reais POR ROTEIRO (contagem em ItinerarySale). Necessário
                // porque `creator.totalSales` é um campo agregado historicamente
                // não-incrementado a cada venda — virou 0 enquanto há compras reais.
                _count: { select: { sales: true } },
            },
        });

        const result = itineraries.map(it => ({
            id: it.id, title: it.title, destination: it.destination, country: it.country,
            creator: {
                id: it.creator.id, name: it.creator.traveler.name,
                avatar: it.creator.traveler.avatar || '👤',
                verificationLevel: it.creator.verificationLevel.toLowerCase(),
                rating: it.creator.averageRating, salesCount: it.creator.totalSales,
            },
            // salesCount no top-level = vendas REAIS deste roteiro
            // (ItinerarySale.count). Diferente de creator.salesCount, que é
            // o total acumulado do criador.
            salesCount: it._count.sales,
            description: it.description, price: it.price, currency: it.currency,
            // Destinos adicionais: colunas escalares, zero query extra. O
            // autocomplete de busca monta as sugestões a partir dos roteiros
            // reais — sem estes campos, um roteiro que passa por Kyoto e Osaka
            // só seria encontrado pela cidade principal.
            extraCities: it.extraCities || [],
            extraCountries: it.extraCountries || [],
            images: it.images.map(img => img.url), rating: it.rating,
            // Capa e galeria — sem estes, o card cai em fallback quando o criador
            // só preencheu highlightPhotos (caso comum no fluxo de criação atual).
            highlightPhotos: (it as any).highlightPhotos || [],
            mediaUrls: (it as any).mediaUrls || [],
            reviewCount: it.reviewCount, inclusions: it.inclusions,
            duration: it.duration, featured: it.featured,
            highlights: it.highlights, estimatedSpending: it.estimatedSpending,
            qualityScore: it.qualityScore,
            // Home usa pra selectFeatured (status público) e selectNew (ordena por
            // approvedAt DESC, falling back a createdAt). Sem isso, "Novos Roteiros"
            // não tem como saber a data real de publicação.
            status: it.status,
            createdAt: it.createdAt,
            approvedAt: it.approvedAt,
            // Campos para badges do card (vitrines): categorias temáticas e módulos ativos
            categories: it.categories || [],
            travelStyles: it.travelStyles || [],
            activeModules: it.activeModules || [],
            // Campos para badge de orçamento do card (BudgetSummaryCard).
            // Apenas JSON cols (zero query extra). Accommodations/Transports
            // ficam ausentes na listagem por serem relações.
            // Vitrine (SEC-02): módulos reduzidos a custos + contagens; o
            // conteúdo (nomes, dicas, horários) é só de quem comprou.
            ...toListingModules(it),
        }));

        // Guarda o JSON já serializado: com milhares de roteiros, serializar
        // de novo a cada pedido era o gargalo de CPU medido no k6 (AUD-P3).
        const body = JSON.stringify(result);
        setPublicCache(cacheKey, body);
        res.setHeader('X-Cache', 'MISS');
        res.type('application/json').send(body);
    } catch (error) {
        console.error('Error fetching itineraries:', error);
        res.status(500).json({ error: 'Failed to fetch itineraries' });
    }
});

// GET /api/itineraries/featured
// Destaque = ranking de CONFIANÇA (não rating puro). Consistente com a Home:
// usa a MESMA fórmula de selectFeaturedRanked (espelho de selectFeatured no
// mobile) — nota ponderada por volume de reviews + vendas reais do roteiro +
// qualidade, com `featured` (flag manual) apenas como desempate fraco.
router.get('/featured', async (req: Request, res: Response) => {
    try {
        // Limite opcional (?limit=N). Default generoso pra "Ver todos".
        const parsedLimit = parseInt(String(req.query.limit ?? ''), 10);
        const limit = Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 100) : 20;
        const cacheKey = publicCacheKey('featured', { limit });
        const cached = getPublicCache(cacheKey);
        if (typeof cached === 'string') { res.setHeader('X-Cache', 'HIT'); res.type('application/json').send(cached); return; }

        // Buscamos uma faixa AMPLA de candidatos válidos (status público), NÃO
        // só os com `featured: true`. O orderBy do banco aqui é só pra limitar
        // candidatos de forma sã; o ranking final (média bayesiana) é
        // recalculado em memória — o Prisma não expressa essa fórmula no orderBy.
        const candidates = await prisma.itinerary.findMany({
            where: { ...PUBLIC_ITINERARY_WHERE },
            orderBy: [{ rating: 'desc' }, { reviewCount: 'desc' }, { qualityScore: 'desc' }],
            take: 100,
            include: {
                creator: { include: { traveler: { select: { name: true, avatar: true } } } },
                images: { orderBy: { order: 'asc' }, select: { url: true } },
                _count: { select: { sales: true } },
            },
        });

        const mapped = candidates.map(it => ({
            id: it.id, title: it.title, destination: it.destination, country: it.country,
            creator: {
                id: it.creator.id, name: it.creator.traveler.name,
                avatar: it.creator.traveler.avatar || '👤',
                verificationLevel: it.creator.verificationLevel.toLowerCase(),
                rating: it.creator.averageRating, salesCount: it.creator.totalSales,
            },
            // salesCount top-level = vendas REAIS DESTE roteiro (ItinerarySale.count),
            // que é o que o ranking usa — diferente de creator.salesCount (acumulado).
            salesCount: it._count.sales,
            description: it.description, price: it.price, currency: it.currency,
            images: it.images.map(img => img.url), rating: it.rating,
            // Capa e galeria — espelha GET /api/itineraries pra cards manterem fidelidade.
            highlightPhotos: (it as any).highlightPhotos || [],
            mediaUrls: (it as any).mediaUrls || [],
            reviewCount: it.reviewCount, inclusions: it.inclusions,
            duration: it.duration, featured: it.featured,
            highlights: it.highlights, estimatedSpending: it.estimatedSpending,
            qualityScore: it.qualityScore,
            // Home usa pra selectFeatured (status público) e selectNew (ordena por
            // approvedAt DESC, falling back a createdAt). Sem isso, "Novos Roteiros"
            // não tem como saber a data real de publicação.
            status: it.status,
            createdAt: it.createdAt,
            approvedAt: it.approvedAt,
            // Campos para badges do card (vitrines): categorias temáticas e módulos ativos
            categories: it.categories || [],
            travelStyles: it.travelStyles || [],
            activeModules: it.activeModules || [],
            // Campos para badge de orçamento do card (BudgetSummaryCard).
            // Apenas JSON cols (zero query extra). Accommodations/Transports
            // ficam ausentes na listagem por serem relações.
            // Vitrine (SEC-02): módulos reduzidos a custos + contagens; o
            // conteúdo (nomes, dicas, horários) é só de quem comprou.
            ...toListingModules(it),
        }));

        // Aplica pisos (reviews/rating) + ranking de confiança + limite final.
        const result = selectFeaturedRanked(mapped, limit);

        // Guarda o JSON já serializado: com milhares de roteiros, serializar
        // de novo a cada pedido era o gargalo de CPU medido no k6 (AUD-P3).
        const body = JSON.stringify(result);
        setPublicCache(cacheKey, body);
        res.setHeader('X-Cache', 'MISS');
        res.type('application/json').send(body);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch featured itineraries' });
    }
});

// ─── DASHBOARD STATS ───
// GET /api/itineraries/dashboard/stats
// NOTE: Must be registered BEFORE /:id to avoid being caught by the catch-all param
router.get('/dashboard/stats', optionalAuthMiddleware, async (req: AuthRequest, res: Response) => {
    try {
        // SEC-04: exige sessão e resolve o criador SÓ pelo token. Um
        // `?creatorId=` na query é ignorado (era um IDOR: qualquer um lia
        // receita e rascunhos de outro criador).
        if (!req.traveler?.travelerId) {
            res.status(401).json({ error: 'Sign in to see your dashboard.' });
            return;
        }
        const myCreator = await (prisma.creator as any).findUnique({
            where: { travelerId: req.traveler.travelerId },
            select: { id: true },
        });
        const creatorId: string | undefined = myCreator?.id;

        if (!creatorId) {
            res.json({
                totalRevenue: 0, totalEarnings: 0, earningsPending: 0, earningsAvailable: 0, earningsPaidOut: 0,
                totalSales: 0, averageRating: 0, totalReviews: 0,
                activeItineraries: 0, totalItineraries: 0, itineraries: [],
            });
            return;
        }
        const where: any = { creatorId };

        const itineraries = await prisma.itinerary.findMany({
            where,
            include: {
                sales: { where: ACTIVE_SALE_WHERE, select: { id: true, price: true, commission: true, createdAt: true, payoutTransferredAt: true, paidAmountCents: true, paidCurrency: true, creatorEarningCents: true, refundedCents: true, disputeLostCents: true, paymentStatus: true } },
                reviews: { where: { hidden: false }, select: { id: true, rating: true } },
            },
        });

        const totalSales = itineraries.reduce((sum, it) => sum + it.sales.length, 0);
        const totalRevenue = itineraries.reduce((sum, it) =>
            sum + it.sales.reduce((s, sale) => s + sale.price, 0), 0);
        // Ganho do roteirista (80%, já sem reembolsos), na mesma conta da tela de ganhos.
        const earnings = summarizeEarnings(itineraries.flatMap((it) => it.sales));
        const allReviews = itineraries.flatMap(it => it.reviews);
        const averageRating = allReviews.length > 0
            ? allReviews.reduce((sum, r) => sum + r.rating, 0) / allReviews.length
            : 0;
        // Contagens por status (UPPERCASE no DB)
        const activeOrApproved = itineraries.filter(it => it.status === 'ACTIVE' || it.status === 'APPROVED');
        const publishedItineraries = activeOrApproved.length;
        // Qualidade média APENAS de roteiros ativos/aprovados. Roteiros
        // em DRAFT/PENDING_REVIEW/REJECTED não entram — score deles é
        // referencial pra criação, não métrica pública do criador.
        // null = "sem roteiros ativos" (UI deve mostrar — em vez de 0%).
        const averageQualityScore = activeOrApproved.length > 0
            ? Math.round(activeOrApproved.reduce((sum, it) => sum + (it.qualityScore || 0), 0) / activeOrApproved.length)
            : null;
        const pendingReview = itineraries.filter(it => it.status === 'PENDING_REVIEW').length;
        const draftItineraries = itineraries.filter(it => it.status === 'DRAFT').length;
        const rejectedItineraries = itineraries.filter(it => it.status === 'REJECTED').length;

        res.json({
            totalRevenue,
            totalEarnings: earnings.totalEarned,
            earningsPending: earnings.pending,
            earningsAvailable: earnings.available,
            earningsPaidOut: earnings.paidOut,
            totalSales,
            averageRating: Math.round(averageRating * 10) / 10,
            averageQualityScore,
            totalReviews: allReviews.length,
            activeItineraries: itineraries.filter(it => it.status === 'ACTIVE').length,
            publishedItineraries,
            pendingReview,
            draftItineraries,
            rejectedItineraries,
            totalItineraries: itineraries.length,
            itineraries: itineraries.map(it => ({
                id: it.id,
                title: it.title,
                destination: it.destination,
                country: it.country,
                status: it.status.toLowerCase(),
                sales: it.sales.length,
                revenue: it.sales.reduce((s, sale) => s + sale.price, 0),
                rating: it.rating,
                reviewCount: it.reviewCount,
                duration: it.duration,
                price: it.price,
                qualityScore: it.qualityScore,
                updatedAt: it.updatedAt.toISOString(),
            })),
        });
    } catch (error) {
        console.error('Error fetching dashboard stats:', error);
        res.status(500).json({ error: 'Failed to fetch dashboard stats' });
    }
});

/**
 * Resolve o creatorId EXCLUSIVAMENTE pelo token do traveler logado.
 * Sem fallback para "primeiro creator" (causa de bug histórico) — se o
 * usuário não tem perfil de criador, retorna null e o caller responde vazio.
 */
async function resolveCreatorIdFromToken(req: AuthRequest): Promise<string | null> {
    if (!req.traveler?.travelerId) return null;
    const myCreator = await (prisma.creator as any).findUnique({
        where: { travelerId: req.traveler.travelerId },
        select: { id: true },
    });
    return myCreator?.id ?? null;
}

/**
 * Nome do comprador com privacidade: primeiro nome + inicial do sobrenome
 * ("Diego A."). Nunca expõe nome completo nem e-mail do viajante.
 */
function buyerDisplayName(name?: string | null): string {
    const clean = String(name || '').trim();
    if (!clean) return 'Traveler';
    const parts = clean.split(/\s+/);
    if (parts.length === 1) return parts[0];
    return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

// ─── DASHBOARD: VENDAS ──────────────────────────────────────────
// GET /api/itineraries/dashboard/sales
// Vendas do roteirista logado: totais, ticket médio, vendas por roteiro e
// histórico recente. Auth por token; nunca expõe dados de outros criadores.
// NOTE: registrar ANTES de /:id (catch-all de param).
router.get('/dashboard/sales', optionalAuthMiddleware, async (req: AuthRequest, res: Response) => {
    try {
        // Mesma regra do /dashboard/stats: sem sessão é 401 (não um painel vazio).
        if (!req.traveler?.travelerId) {
            res.status(401).json({ error: 'Sign in to see your dashboard.' });
            return;
        }
        const creatorId = await resolveCreatorIdFromToken(req);
        const empty = {
            totalSales: 0, totalRevenue: 0, averageTicket: 0,
            topItinerary: null, salesByItinerary: [], recentSales: [],
        };
        if (!creatorId) { res.json(empty); return; }

        const itineraries = await prisma.itinerary.findMany({
            where: { creatorId },
            select: {
                id: true, title: true, price: true, rating: true, reviewCount: true,
                sales: {
                    where: ACTIVE_SALE_WHERE, // venda estornada não é receita
                    select: {
                        id: true, price: true, createdAt: true,
                        traveler: { select: { name: true, avatar: true } },
                    },
                    orderBy: { createdAt: 'desc' },
                },
            },
        });

        const salesByItinerary = itineraries
            .map((it) => {
                const salesCount = it.sales.length;
                const revenue = it.sales.reduce((sum, s) => sum + s.price, 0);
                return {
                    itineraryId: it.id, title: it.title, salesCount, revenue,
                    averagePrice: salesCount ? revenue / salesCount : it.price,
                    rating: it.rating, reviewCount: it.reviewCount,
                };
            })
            .filter((x) => x.salesCount > 0)
            .sort((a, b) => b.revenue - a.revenue);

        const allSales = itineraries.flatMap((it) =>
            it.sales.map((s) => ({
                id: s.id,
                date: s.createdAt.toISOString(),
                itineraryId: it.id,
                itineraryTitle: it.title,
                amount: s.price,
                buyerName: buyerDisplayName(s.traveler?.name),
                buyerAvatar: s.traveler?.avatar || '👤',
            })),
        ).sort((a, b) => b.date.localeCompare(a.date));

        const totalSales = allSales.length;
        const totalRevenue = allSales.reduce((sum, s) => sum + s.amount, 0);

        res.json({
            totalSales,
            totalRevenue,
            averageTicket: totalSales ? totalRevenue / totalSales : 0,
            topItinerary: salesByItinerary[0]
                ? { itineraryId: salesByItinerary[0].itineraryId, title: salesByItinerary[0].title, salesCount: salesByItinerary[0].salesCount }
                : null,
            salesByItinerary,
            recentSales: allSales.slice(0, 30),
        });
    } catch (error) {
        console.error('Error fetching dashboard sales:', error);
        res.status(500).json({ error: 'Failed to fetch dashboard sales' });
    }
});

// ─── DASHBOARD: AVALIAÇÕES ──────────────────────────────────────
// GET /api/itineraries/dashboard/reviews
// Avaliações recebidas nos roteiros do roteirista logado: média, total,
// distribuição de estrelas, por roteiro e recentes. Auth por token.
// NOTE: registrar ANTES de /:id (catch-all de param).
router.get('/dashboard/reviews', optionalAuthMiddleware, async (req: AuthRequest, res: Response) => {
    try {
        // Mesma regra do /dashboard/stats: sem sessão é 401 (não um painel vazio).
        if (!req.traveler?.travelerId) {
            res.status(401).json({ error: 'Sign in to see your dashboard.' });
            return;
        }
        const creatorId = await resolveCreatorIdFromToken(req);
        const empty = {
            averageRating: 0, totalReviews: 0, ratedItinerariesCount: 0,
            ratingDistribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
            topItinerary: null, reviewsByItinerary: [], recentReviews: [],
        };
        if (!creatorId) { res.json(empty); return; }

        const itineraries = await prisma.itinerary.findMany({
            where: { creatorId },
            select: {
                id: true, title: true, rating: true, reviewCount: true,
                reviews: {
                    where: { hidden: false },
                    select: {
                        id: true, rating: true, comment: true, createdAt: true,
                        userName: true, userLocation: true, userAvatar: true, userInitial: true,
                        images: { select: { url: true } },
                        responses: { select: { id: true, text: true, createdAt: true } },
                    },
                    orderBy: { createdAt: 'desc' },
                },
            },
        });

        const allReviews = itineraries.flatMap((it) =>
            it.reviews.map((r) => ({
                id: r.id,
                rating: r.rating,
                comment: r.comment,
                date: r.createdAt.toISOString(),
                itineraryId: it.id,
                itineraryTitle: it.title,
                // Nome anonimizado ("Julia B.") por privacidade, consistente com
                // o histórico de vendas. Avatar/inicial mantidos.
                user: { name: buyerDisplayName(r.userName), location: r.userLocation, avatar: r.userAvatar, initial: r.userInitial },
                photos: (r.images || []).map((img) => img.url),
                response: r.responses?.[0]
                    ? { id: r.responses[0].id, text: r.responses[0].text, createdAt: r.responses[0].createdAt.toISOString() }
                    : null,
            })),
        ).sort((a, b) => b.date.localeCompare(a.date));

        const totalReviews = allReviews.length;
        const sumRating = allReviews.reduce((sum, r) => sum + r.rating, 0);
        const ratingDistribution: Record<string, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
        for (const r of allReviews) {
            const bucket = Math.min(5, Math.max(1, Math.round(r.rating)));
            ratingDistribution[bucket] += 1;
        }

        const reviewsByItinerary = itineraries
            .map((it) => {
                const count = it.reviews.length;
                const avg = count ? it.reviews.reduce((s, r) => s + r.rating, 0) / count : 0;
                return { itineraryId: it.id, title: it.title, reviewCount: count, averageRating: avg };
            })
            .filter((x) => x.reviewCount > 0)
            .sort((a, b) => b.averageRating - a.averageRating || b.reviewCount - a.reviewCount);

        res.json({
            averageRating: totalReviews ? sumRating / totalReviews : 0,
            totalReviews,
            ratedItinerariesCount: reviewsByItinerary.length,
            ratingDistribution,
            topItinerary: reviewsByItinerary[0]
                ? { itineraryId: reviewsByItinerary[0].itineraryId, title: reviewsByItinerary[0].title, averageRating: reviewsByItinerary[0].averageRating }
                : null,
            reviewsByItinerary,
            recentReviews: allReviews.slice(0, 30),
        });
    } catch (error) {
        console.error('Error fetching dashboard reviews:', error);
        res.status(500).json({ error: 'Failed to fetch dashboard reviews' });
    }
});

export const PURCHASED_ITINERARY_INCLUDE = {
    creator: { include: { traveler: { select: { name: true, avatar: true, id: true } } } },
    images: { orderBy: { order: 'asc' as const }, select: { url: true } },
    days: { orderBy: { dayNumber: 'asc' as const }, include: { activities: { orderBy: { order: 'asc' as const } } } },
    files: true,
    accommodations: { orderBy: { order: 'asc' as const } },
    transports: { orderBy: { order: 'asc' as const } },
    checklists: { orderBy: { order: 'asc' as const } },
    reviews: { where: { hidden: false }, include: { images: true, responses: true }, orderBy: { createdAt: 'desc' as const }, take: 10 },
    _count: { select: { sales: true } },
};

export function serializeDate(value: any): string | null {
    if (!value) return null;
    if (value instanceof Date) return value.toISOString();
    if (typeof value === 'string') return value;
    return null;
}

export function getRouteSnapshot(purchaseData: any): any | null {
    const snapshot = purchaseData?.routeSnapshot;
    return snapshot && typeof snapshot === 'object' ? snapshot : null;
}

// Snapshots congelados ANTES da migração de uploads para o Supabase Storage
// (2026-06-11) guardaram URLs absolutas do host que recebeu o upload em modo
// disco — ex.: "http://localhost:3333/uploads/...". Essas URLs nunca
// existiram fora daquele processo local e não sobrevivem a deploy/restart em
// nenhum ambiente real. A migração corrigiu o registro VIVO do Itinerary,
// mas nunca reescreveu snapshots já congelados (o snapshot é intencionalmente
// imutável para o CONTEÚDO do roteiro). Mídia não é "conteúdo" no mesmo
// sentido — é identidade visual, então aplicamos o mesmo princípio já usado
// para foto/nome do criador: mídia morta no snapshot cai para a mídia ao
// vivo do Itinerary atual.
const DEAD_LOCAL_UPLOAD_URL = /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?\/uploads\//i;
function isDeadLocalUploadUrl(url: unknown): boolean {
    return typeof url === 'string' && DEAD_LOCAL_UPLOAD_URL.test(url);
}
function hasAnyDeadLocalUrl(urls: unknown): boolean {
    return Array.isArray(urls) && urls.some(isDeadLocalUploadUrl);
}

export function toJsonSafe(value: any): any {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (value instanceof Date) return value.toISOString();
    if (Array.isArray(value)) return value.map(toJsonSafe).filter((item) => item !== undefined);
    if (typeof value === 'object') {
        return Object.fromEntries(
            Object.entries(value)
                .map(([key, item]) => [key, toJsonSafe(item)])
                .filter(([, item]) => item !== undefined),
        );
    }
    return value;
}

export function buildPurchasedItineraryPayload(it: any, sale?: { id?: string; price?: number; createdAt?: Date | string }) {
    const accommodationList = (it.accommodations || []).map((a: any) => ({
        id: a.id, name: a.name, neighborhood: a.neighborhood,
        description: a.description, priceRange: a.priceRange, rating: a.rating,
        externalLink: a.externalLink, address: a.address, mapLink: a.mapLink,
        tips: a.tips, nights: a.nights, startDate: a.startDate, endDate: a.endDate,
        totalPrice: a.totalPrice, priceCurrency: a.priceCurrency, order: a.order,
        spending: a.spending ?? undefined, cost: a.cost ?? undefined,
    }));
    const transportList = (it.transports || []).map((t: any) => ({
        id: t.id, description: t.description, passTypes: t.passTypes,
        estimatedPrice: t.estimatedPrice, notes: t.notes,
        startDate: t.startDate, endDate: t.endDate,
        priceValue: t.priceValue, priceCurrency: t.priceCurrency, order: t.order,
        spending: t.spending ?? undefined, cost: t.cost ?? undefined,
    }));
    const checklistList = (it.checklists || []).map((c: any) => ({
        id: c.id, category: c.category, item: c.item,
        isDefault: c.isDefault, order: c.order, completed: false,
    }));

    return {
        id: it.id, title: it.title, destination: it.destination, country: it.country,
        purchaseId: sale?.id,
        purchasedAt: serializeDate(sale?.createdAt),
        pricePaid: typeof sale?.price === 'number' ? sale.price : undefined,
        snapshotVersion: 1,
        // Sem aviso de pausa/arquivamento aqui de propósito: para quem já
        // comprou, a experiência deve ser idêntica a uma aquisição normal —
        // a mudança de status do roteiro é invisível pro comprador.
        creator: {
            id: it.creator.id, name: it.creator.traveler.name,
            avatar: it.creator.traveler.avatar || '👤',
            verificationLevel: it.creator.verificationLevel.toLowerCase(),
            rating: it.creator.averageRating, salesCount: it.creator.totalSales,
        },
        // Vendas reais POR ROTEIRO (ItinerarySale.count). Fallback 0 se
        // o include não trouxer `_count` (rotas que ainda não foram
        // atualizadas).
        salesCount: (it as any)._count?.sales ?? 0,
        description: it.description, price: it.price, currency: it.currency,
        images: (it.images || []).map((img: any) => img.url), rating: it.rating,
        reviewCount: it.reviewCount, inclusions: it.inclusions,
        duration: it.duration, featured: it.featured,
        highlights: it.highlights, estimatedSpending: it.estimatedSpending,
        downloadCount: it.downloadCount,
        subtitle: it.subtitle, travelStyles: it.travelStyles, categories: it.categories,
        productType: it.productType, activeModules: it.activeModules,
        promoPrice: it.promoPrice,
        immediateAccess: it.immediateAccess, lifetimeAccess: it.lifetimeAccess,
        offlineDownload: it.offlineDownload, allowPdf: it.allowPdf, allowShare: it.allowShare,
        travelProofUrl: it.travelProofUrl,
        qualityScore: it.qualityScore, status: it.status,
        approvalNote: it.approvalNote, approvedAt: serializeDate(it.approvedAt),
        extraCities: it.extraCities || [], extraCountries: it.extraCountries || [],
        tripStartDate: serializeDate(it.tripStartDate), tripEndDate: serializeDate(it.tripEndDate),
        flightInfo: it.flightInfo || null,
        attractions: it.attractions || [],
        restaurants: it.restaurants || [],
        generalTips: it.generalTips || [],
        mediaUrls: it.mediaUrls || [],
        highlightPhotos: it.highlightPhotos || [],
        spendingProfile: it.spendingProfile || null,
        receiveList: it.receiveList || null,
        extraSpendingItems: it.extraSpendingItems || [],
        accommodations: accommodationList,
        accommodationOptions: accommodationList,
        transports: transportList,
        transport: { items: transportList },
        checklists: checklistList,
        checklist: checklistList,
        days: (it.days || []).map((d: any) => ({
            dayNumber: d.dayNumber, title: d.title, summary: d.summary,
            description: d.description,
            activities: (d.activities || []).map((a: any) => ({
                id: a.id, title: a.title, description: a.description,
                duration: a.duration, location: a.location, tips: a.tips,
                time: a.time, type: a.type, icon: a.icon, images: a.images,
                mapLink: a.mapLink, completed: a.completed, notes: a.notes,
                latitude: a.latitude, longitude: a.longitude, category: a.category,
            })),
        })),
        files: (it.files || []).map((f: any) => ({ id: f.id, name: f.name, type: f.type, url: f.url, size: f.size })),
        reviews: (it.reviews || []).map((r: any) => ({
            id: r.id, rating: r.rating, text: r.comment,
            date: serializeDate(r.createdAt)?.split('T')[0],
            verified: r.verified, helpful: r.helpful,
            user: { name: r.userName, location: r.userLocation, avatar: r.userAvatar, initial: r.userInitial },
            photos: (r.images || []).map((img: any) => img.url),
            responses: (r.responses || []).map((rsp: any) => ({
                id: rsp.id, text: rsp.text, createdAt: serializeDate(rsp.createdAt),
            })),
        })),
    };
}

/**
 * Carrega o itinerário completo do banco (mesmo `include` do GET
 * /:id/purchased) e devolve o payload já serializado e "json-safe" pronto
 * para ser persistido em `ItinerarySale.purchaseData.routeSnapshot`.
 *
 * Usado tanto no momento da venda — para congelar a versão "Original"
 * do roteiro que o viajante comprou — quanto sob demanda pela rota
 * `POST /api/route-customization/:itineraryId/purchased-snapshot`,
 * que reconstrói o snapshot para vendas antigas que ainda não o têm.
 *
 * Retorna `null` quando o roteiro não existe (caller decide se loga ou
 * 404).
 */
export async function buildItinerarySnapshot(
    prismaClient: typeof prisma,
    itineraryId: string,
    sale?: { id?: string; price?: number; createdAt?: Date | string },
): Promise<any | null> {
    const it = await prismaClient.itinerary.findUnique({
        where: { id: itineraryId },
        include: PURCHASED_ITINERARY_INCLUDE,
    });
    if (!it) return null;
    return toJsonSafe(buildPurchasedItineraryPayload(it, sale));
}

// GET /api/itineraries/:id
// GET /api/itineraries/:id/purchased
// Detalhe COMPLETO de um roteiro comprado. Exige autenticação (JWT do
// traveler) e bloqueia se o usuário não tem registro de compra
// (`ItinerarySale`) para esse roteiro. Retorna o mesmo payload do `/:id`
// público — a tela pós-compra reaproveita todos os campos (accommodationOptions,
// transport.items, checklist, days, etc.). Sem este endpoint, a tela
// "Meus Roteiros → abrir" caía em 404 e mostrava "Este roteiro não está
// liberado para esta conta."
router.get('/:id/purchased', optionalAuthMiddleware, async (req: AuthRequest, res: Response) => {
    try {
        const travelerId = req.traveler?.travelerId;
        if (!travelerId) {
            res.status(401).json({ error: 'Authentication required' });
            return;
        }

        const itineraryId = req.params.id as string;
        // Estorno total e disputa perdida tiram o acesso (SEC-11).
        const sale = await prisma.itinerarySale.findFirst({
            where: { itineraryId, travelerId, ...ACTIVE_SALE_WHERE },
            select: { id: true, price: true, createdAt: true, purchaseData: true, paidAmountCents: true, paidCurrency: true },
        });
        if (!sale) {
            res.status(403).json({ error: 'This itinerary was not purchased by this user' });
            return;
        }

        const snapshot = getRouteSnapshot(sale.purchaseData);
        if (snapshot) {
            // Identidade do criador = perfil AO VIVO (foto/nome atuais), não o
            // snapshot congelado. O snapshot preserva o CONTEÚDO do roteiro;
            // a identidade visual do criador segue o perfil atual. Sem isso,
            // a foto atualizada do criador não aparece no roteiro comprado.
            //
            // Mídia morta do snapshot (URLs localhost pré-migração Supabase,
            // ver isDeadLocalUploadUrl acima) também cai para a mídia AO VIVO
            // do roteiro — só busca se algum dos 3 campos tiver URL morta.
            const needsLiveMedia =
                hasAnyDeadLocalUrl(snapshot.images) ||
                hasAnyDeadLocalUrl(snapshot.highlightPhotos) ||
                hasAnyDeadLocalUrl(snapshot.mediaUrls);
            const [liveCreator, liveMediaItinerary] = await Promise.all([
                prisma.itinerary.findUnique({
                    where: { id: itineraryId },
                    select: {
                        creator: {
                            select: {
                                id: true, verificationLevel: true, averageRating: true, totalSales: true,
                                traveler: { select: { name: true, avatar: true } },
                            },
                        },
                    },
                }),
                needsLiveMedia
                    ? prisma.itinerary.findUnique({
                        where: { id: itineraryId },
                        select: {
                            mediaUrls: true, highlightPhotos: true,
                            images: { orderBy: { order: 'asc' }, select: { url: true } },
                        },
                    })
                    : null,
            ]);
            const mergedCreator = liveCreator?.creator
                ? {
                    ...(snapshot.creator || {}),
                    id: liveCreator.creator.id,
                    name: liveCreator.creator.traveler.name,
                    avatar: liveCreator.creator.traveler.avatar || '👤',
                    verificationLevel: liveCreator.creator.verificationLevel.toLowerCase(),
                }
                : snapshot.creator;
            const mediaOverride = liveMediaItinerary
                ? {
                    images: liveMediaItinerary.images.map((img) => img.url),
                    highlightPhotos: liveMediaItinerary.highlightPhotos || [],
                    mediaUrls: liveMediaItinerary.mediaUrls || [],
                }
                : {};
            const paidCurrency = String(sale.paidCurrency || (sale.purchaseData as any)?.payment?.currency || snapshot.currency || BASE_CURRENCY).toUpperCase();
            const pricePaid = sale.paidAmountCents != null ? sale.paidAmountCents / 100 : sale.price;
            res.json(toBuyerItinerary({
                ...snapshot,
                ...mediaOverride,
                creator: mergedCreator,
                purchaseId: sale.id,
                purchasedAt: serializeDate(sale.createdAt),
                pricePaid,
                currency: paidCurrency,
            }));
            return;
        }

        const it = await prisma.itinerary.findUnique({
            where: { id: itineraryId },
            include: PURCHASED_ITINERARY_INCLUDE,
        });
        if (!it) { res.status(404).json({ error: 'Itinerary not found' }); return; }

        // Reaproveita o mesmo shape do GET /:id (a tela pós-compra consome
        // o mesmo payload). Pular o gate de status público: quem comprou
        // tem acesso mesmo se o roteiro depois foi pausado/arquivado.
        const payload = buildPurchasedItineraryPayload(it, sale);
        const paidCurrency = String(sale.paidCurrency || (sale.purchaseData as any)?.payment?.currency || payload.currency || BASE_CURRENCY).toUpperCase();
        const pricePaid = sale.paidAmountCents != null ? sale.paidAmountCents / 100 : sale.price;
        res.json(toBuyerItinerary({ ...payload, pricePaid, currency: paidCurrency }));
    } catch (error) {
        console.error('Error fetching purchased itinerary:', error);
        res.status(500).json({ error: 'Failed to fetch purchased itinerary' });
    }
});

// GET /api/itineraries/:id/creator
// Visão completa para o criador dono do roteiro, incluindo rascunhos,
// rejeitados e itens em análise. Usada pelo app para editar e ver status.
router.get('/:id/creator', optionalAuthMiddleware, async (req: AuthRequest, res: Response) => {
    try {
        const id = req.params.id as string;
        const it = await prisma.itinerary.findUnique({
            where: { id },
            include: {
                creator: { include: { traveler: { select: { id: true, name: true, avatar: true } } } },
                images: { orderBy: { order: 'asc' }, select: { url: true } },
                days: { orderBy: { dayNumber: 'asc' }, include: { activities: { orderBy: { order: 'asc' } } } },
                accommodations: { orderBy: { order: 'asc' } },
                transports: { orderBy: { order: 'asc' } },
                checklists: { orderBy: { order: 'asc' } },
                sales: { select: { id: true, price: true, createdAt: true } },
            },
        });
        if (!it) {
            res.status(404).json({ error: 'Itinerary not found' });
            return;
        }
        if (!(await requireCreatorOwner(req, res, it.creatorId))) return;

        // `approvedBy` é o id do admin: nunca sai para o criador.
        const { approvedBy: _approvedBy, ...ownView } = it as any;
        res.json(await signDocRefs({
            ...ownView,
            images: it.images.map(img => img.url),
            creator: {
                id: it.creator.id,
                name: it.creator.traveler.name,
                travelerId: it.creator.traveler.id,
                avatar: it.creator.traveler.avatar,
            },
        }, req));
    } catch (error) {
        console.error('[itineraries.creator.get] Error:', error);
        res.status(500).json({ error: 'Failed to fetch creator itinerary' });
    }
});

// PATCH /api/itineraries/:id/creator/status
// Ações de status do criador: reenviar para análise, pausar e republicar
// roteiro pausado. Aprovação/rejeição seguem exclusivas do admin.
router.patch('/:id/creator/status', optionalAuthMiddleware, async (req: AuthRequest, res: Response) => {
    try {
        const id = req.params.id as string;
        const requestedStatus = normalizeStatus(req.body?.status);
        if (!requestedStatus || !CREATOR_STATUS_ACTIONS.includes(requestedStatus as any)) {
            res.status(400).json({ error: 'Invalid status for a creator action.' });
            return;
        }

        const existing = await prisma.itinerary.findUnique({
            where: { id },
            include: {
                days: { include: { activities: true } },
                accommodations: true,
                transports: true,
                checklists: true,
            },
        });
        if (!existing) {
            res.status(404).json({ error: 'Itinerary not found' });
            return;
        }
        if (!(await requireCreatorOwner(req, res, existing.creatorId))) return;

        const current = existing.status as string;
        if (requestedStatus === 'PAUSED' && current !== 'ACTIVE') {
            res.status(400).json({ error: 'Only published itineraries can be paused.' });
            return;
        }
        if (requestedStatus === 'ACTIVE' && !['PAUSED', 'APPROVED'].includes(current)) {
            res.status(400).json({ error: 'Only paused or approved itineraries can be published by the creator.' });
            return;
        }
        if (requestedStatus === 'PENDING_REVIEW') {
            const issues = validateItinerarySubmission(existing);
            if (issues.length) {
                res.status(400).json({ error: `Fix these before submitting: ${issues.join(' ')}` });
                return;
            }
        }

        // Pausar precisa ser atômico com a limpeza de favoritos: ninguém que
        // não comprou deve continuar vendo o roteiro em "Favoritos" depois
        // que ele sai do ar. Vendas/snapshots/customizações NUNCA são
        // tocadas aqui — só o SavedItem (favorito), que é puramente
        // navegacional.
        const statusSelect = { id: true, status: true, approvalNote: true, approvedAt: true, updatedAt: true } as const;
        let enteredReview = false;
        const updated = await prisma.$transaction(async (tx) => {
            if (requestedStatus === 'PENDING_REVIEW') {
                // Só a transição real (status anterior ≠ PENDING_REVIEW) avisa o
                // admin; reenviar um roteiro que já está em análise não duplica.
                const moved = await tx.itinerary.updateMany({
                    where: { id, status: { not: 'PENDING_REVIEW' } },
                    data: { status: 'PENDING_REVIEW', approvalNote: null, approvedAt: null, approvedBy: null },
                });
                enteredReview = moved.count === 1;
                return tx.itinerary.findUniqueOrThrow({ where: { id }, select: statusSelect });
            }
            const result = await tx.itinerary.update({
                where: { id },
                data: { status: requestedStatus as any },
                select: statusSelect,
            });
            if (requestedStatus === 'PAUSED') {
                await tx.savedItem.deleteMany({ where: { itineraryId: id } });
            }
            return result;
        });

        if (enteredReview) {
            prisma.creator
                .findUnique({ where: { id: existing.creatorId }, select: { traveler: { select: { name: true } } } })
                .then((c) => sendItinerarySubmittedForReviewEmail({
                    creatorName: c?.traveler?.name || 'A creator',
                    itineraryId: existing.id,
                    itineraryTitle: existing.title,
                    destination: existing.destination,
                    country: existing.country,
                    price: existing.price,
                    currency: existing.currency,
                    days: existing.days?.length || null,
                }))
                .catch((e) => console.error('[itineraries.creator.status] admin email failed:', e?.message || e));
        }

        res.json(updated);
    } catch (error) {
        console.error('[itineraries.creator.status] Error:', error);
        res.status(500).json({ error: 'Failed to update itinerary status' });
    }
});

router.get('/:id', optionalAuthMiddleware, async (req: AuthRequest, res: Response) => {
    try {
        const previewInclude = {
            creator: { include: { traveler: { select: { name: true, avatar: true, id: true } } } },
            images: { orderBy: { order: 'asc' as const }, select: { url: true } },
            // Prévia: só o necessário para contentCounts. Atividades e arquivos ficam de fora.
            days: { orderBy: { dayNumber: 'asc' as const }, select: { dayNumber: true } },
            accommodations: { orderBy: { order: 'asc' as const } },
            transports:     { orderBy: { order: 'asc' as const } },
            checklists:     { orderBy: { order: 'asc' as const }, select: { category: true, item: true } },
            reviews: { where: { hidden: false }, include: { images: true, responses: true }, orderBy: { createdAt: 'desc' as const }, take: 10 },
            _count: { select: { sales: true } },
        };
        const ownerInclude = {
            ...previewInclude,
            days: { orderBy: { dayNumber: 'asc' as const }, include: { activities: { orderBy: { order: 'asc' as const } } } },
            files: true,
            checklists: { orderBy: { order: 'asc' as const } },
        };

        let it = await prisma.itinerary.findUnique({
            where: { id: req.params.id as string },
            include: previewInclude,
        });

        if (!it) { res.status(404).json({ error: 'Itinerary not found' }); return; }

        // Endpoint público: SOMENTE ACTIVE é visível para quem não é o dono.
        // PAUSED/ARCHIVED respondem como se o conteúdo não existisse — nunca
        // revelam status interno. O dono sempre pode ver o próprio roteiro
        // aqui (mas a rota dedicada /:id/creator é a canônica para isso).
        // Compradores usam /:id/purchased, que ignora esse gate.
        const isPublic = isPublicItineraryStatus(it.status);
        const isOwner  = req.traveler?.travelerId === (it as any).creator?.traveler?.id;
        if (!isPublic && !isOwner) {
            res.status(404).json({ error: 'Itinerary not found' });
            return;
        }

        if (isOwner) {
            it = await prisma.itinerary.findUnique({
                where: { id: req.params.id as string },
                include: ownerInclude,
            });
            if (!it) { res.status(404).json({ error: 'Itinerary not found' }); return; }
        }

        const i = it as any;

        // Map accommodations (format also as accommodationOptions for post-purchase screen)
        const accommodationList = (i.accommodations || []).map((a: any) => ({
            id: a.id, name: a.name, neighborhood: a.neighborhood,
            description: a.description, priceRange: a.priceRange, rating: a.rating,
            externalLink: a.externalLink, address: a.address, mapLink: a.mapLink,
            tips: a.tips, nights: a.nights, startDate: a.startDate, endDate: a.endDate,
            totalPrice: a.totalPrice, priceCurrency: a.priceCurrency, order: a.order,
            // Transparência graduada de custos (round-trip)
            spending: a.spending ?? undefined,
            cost: a.cost ?? undefined,
        }));

        // Map transports (also as transport.items for post-purchase screen)
        const transportList = (i.transports || []).map((t: any) => ({
            id: t.id, description: t.description, passTypes: t.passTypes,
            estimatedPrice: t.estimatedPrice, notes: t.notes,
            startDate: t.startDate, endDate: t.endDate,
            priceValue: t.priceValue, priceCurrency: t.priceCurrency, order: t.order,
            // Transparência graduada de custos (round-trip)
            spending: t.spending ?? undefined,
            cost: t.cost ?? undefined,
        }));

        // Map checklists (flatten to a single "checklist" array for post-purchase screen)
        const checklistList = (i.checklists || []).map((c: any) => ({
            id: c.id, category: c.category, item: c.item,
            isDefault: c.isDefault, order: c.order, completed: false,
        }));

        const result = {
            id: i.id, title: i.title, destination: i.destination, country: i.country,
            creator: {
                id: i.creator.id, name: i.creator.traveler.name,
                avatar: i.creator.traveler.avatar || '👤',
                verificationLevel: i.creator.verificationLevel.toLowerCase(),
                rating: i.creator.averageRating, salesCount: i.creator.totalSales,
            },
            // Vendas reais POR ROTEIRO. Top-level pra ser inequívoco vs
            // o salesCount do creator (acumulado).
            salesCount: (i as any)._count?.sales ?? 0,
            description: i.description, price: i.price, currency: i.currency,
            images: (i.images || []).map((img: any) => img.url), rating: i.rating,
            reviewCount: i.reviewCount, inclusions: i.inclusions,
            duration: i.duration, featured: i.featured,
            highlights: i.highlights, estimatedSpending: i.estimatedSpending,
            downloadCount: i.downloadCount,
            // ─── Identidade e comercial ───
            subtitle: i.subtitle, travelStyles: i.travelStyles, categories: i.categories,
            productType: i.productType, activeModules: i.activeModules,
            promoPrice: i.promoPrice,
            immediateAccess: i.immediateAccess, lifetimeAccess: i.lifetimeAccess,
            offlineDownload: i.offlineDownload, allowPdf: i.allowPdf, allowShare: i.allowShare,
            travelProofUrl: i.travelProofUrl,
            qualityScore: i.qualityScore, status: i.status,
            approvalNote: i.approvalNote, approvedAt: i.approvedAt,
            // ─── Destinos extras ───
            extraCities: i.extraCities || [], extraCountries: i.extraCountries || [],
            // ─── Datas da viagem ───
            tripStartDate: i.tripStartDate, tripEndDate: i.tripEndDate,
            // ─── Módulos (JSON) ───
            flightInfo:   i.flightInfo   || null,
            attractions:  i.attractions  || [],
            restaurants:  i.restaurants  || [],
            generalTips:  i.generalTips  || [],
            mediaUrls:    i.mediaUrls    || [],
            highlightPhotos: i.highlightPhotos || [],
            spendingProfile: i.spendingProfile || null,
            receiveList:  i.receiveList  || null,
            // ─── Transparência graduada de custos ───
            extraSpendingItems: i.extraSpendingItems || [],
            // ─── Relações (com alias compat pro mobile pós-compra) ───
            accommodations: accommodationList,
            accommodationOptions: accommodationList,  // alias para mobile pós-compra
            transports: transportList,
            transport: { items: transportList },       // alias para mobile pós-compra
            checklists: checklistList,
            checklist: checklistList,                  // alias para mobile pós-compra
            days: (i.days || []).map((d: any) => ({
                dayNumber: d.dayNumber, title: d.title, summary: d.summary,
                description: d.description,
                activities: (d.activities || []).map((a: any) => ({
                    id: a.id, title: a.title, description: a.description,
                    duration: a.duration, location: a.location, tips: a.tips,
                    time: a.time, type: a.type, icon: a.icon, images: a.images,
                    mapLink: a.mapLink, completed: a.completed, notes: a.notes,
                    latitude: a.latitude, longitude: a.longitude, category: a.category,
                })),
            })),
            files: (i.files || []).map((f: any) => ({ id: f.id, name: f.name, type: f.type, url: f.url, size: f.size })),
            reviews: (i.reviews || []).map((r: any) => ({
                id: r.id, rating: r.rating, text: r.comment,
                date: r.createdAt.toISOString().split('T')[0],
                verified: r.verified, helpful: r.helpful,
                user: { name: r.userName, location: r.userLocation, avatar: r.userAvatar, initial: r.userInitial },
                photos: (r.images || []).map((img: any) => img.url),
            })),
        };

        // Dono vê tudo (inclusive os próprios comprovantes). Qualquer outro
        // recebe só a prévia; o conteúdo completo sai por /:id/purchased.
        res.json(isOwner ? await signDocRefs(result, req) : toPublicItineraryPreview(result));
    } catch (error) {
        console.error('Error fetching itinerary:', error);
        res.status(500).json({ error: 'Failed to fetch itinerary' });
    }
});


// ─── QUALITY SCORE CALCULATOR ───────────────────────────────────────────────
// Blocos (total = 100 pts):
//   1. Identidade & Indexação  22 pts
//   2. Comercial               10 pts
//   3. Imagens de capa          8 pts
//   4. Itinerário dia a dia    20 pts
//   5. Módulos de conteúdo     20 pts
//   6. Estimativa de gasto      5 pts
//   7. Confiança & Qualidade   15 pts
// Quanto maior o score, mais destaque no app (home + buscas).
function calcItineraryQuality(data: any): number {
    let s = 0;

    // Bloco 1 — Identidade & Indexação (22 pts)
    if (data.title?.trim()) s += 5;
    if (data.subtitle?.trim()) s += 3;
    if (data.destination?.trim()) s += 4;
    if (data.country?.trim()) s += 2;
    if (data.description?.trim()) s += 3;
    if ((data.description?.trim().length ?? 0) >= 150) s += 2;
    if ((data.travelStyles?.length ?? 0) >= 1) s += 3;

    // Bloco 2 — Comercial (10 pts)
    // 8 pts no preço (era 6) porque os 2 pts que sobravam vinham de
    // "promoPrice OU installments". Parcelamento saiu do produto, e deixar
    // os 2 pts só na promoção obrigaria o roteirista a criar desconto para
    // não perder score. O bloco continua valendo 10 e o total, 100.
    if (parseFloat(data.price) > 0) s += 8;
    if ((data.categories?.length ?? 0) >= 1) s += 2;

    // Bloco 3 — Imagens de capa (8 pts)
    const imgs = Array.from(new Set([
        ...((data.images || []).filter(Boolean)),
        ...((data.highlightPhotos || []).filter(Boolean)),
    ]));
    if (imgs.length >= 1) s += 5;
    if (imgs.length >= 3) s += 3;

    // Bloco 4 — Itinerário dia a dia (20 pts)
    const days: any[] = data.days || [];
    if (days.length >= 1) s += 5;
    if (days.length >= parseInt(data.duration) || days.length >= (data.duration ?? 1)) s += 7;
    const totalActs = days.reduce((acc: number, d: any) => acc + (d.activities?.length ?? 0), 0);
    if (days.length > 0 && totalActs / days.length >= 2) s += 5;
    if (days.some((d: any) => d.activities?.some((a: any) => a.time?.trim()))) s += 3;

    // Bloco 5 — Módulos de conteúdo (20 pts)
    const accomms   = data.accommodations || [];
    const attrs     = data.attractions    || [];
    const rests     = data.restaurants    || [];
    const transps   = data.transports     || [];
    const tips      = data.generalTips    || [];
    const checks    = data.checklists     || [];
    if (accomms.length >= 1) s += 4;
    if (attrs.length   >= 1) s += 4;
    if (rests.length   >= 1) s += 4;
    if (transps.length >= 1) s += 4;
    if (tips.filter((t: string) => typeof t === 'string' && t.trim()).length >= 1) s += 2;
    if (checks.length  >= 1) s += 2;

    // Bloco 6 — Estimativa de gasto (5 pts)
    const sp = data.estimatedSpending;
    if (sp && (parseFloat(sp.min) > 0 || parseFloat(sp.max) > 0)) s += 5;

    // Bloco 7 — Confiança & Qualidade (15 pts)
    if (data.travelProofUrl?.trim()) s += 5;
    if ((data.highlights || []).filter(Boolean).length >= 2) s += 5;
    if ((data.inclusions || []).filter(Boolean).length >= 2) s += 5;

    return Math.min(Math.round(s), 100);
}

const CREATOR_WRITABLE_STATUSES = ['DRAFT', 'PENDING_REVIEW'] as const;
const CREATOR_STATUS_ACTIONS = ['PENDING_REVIEW', 'ACTIVE', 'PAUSED'] as const;

function normalizeStatus(value: unknown): string | null {
    if (typeof value !== 'string') return null;
    return value.trim().toUpperCase();
}

function hasContentUpdate(body: any): boolean {
    const keys = [
        'title', 'destination', 'country', 'description', 'price', 'currency', 'duration',
        'highlights', 'inclusions', 'estimatedSpending', 'images', 'days', 'subtitle',
        'travelStyles', 'categories', 'productType', 'activeModules', 'promoPrice',
        'immediateAccess', 'lifetimeAccess', 'offlineDownload', 'allowPdf',
        'allowShare', 'accommodations', 'transports', 'checklists', 'travelProofUrl',
        'extraCities', 'extraCountries', 'flightInfo', 'attractions', 'restaurants',
        'generalTips', 'mediaUrls', 'highlightPhotos', 'tripStartDate', 'tripEndDate',
        'spendingProfile', 'receiveList', 'extraSpendingItems',
    ];
    return keys.some(key => Object.prototype.hasOwnProperty.call(body || {}, key));
}

function parseDecimalInput(value: unknown): number {
    if (typeof value === 'number') return Number.isFinite(value) ? value : NaN;
    if (typeof value !== 'string') return NaN;
    const trimmed = value.trim();
    if (!trimmed) return NaN;
    const normalized = trimmed
        .replace(/\s/g, '')
        .replace(/\.(?=\d{3}(?:\D|$))/g, '')
        .replace(',', '.');
    return Number(normalized);
}

function parseIntegerInput(value: unknown): number {
    if (typeof value === 'number') return Number.isFinite(value) ? Math.trunc(value) : NaN;
    if (typeof value !== 'string') return NaN;
    const parsed = parseInt(value.trim(), 10);
    return Number.isFinite(parsed) ? parsed : NaN;
}

function activityHasContent(activity: any): boolean {
    return !!(
        String(activity?.title || '').trim()
        || String(activity?.description || '').trim()
        || String(activity?.location || '').trim()
        || String(activity?.mapLink || '').trim()
    );
}

function dayIsCompleteForSubmission(day: any): boolean {
    if (!String(day?.description || '').trim()) return false;
    const activities = Array.isArray(day?.activities) ? day.activities : [];
    const realActivities = activities.filter(activityHasContent);
    return realActivities.length > 0
        && realActivities.every((activity: any) => String(activity?.title || '').trim());
}

function normalizeActivitiesForPersistence(activities: any[] | undefined): any[] {
    if (!Array.isArray(activities)) return [];
    return activities.filter(activityHasContent);
}

export function validateItinerarySubmission(data: any): string[] {
    const issues: string[] = [];
    const activeModules = Array.isArray(data.activeModules) ? data.activeModules : [];
    const days = Array.isArray(data.days) ? data.days : [];
    const duration = parseIntegerInput(data.duration);
    const submissionDays = Number.isFinite(duration) && duration > 0
        ? days.slice(0, duration)
        : [];

    if (!String(data.title || '').trim()) issues.push('Add a title for your itinerary.');
    if (!String(data.destination || '').trim() || !String(data.country || '').trim()) issues.push('Enter the destination city and country.');
    if (!String(data.description || '').trim()) issues.push('Write a description for your itinerary.');
    if (!Array.isArray(data.categories) || data.categories.filter(Boolean).length < 1) issues.push('Select at least 1 category.');
    if (!Number.isFinite(parseDecimalInput(data.price)) || parseDecimalInput(data.price) <= 0) issues.push('Set a valid sale price.');
    else {
        // Preço mínimo (a VAMO paga a taxa do cartão com os 20% dela). Só vale ao enviar para revisão.
        const tooLow = minPriceIssue(parseDecimalInput(data.price), data.currency);
        if (tooLow) issues.push(tooLow);
    }
    if (!Number.isFinite(duration) || duration < 1) issues.push('The duration must be at least 1 day.');
    if (!String(data.travelProofUrl || '').trim()) issues.push('Attach your proof of travel.');
    if (activeModules.length < 1) issues.push('Turn on at least 1 module.');
    // Duração é sempre obrigatória; o detalhamento diário só quando o módulo
    // "itinerario" está ativo (mesma regra de packages/shared/itinerary/validation.ts).
    const itinerarioActive = activeModules.includes('itinerario');
    const missingDays = itinerarioActive && Number.isFinite(duration) && duration > 0 && days.length < duration;
    if (missingDays) {
        issues.push(`Add all ${duration} days set in the itinerary duration.`);
    }

    const coverCount = new Set([
        ...((data.highlightPhotos || []).filter(Boolean)),
        ...((data.images || []).filter(Boolean)),
    ]).size;
    if (coverCount < 1) issues.push('Add at least 1 cover image.');

    const moduleIncomplete = (key: string): string | null => {
        if (key === 'itinerario') {
            const ok = Number.isFinite(duration)
                && duration > 0
                && days.length >= duration
                && submissionDays.every(dayIsCompleteForSubmission);
            return ok ? null : 'Fill in the daily itinerary with descriptions and activities.';
        }
        if (key === 'voo') {
            const out = data.flightInfo?.outbound;
            const ret = data.flightInfo?.return;
            const ok = !!(out?.originCity && out?.departureDate && out?.arrivalDate && ret?.originCity && ret?.departureDate && ret?.arrivalDate);
            return ok ? null : 'Fill in the minimum outbound and return details in My Flight.';
        }
        if (key === 'hospedagem') {
            const rows = Array.isArray(data.accommodations) ? data.accommodations : [];
            return rows.length > 0 && rows.every((a: any) => String(a.name || '').trim()) ? null : 'Add at least 1 lodging with a name.';
        }
        if (key === 'passeios') {
            const rows = Array.isArray(data.attractions) ? data.attractions : [];
            return rows.length > 0 && rows.every((a: any) => String(a.name || '').trim()) ? null : 'Add at least 1 tour or attraction.';
        }
        if (key === 'transporte') {
            const rows = Array.isArray(data.transports) ? data.transports : [];
            return rows.length > 0 && rows.every((t: any) => String(t.description || '').trim() && String(t.passTypes || '').trim()) ? null : 'Fill in the transportation tips.';
        }
        if (key === 'dicas') {
            const rows = Array.isArray(data.generalTips) ? data.generalTips : [];
            return rows.filter((t: string) => String(t || '').trim()).length >= 2 ? null : 'Add at least 2 insider tips.';
        }
        if (key === 'restaurantes') {
            const rows = Array.isArray(data.restaurants) ? data.restaurants : [];
            return rows.length > 0 && rows.every((r: any) => String(r.name || '').trim() && String(r.location || '').trim()) ? null : 'Add at least 1 restaurant with a name and location.';
        }
        if (key === 'checklist') {
            const rows = Array.isArray(data.checklists) ? data.checklists : [];
            return rows.filter((c: any) => String(c.item || '').trim()).length >= 5 ? null : 'Add at least 5 checklist items.';
        }
        if (key === 'gastos_extras') {
            const rows = Array.isArray(data.extraSpendingItems) ? data.extraSpendingItems : [];
            return rows.length > 0 && rows.every((e: any) => String(e.title || '').trim()) ? null : 'Fill in at least 1 extra expense.';
        }
        return null;
    };

    for (const moduleKey of activeModules) {
        // Faltam dias na duração: já reportado acima, sem duplicar.
        if (moduleKey === 'itinerario' && missingDays) continue;
        const error = moduleIncomplete(moduleKey);
        if (error) issues.push(error);
    }

    return Array.from(new Set(issues));
}

async function requireCreatorOwner(req: AuthRequest, res: Response, creatorId: string): Promise<boolean> {
    if (!req.traveler?.travelerId) {
        res.status(401).json({ error: 'Sign in as a creator to continue.' });
        return false;
    }
    const creator = await prisma.creator.findUnique({
        where: { id: creatorId },
        select: { travelerId: true },
    });
    if (!creator || creator.travelerId !== req.traveler.travelerId) {
        res.status(403).json({ error: 'You don\'t have permission to access this itinerary' });
        return false;
    }
    return true;
}

// ─── CREATE ───
// POST /api/itineraries (requires auth)
router.post('/', optionalAuthMiddleware, createAuditMiddleware('CREATE'), async (req: AuthRequest, res: Response) => {
    try {
        // Comprovantes: só documentos privados do próprio criador (SEC-03), e o
        // status de aprovação é sempre do servidor/admin (SEC-14).
        if (req.traveler?.travelerId) req.body = await canonicalizeDocRefs(req.body ?? {}, req.traveler.travelerId);
        req.body = enforceProofStatus(req.body ?? {});
        const {
            creatorId, title, destination, country, description,
            price, currency, duration, highlights, inclusions,
            estimatedSpending, featured, images, days,
            // New fields
            subtitle, travelStyles, categories, productType,
            activeModules, promoPrice,
            immediateAccess, lifetimeAccess, offlineDownload,
            allowPdf, allowShare,
            accommodations, transports, checklists,
            travelProofUrl,
            // ─── Novos campos (pós-audit) ───
            extraCities, extraCountries,
            flightInfo, attractions, restaurants, generalTips,
            mediaUrls, highlightPhotos,
            tripStartDate, tripEndDate,
            spendingProfile, receiveList,
            // ─── Transparência graduada de custos ───
            extraSpendingItems,
        } = req.body;
        void creatorId;

        if (!req.traveler?.travelerId) {
            res.status(401).json({ error: 'Sign in as a creator to publish itineraries.' });
            return;
        }

        const requestedStatus = normalizeStatus(req.body?.status) || 'PENDING_REVIEW';
        if (!CREATOR_WRITABLE_STATUSES.includes(requestedStatus as any)) {
            res.status(400).json({ error: 'Creators can only save a draft or submit for review.' });
            return;
        }

        // Validate required fields (description is optional — backend stores empty string if absent)
        const missing: string[] = [];
        if (!title)       missing.push('title');
        if (!destination) missing.push('destination');
        if (!country)     missing.push('country');
        if (!price)       missing.push('price');
        if (!duration)    missing.push('duration');
        if (missing.length) {
            console.warn('[itineraries.POST] Missing required fields:', missing, 'body keys:', Object.keys(req.body || {}));
            res.status(400).json({ error: `Missing required fields: ${missing.join(', ')}` });
            return;
        }
        // Validate styles max 3
        if (travelStyles && travelStyles.length > 3) {
            res.status(400).json({ error: 'Maximum of 3 travel styles' });
            return;
        }
        // Validate categories min 1 max 5
        if (categories && categories.length > 5) {
            res.status(400).json({ error: 'Maximum of 5 categories' });
            return;
        }

        // Resolve o criador exclusivamente pelo JWT. Não confiamos em
        // creatorId vindo do frontend porque isso vincula roteiro ao usuário errado.
        let resolvedCreatorId: string | null = null;
        const myCreator = await (prisma.creator as any).findUnique({
            where: { travelerId: req.traveler.travelerId },
            select: { id: true },
        });
        resolvedCreatorId = myCreator?.id || null;
        console.log('[POST /itineraries] creator resolved from token:', { travelerId: req.traveler.travelerId, creatorId: resolvedCreatorId });

        // Auto-promote: se o traveler logado ainda não tem Creator, criar agora.
        // Política de produto: criar o primeiro roteiro já torna o usuário um roteirista.
        if (!resolvedCreatorId) {
            const traveler = await prisma.traveler.findUnique({
                where: { id: req.traveler.travelerId },
                select: { id: true },
            });
            if (traveler) {
                // Bio pública começa vazia — nunca copiamos a bio geral do
                // traveler nem inventamos uma frase genérica. O roteirista
                // escreve a própria bio em /creator-profile-edit; até lá, a
                // tela pública mostra o fallback honesto (ver creatorBio.ts).
                const newCreator = await (prisma.creator as any).create({
                    data: {
                        travelerId: traveler.id,
                        bio: '',
                        verificationLevel: 'BASIC',
                    },
                    select: { id: true },
                });
                resolvedCreatorId = newCreator.id;
                console.log('[POST /itineraries] auto-created creator for traveler:', { travelerId: traveler.id, creatorId: resolvedCreatorId });
            }
        }
        if (!resolvedCreatorId) {
            res.status(401).json({ error: 'Sign in as a creator to publish itineraries.' });
            return;
        }

        if (requestedStatus === 'PENDING_REVIEW') {
            const issues = validateItinerarySubmission(req.body);
            if (issues.length) {
                res.status(400).json({ error: `Fix these before submitting: ${issues.join(' ')}` });
                return;
            }
        }

        if (currency !== undefined && currency !== null && currency !== '' && !normalizeSaleCurrency(currency)) {
            res.status(400).json({ error: 'Currency must be AUD, USD, EUR, GBP or BRL.' });
            return;
        }

        const qualityScore = calcItineraryQuality(req.body);

        const itinerary = await prisma.itinerary.create({
            data: {
                creatorId: resolvedCreatorId,
                title,
                destination,
                country,
                description: description || '',
                price: parseDecimalInput(price),
                currency: normalizeSaleCurrency(currency) ?? BASE_CURRENCY,
                duration: parseIntegerInput(duration),
                highlights: highlights || [],
                inclusions: inclusions || [],
                estimatedSpending: estimatedSpending || undefined,
                featured: false, // destaque é decisão do admin (SEC-14)
                subtitle: subtitle || undefined,
                travelStyles: travelStyles || [],
                categories: categories || [],
                productType: productType || 'DIGITAL',
                activeModules: activeModules || [],
                promoPrice: promoPrice ? parseDecimalInput(promoPrice) : undefined,
                immediateAccess: immediateAccess ?? true,
                lifetimeAccess: lifetimeAccess ?? true,
                offlineDownload: offlineDownload ?? true,
                allowPdf: allowPdf ?? false,
                allowShare: allowShare ?? true,
                qualityScore,
                status: requestedStatus as any,
                approvalNote: null,
                approvedAt: null,
                approvedBy: null,
                travelProofUrl: travelProofUrl || undefined,
                // ─── Novos campos ───
                extraCities: extraCities || [],
                extraCountries: extraCountries || [],
                flightInfo: flightInfo || undefined,
                attractions: attractions || undefined,
                restaurants: restaurants || undefined,
                generalTips: generalTips || [],
                mediaUrls: mediaUrls || [],
                highlightPhotos: highlightPhotos || [],
                tripStartDate: tripStartDate ? new Date(tripStartDate) : undefined,
                tripEndDate: tripEndDate ? new Date(tripEndDate) : undefined,
                spendingProfile: spendingProfile || undefined,
                receiveList: receiveList || undefined,
                // ─── Transparência graduada de custos: módulo "Gastos Extras" ───
                extraSpendingItems: extraSpendingItems ?? undefined,
                images: images?.length ? {
                    create: images.map((url: string, i: number) => ({ url, order: i })),
                } : undefined,
                days: days?.length ? {
                    create: days.map((day: any) => ({
                        dayNumber: day.dayNumber,
                        title: day.title,
                        summary: day.summary || '',
                        description: day.description || '',
                        activities: normalizeActivitiesForPersistence(day.activities).length ? {
                            create: normalizeActivitiesForPersistence(day.activities).map((act: any, i: number) => ({
                                order: i,
                                title: act.title,
                                description: act.description || '',
                                duration: act.duration || '',
                                location: act.location || '',
                                tips: act.tips || '',
                                time: act.time || '',
                                type: act.type || 'activity',
                                icon: act.icon || '📍',
                                images: act.images || [],
                                mapLink: act.mapLink || '',
                                latitude: act.latitude ? parseFloat(act.latitude) : undefined,
                                longitude: act.longitude ? parseFloat(act.longitude) : undefined,
                                category: act.category || undefined,
                            })),
                        } : undefined,
                    })),
                } : undefined,
                accommodations: accommodations?.length ? {
                    create: accommodations.map((a: any, i: number) => ({
                        name: a.name, neighborhood: a.neighborhood || '',
                        description: a.description || '', priceRange: a.priceRange || '',
                        rating: a.rating ? parseFloat(a.rating) : undefined,
                        externalLink: a.externalLink || '',
                        address: a.address || undefined,
                        mapLink: a.mapLink || undefined,
                        tips: a.tips || undefined,
                        nights: a.nights ? parseInt(a.nights) : undefined,
                        startDate: a.startDate || undefined,
                        endDate: a.endDate || undefined,
                        totalPrice: a.totalPrice || undefined,
                        priceCurrency: a.priceCurrency || undefined,
                        // Transparência graduada de custos
                        spending: a.spending ?? undefined,
                        cost: a.cost ?? undefined,
                        order: i,
                    })),
                } : undefined,
                transports: transports?.length ? {
                    create: transports.map((t: any, i: number) => ({
                        description: t.description || '', passTypes: t.passTypes || '',
                        estimatedPrice: t.estimatedPrice || '', notes: t.notes || '',
                        startDate: t.startDate || undefined,
                        endDate: t.endDate || undefined,
                        priceValue: t.priceValue || undefined,
                        priceCurrency: t.priceCurrency || undefined,
                        // Transparência graduada de custos
                        spending: t.spending ?? undefined,
                        cost: t.cost ?? undefined,
                        order: i,
                    })),
                } : undefined,
                checklists: checklists?.length ? {
                    create: checklists.map((c: any, i: number) => ({
                        category: c.category, item: c.item,
                        isDefault: c.isDefault ?? true, order: i,
                    })),
                } : undefined,
            },
            include: {
                images: true,
                days: { include: { activities: true } },
                accommodations: { orderBy: { order: 'asc' } },
                transports: { orderBy: { order: 'asc' } },
                checklists: { orderBy: { order: 'asc' } },
                creator: { include: { traveler: { select: { name: true, avatar: true } } } },
            },
        });

        res.status(201).json(itinerary);
    } catch (error: any) {
        // Surface a useful message to the frontend so the user knows what to fix.
        const code = error?.code;
        const meta = error?.meta;
        console.error('[itineraries.POST] Error creating itinerary:', {
            message: error?.message, code, meta,
        });
        let userMessage = 'Failed to create itinerary';
        if (code === 'P2003') userMessage = `Foreign key constraint failed (${meta?.field_name || 'unknown'}). Check that the creatorId exists.`;
        else if (code === 'P2002') userMessage = `Duplicate value in ${meta?.target?.join(', ') || 'unique field'}.`;
        else if (error?.message) userMessage = `Server error: ${error.message}`;
        res.status(500).json({ error: userMessage });
    }
});

// ─── UPDATE ───
// PUT /api/itineraries/:id (requires auth)
router.put('/:id', optionalAuthMiddleware, createAuditMiddleware('UPDATE'), async (req: AuthRequest, res: Response) => {
    try {
        // Comprovantes: só documentos privados do próprio criador (SEC-03). URL
        // pública só se já estava gravada neste roteiro (legado até a migração).
        if (req.traveler?.travelerId) {
            const stored = await prisma.itinerary.findUnique({
                where: { id: req.params.id as string },
                select: {
                    travelProofUrl: true, attractions: true, restaurants: true, extraSpendingItems: true, flightInfo: true,
                    estimatedSpending: true,
                    accommodations: { select: { cost: true } }, transports: { select: { cost: true } },
                },
            });
            req.body = await canonicalizeDocRefs(req.body ?? {}, req.traveler.travelerId, existingProofRefs(stored));
        }
        const id = req.params.id as string;
        let {
            title, destination, country, description,
            price, currency, duration, highlights, inclusions,
            estimatedSpending, featured, status, images, days,
            // New fields
            subtitle, travelStyles, categories, productType,
            activeModules, promoPrice,
            immediateAccess, lifetimeAccess, offlineDownload,
            allowPdf, allowShare,
            accommodations, transports, checklists,
            travelProofUrl,
            // ─── Novos campos (pós-audit) ───
            extraCities, extraCountries,
            flightInfo, attractions, restaurants, generalTips,
            mediaUrls, highlightPhotos,
            tripStartDate, tripEndDate,
            spendingProfile, receiveList,
            // ─── Transparência graduada de custos ───
            extraSpendingItems,
        } = req.body;

        // Check itinerary exists
        const existing = await prisma.itinerary.findUnique({
            where: { id },
            include: {
                images: { orderBy: { order: 'asc' }, select: { url: true } },
                days: { include: { activities: true } },
                accommodations: true,
                transports: true,
                checklists: true,
            },
        });
        if (!existing) {
            res.status(404).json({ error: 'Itinerary not found' });
            return;
        }

        if (!(await requireCreatorOwner(req, res, existing.creatorId))) return;

        // SEC-14: status de comprovante recalculado pelo servidor. A aprovação do
        // admin só continua se valor, moeda e arquivos forem os mesmos.
        ({ accommodations, transports, attractions, restaurants, extraSpendingItems, flightInfo } =
            enforceProofStatus({ accommodations, transports, attractions, restaurants, extraSpendingItems, flightInfo }, existing));

        // Validate styles max 3
        if (travelStyles && travelStyles.length > 3) {
            res.status(400).json({ error: 'Maximum of 3 travel styles' });
            return;
        }
        if (categories && categories.length > 5) {
            res.status(400).json({ error: 'Maximum of 5 categories' });
            return;
        }

        // Build update data (only include fields that were sent)
        const updateData: any = {};
        if (title !== undefined) updateData.title = title;
        if (destination !== undefined) updateData.destination = destination;
        if (country !== undefined) updateData.country = country;
        if (description !== undefined) updateData.description = description;
        if (price !== undefined) updateData.price = parseDecimalInput(price);
        if (currency !== undefined) {
            const normalizedCurrency = normalizeSaleCurrency(currency);
            if (!normalizedCurrency) {
                res.status(400).json({ error: 'Currency must be AUD, USD, EUR, GBP or BRL.' });
                return;
            }
            updateData.currency = normalizedCurrency;
        }
        if (duration !== undefined) updateData.duration = parseIntegerInput(duration);
        if (highlights !== undefined) updateData.highlights = highlights;
        if (inclusions !== undefined) updateData.inclusions = inclusions;
        if (estimatedSpending !== undefined) updateData.estimatedSpending = estimatedSpending;
        // `featured` é decisão do admin (SEC-14): ignorado quando vem do criador.
        void featured;

        const requestedStatus = normalizeStatus(status);
        if (requestedStatus && !CREATOR_WRITABLE_STATUSES.includes(requestedStatus as any)) {
            res.status(400).json({ error: 'Creators can only save a draft or submit for review.' });
            return;
        }
        if (requestedStatus) {
            updateData.status = requestedStatus;
        } else if (hasContentUpdate(req.body) && !['DRAFT', 'PENDING_REVIEW'].includes(existing.status as string)) {
            updateData.status = 'PENDING_REVIEW';
        }
        // New fields
        if (subtitle !== undefined) updateData.subtitle = subtitle;
        if (travelStyles !== undefined) updateData.travelStyles = travelStyles;
        if (categories !== undefined) updateData.categories = categories;
        if (productType !== undefined) updateData.productType = productType;
        if (activeModules !== undefined) updateData.activeModules = activeModules;
        if (promoPrice !== undefined) updateData.promoPrice = promoPrice ? parseDecimalInput(promoPrice) : null;
        if (immediateAccess !== undefined) updateData.immediateAccess = immediateAccess;
        if (lifetimeAccess !== undefined) updateData.lifetimeAccess = lifetimeAccess;
        if (offlineDownload !== undefined) updateData.offlineDownload = offlineDownload;
        if (allowPdf !== undefined) updateData.allowPdf = allowPdf;
        if (allowShare !== undefined) updateData.allowShare = allowShare;
        if (travelProofUrl !== undefined) updateData.travelProofUrl = travelProofUrl;
        // ─── Novos campos ───
        if (extraCities !== undefined)     updateData.extraCities = extraCities;
        if (extraCountries !== undefined)  updateData.extraCountries = extraCountries;
        if (flightInfo !== undefined)      updateData.flightInfo = flightInfo;
        if (attractions !== undefined)     updateData.attractions = attractions;
        if (restaurants !== undefined)     updateData.restaurants = restaurants;
        if (generalTips !== undefined)     updateData.generalTips = generalTips;
        if (mediaUrls !== undefined)       updateData.mediaUrls = mediaUrls;
        if (highlightPhotos !== undefined) updateData.highlightPhotos = highlightPhotos;
        if (tripStartDate !== undefined)   updateData.tripStartDate = tripStartDate ? new Date(tripStartDate) : null;
        if (tripEndDate !== undefined)     updateData.tripEndDate = tripEndDate ? new Date(tripEndDate) : null;
        if (spendingProfile !== undefined) updateData.spendingProfile = spendingProfile;
        if (receiveList !== undefined)     updateData.receiveList = receiveList;
        // Transparência graduada de custos: módulo "Gastos Extras"
        if (extraSpendingItems !== undefined) updateData.extraSpendingItems = extraSpendingItems;

        // Recalculate quality score
        const merged = {
            ...existing,
            ...updateData,
            days: days ?? existing.days,
            accommodations: accommodations ?? existing.accommodations,
            transports: transports ?? existing.transports,
            checklists: checklists ?? existing.checklists,
            attractions: attractions ?? existing.attractions,
            restaurants: restaurants ?? existing.restaurants,
            generalTips: generalTips ?? existing.generalTips,
            highlightPhotos: highlightPhotos ?? existing.highlightPhotos,
            images: images ?? existing.images.map(img => img.url),
            extraSpendingItems: extraSpendingItems ?? existing.extraSpendingItems,
            flightInfo: flightInfo ?? existing.flightInfo,
        };
        updateData.qualityScore = calcItineraryQuality(merged);

        if (updateData.status === 'PENDING_REVIEW') {
            const issues = validateItinerarySubmission(merged);
            if (issues.length) {
                res.status(400).json({ error: `Fix these before submitting: ${issues.join(' ')}` });
                return;
            }
            updateData.approvalNote = null;
            updateData.approvedAt = null;
            updateData.approvedBy = null;
        }

        // Use a transaction for atomic updates
        const result = await prisma.$transaction(async (tx) => {
            // Update images if provided
            if (images !== undefined) {
                await tx.itineraryImage.deleteMany({ where: { itineraryId: id } });
                if (images.length > 0) {
                    await tx.itineraryImage.createMany({
                        data: images.map((url: string, i: number) => ({
                            itineraryId: id, url, order: i,
                        })),
                    });
                }
            }

            // Update days if provided
            if (days !== undefined) {
                const existingDays = await tx.itineraryDay.findMany({ where: { itineraryId: id } });
                for (const day of existingDays) {
                    await tx.itineraryActivity.deleteMany({ where: { dayId: day.id } });
                }
                await tx.itineraryDay.deleteMany({ where: { itineraryId: id } });

                for (const day of days) {
                    await tx.itineraryDay.create({
                        data: {
                            itineraryId: id,
                            dayNumber: day.dayNumber,
                            title: day.title,
                            summary: day.summary || '',
                            description: day.description || '',
                            activities: normalizeActivitiesForPersistence(day.activities).length ? {
                                create: normalizeActivitiesForPersistence(day.activities).map((act: any, i: number) => ({
                                    order: i,
                                    title: act.title,
                                    description: act.description || '',
                                    duration: act.duration || '',
                                    location: act.location || '',
                                    tips: act.tips || '',
                                    time: act.time || '',
                                    type: act.type || 'activity',
                                    icon: act.icon || '📍',
                                    images: act.images || [],
                                    mapLink: act.mapLink || '',
                                    latitude: act.latitude ? parseFloat(act.latitude) : undefined,
                                    longitude: act.longitude ? parseFloat(act.longitude) : undefined,
                                    category: act.category || undefined,
                                })),
                            } : undefined,
                        },
                    });
                }
            }

            // Update accommodations if provided
            if (accommodations !== undefined) {
                await tx.itineraryAccommodation.deleteMany({ where: { itineraryId: id } });
                if (accommodations.length > 0) {
                    for (let i = 0; i < accommodations.length; i++) {
                        const a = accommodations[i];
                        await tx.itineraryAccommodation.create({
                            data: {
                                itineraryId: id, name: a.name, neighborhood: a.neighborhood || '',
                                description: a.description || '', priceRange: a.priceRange || '',
                                rating: a.rating ? parseFloat(a.rating) : undefined,
                                externalLink: a.externalLink || '',
                                address: a.address || undefined,
                                mapLink: a.mapLink || undefined,
                                tips: a.tips || undefined,
                                nights: a.nights ? parseInt(a.nights) : undefined,
                                startDate: a.startDate || undefined,
                                endDate: a.endDate || undefined,
                                totalPrice: a.totalPrice || undefined,
                                priceCurrency: a.priceCurrency || undefined,
                                // Transparência graduada de custos
                                spending: a.spending ?? undefined,
                                cost: a.cost ?? undefined,
                                order: i,
                            },
                        });
                    }
                }
            }

            // Update transports if provided
            if (transports !== undefined) {
                await tx.itineraryTransport.deleteMany({ where: { itineraryId: id } });
                if (transports.length > 0) {
                    for (let i = 0; i < transports.length; i++) {
                        const t = transports[i];
                        await tx.itineraryTransport.create({
                            data: {
                                itineraryId: id, description: t.description || '',
                                passTypes: t.passTypes || '', estimatedPrice: t.estimatedPrice || '',
                                notes: t.notes || '',
                                startDate: t.startDate || undefined,
                                endDate: t.endDate || undefined,
                                priceValue: t.priceValue || undefined,
                                priceCurrency: t.priceCurrency || undefined,
                                // Transparência graduada de custos
                                spending: t.spending ?? undefined,
                                cost: t.cost ?? undefined,
                                order: i,
                            },
                        });
                    }
                }
            }

            // Update checklists if provided
            if (checklists !== undefined) {
                await tx.itineraryChecklist.deleteMany({ where: { itineraryId: id } });
                if (checklists.length > 0) {
                    for (let i = 0; i < checklists.length; i++) {
                        const c = checklists[i];
                        await tx.itineraryChecklist.create({
                            data: {
                                itineraryId: id, category: c.category, item: c.item,
                                isDefault: c.isDefault ?? true, order: i,
                            },
                        });
                    }
                }
            }

            // Update the itinerary itself
            return tx.itinerary.update({
                where: { id },
                data: updateData,
                include: {
                    images: { orderBy: { order: 'asc' } },
                    days: { orderBy: { dayNumber: 'asc' }, include: { activities: { orderBy: { order: 'asc' } } } },
                    accommodations: { orderBy: { order: 'asc' } },
                    transports: { orderBy: { order: 'asc' } },
                    checklists: { orderBy: { order: 'asc' } },
                    creator: { include: { traveler: { select: { name: true, avatar: true } } } },
                },
            });
        });

        res.json(result);
    } catch (error) {
        console.error('Error updating itinerary:', error);
        res.status(500).json({ error: 'Failed to update itinerary' });
    }
});

// ─── DELETE ───
// DELETE /api/itineraries/:id (requires auth)
//
// Buyer-access rule: creator "delete" is commercial archiving, never content
// destruction. ItinerarySale.itinerary, ItineraryImage and ItineraryFile all
// cascade on physical delete, so a hard delete can silently wipe a buyer's
// digital library. Keep admin-only destructive cleanup out of this endpoint.
router.delete('/:id', optionalAuthMiddleware, createAuditMiddleware('DELETE'), async (req: AuthRequest, res: Response) => {
    try {
        const id = req.params.id as string;
        const hardRequested = req.query.hard === 'true';

        const existing = await prisma.itinerary.findUnique({ where: { id: id as string } });
        if (!existing) {
            res.status(404).json({ error: 'Itinerary not found' });
            return;
        }

        if (!(await requireCreatorOwner(req, res, existing.creatorId))) return;

        const salesCount = await prisma.itinerarySale.count({ where: { itineraryId: id } });

        // Soft delete — archive. Removes from storefront/search/purchase
        // while preserving content for existing buyers. Favoritos de quem
        // não comprou somem junto (mesma regra da pausa); vendas, snapshots
        // e customizações nunca são tocados.
        await prisma.$transaction([
            prisma.itinerary.update({ where: { id }, data: { status: 'ARCHIVED' } }),
            prisma.savedItem.deleteMany({ where: { itineraryId: id } }),
        ]);
        res.json({
            success: true,
            message: 'Itinerary archived',
            mode: 'archive',
            salesCount,
            hardRequested,
        });
    } catch (error) {
        console.error('Error deleting itinerary:', error);
        res.status(500).json({ error: 'Failed to delete itinerary' });
    }
});

// ─── PURCHASE ───
// POST /api/itineraries/:id/purchase (traveler-auth required)
// Records an ItinerarySale so the itinerary appears in the traveler's "Meus Roteiros".
router.post('/:id/purchase', travelerAuthMiddleware, async (req: TravelerAuthRequest, res: Response) => {
    try {
        const itineraryId = req.params.id as string;
        const { paymentMethod } = req.body || {};
        const travelerId = req.traveler!.travelerId;

        // Compra sem pagamento só existe em testes automatizados explícitos
        // (SEC-06). Em qualquer ambiente real o acesso vem do Stripe Checkout.
        if (process.env.NODE_ENV !== 'test' || process.env.ALLOW_DEMO_PURCHASES !== 'true') {
            res.status(503).json({
                error: 'Online payment is required. No charge or access was granted.',
            });
            return;
        }

        const itinerary = await prisma.itinerary.findUnique({
            where: { id: itineraryId },
            include: PURCHASED_ITINERARY_INCLUDE,
        });
        if (!itinerary) { res.status(404).json({ error: 'Itinerary not found' }); return; }

        // Idempotent: if a sale already exists for this traveler+itinerary, return it.
        const existing = await prisma.itinerarySale.findFirst({
            where: { itineraryId, travelerId },
            select: { id: true },
        });
        if (existing) {
            res.json({ id: existing.id, itineraryId, travelerId, alreadyPurchased: true });
            return;
        }

        if (!isPurchasableItineraryStatus(itinerary.status)) {
            res.status(400).json({ error: 'Itinerary is not available for purchase' });
            return;
        }

        // Congelamos o snapshot UMA VEZ em `purchaseData.routeSnapshot`.
        // Esse é o formato compatível com o banco em produção e é lido pelo
        // /purchased, Meus Roteiros e customizações pós-compra.
        const snapshotPayload = toJsonSafe(buildPurchasedItineraryPayload(itinerary, {
            price: itinerary.price,
            createdAt: new Date(),
        }));

        // Cria a venda E incrementa `Creator.totalSales` na MESMA transação.
        // Sem o increment, `creator.salesCount` no list endpoint ficava parado
        // em 0 enquanto compras reais aconteciam — quebrava o "X vendas" nos
        // cards, no perfil do criador e na ordenação por popularidade.
        // Race-safe: o `increment` é atômico no SQL gerado pelo Prisma. O
        // índice único (itineraryId, travelerId) é a rede de segurança final
        // contra duas requisições concorrentes passando pelo check acima ao
        // mesmo tempo — tratamos P2002 como "já comprado", não como erro.
        try {
            const [sale] = await prisma.$transaction([
                prisma.itinerarySale.create({
                    data: {
                        itineraryId,
                        travelerId,
                        price: itinerary.price,
                        commission: computeCommission(itinerary.price), // taxa única em packages/shared/itinerary/commission.ts
                        purchaseData: {
                            routeSnapshot: snapshotPayload,
                        },
                    },
                    select: { id: true },
                }),
                prisma.creator.update({
                    where: { id: itinerary.creatorId },
                    data: { totalSales: { increment: 1 } },
                }),
            ]);
            res.json({ id: sale.id, itineraryId, travelerId, paymentMethod: paymentMethod || 'unknown', alreadyPurchased: false });
        } catch (err: any) {
            if (err?.code === 'P2002') {
                const winner = await prisma.itinerarySale.findFirst({ where: { itineraryId, travelerId }, select: { id: true } });
                res.json({ id: winner?.id, itineraryId, travelerId, paymentMethod: paymentMethod || 'unknown', alreadyPurchased: true });
                return;
            }
            throw err;
        }
    } catch (error) {
        console.error('Error creating itinerary purchase:', error);
        res.status(500).json({ error: 'Failed to record purchase' });
    }
});

// ─── COMPARTILHAMENTO ─────────────────────────────────────────────
// POST /api/itineraries/:id/share
//
// Registra um evento de compartilhamento (intent | completed | cancelled |
// failed) e devolve um shareCode + shareUrl rastreável. O caller (mobile)
// usa `shareUrl` na mensagem enviada ao share-sheet nativo.
//
// Política de gamificação:
//   - XP por evento ITINERARY_SHARED é concedido APENAS uma vez por share
//     único e respeita o teto mensal (MONTHLY_XP_CAPS.ITINERARY_SHARED=100).
//   - A missão "first_itinerary_shared" só conta com sharedCount >= 1.
//   - Não confiamos no SO para distinguir "compartilhou mesmo" vs "cancelou".
//     Registramos `intent` ao abrir o sheet e `completed` quando o
//     wrapper devolver sucesso. XP é dado APENAS em `completed`.
//
// Anti-abuso:
//   - Múltiplos cliques rápidos em "compartilhar" no MESMO roteiro contam um
//     evento por chamada (analytics), mas só pontuam até o cap mensal.
//   - Anonymous (sem token) é aceito (alguém pode compartilhar sem login),
//     mas não acumula XP — só serve para analytics.
const SHARE_SURFACES = new Set(['detail', 'card', 'purchased_itinerary', 'creator_dashboard']);
const SHARE_CHANNELS = new Set(['native_share', 'copy_link', 'whatsapp', 'telegram', 'email', 'sms', 'facebook', 'instagram', 'unknown']);
const SHARE_STATUSES = new Set(['intent', 'completed', 'cancelled', 'failed']);
const PUBLIC_WEB_URL = (process.env.PUBLIC_WEB_URL || 'https://vamo-ten.vercel.app').replace(/\/+$/, '');
const PUBLIC_BACKEND_URL = (process.env.PUBLIC_BACKEND_URL || 'https://vamo-699h.onrender.com').replace(/\/+$/, '');
const ITINERARY_SHARED_XP = 20;
const ITINERARY_SHARED_MONTHLY_CAP = 100;

/** Gera um shareCode curto, URL-safe e estatisticamente único (16 chars). */
function generateShareCode(): string {
    const alphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let out = '';
    for (let i = 0; i < 16; i++) {
        out += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    return out;
}

router.post('/:id/share', optionalAuthMiddleware, async (req: AuthRequest, res: Response) => {
    try {
        const itineraryId = req.params.id as string;
        const body = (req.body || {}) as {
            surface?: unknown; channel?: unknown; status?: unknown;
            actorRole?: unknown; saleId?: unknown;
        };

        const surface = typeof body.surface === 'string' && SHARE_SURFACES.has(body.surface)
            ? body.surface : 'detail';
        const channel = typeof body.channel === 'string' && SHARE_CHANNELS.has(body.channel)
            ? body.channel : 'unknown';
        const status = typeof body.status === 'string' && SHARE_STATUSES.has(body.status)
            ? body.status : 'intent';
        const actorRoleInput = typeof body.actorRole === 'string' ? body.actorRole : null;
        const saleId = typeof body.saleId === 'string' && body.saleId.trim()
            ? body.saleId.trim() : null;

        // Roteiro precisa existir e permitir compartilhamento.
        const itinerary = await prisma.itinerary.findUnique({
            where: { id: itineraryId },
            select: {
                id: true, status: true, allowShare: true, creatorId: true,
                creator: { select: { travelerId: true } },
            },
        });
        if (!itinerary) {
            res.status(404).json({ error: 'Itinerary not found' });
            return;
        }
        if (!itinerary.allowShare) {
            res.status(403).json({ error: 'This itinerary can\'t be shared.' });
            return;
        }
        // Vitrine pública: SOMENTE ACTIVE é compartilhável. Permitimos que o
        // próprio criador compartilhe rascunhos/pausados internamente (link
        // não é público de fato — só ele o recebe), mas qualquer outro
        // caller é bloqueado.
        const isPublic = isPublicItineraryStatus(itinerary.status);
        const isOwnerSharing = !!req.traveler?.travelerId
            && req.traveler.travelerId === (itinerary.creator?.travelerId || null);
        if (!isPublic && !isOwnerSharing) {
            res.status(403).json({ error: 'This itinerary isn\'t available for sharing yet.' });
            return;
        }

        const travelerId = req.traveler?.travelerId || null;
        // NEW-05: só grava saleId se a venda for deste viajante e deste roteiro.
        const ownedSaleId = saleId && travelerId
            ? (await prisma.itinerarySale.findFirst({ where: { id: saleId, travelerId, itineraryId }, select: { id: true } }))?.id ?? null
            : null;
        const actorRole = actorRoleInput === 'creator' || (isOwnerSharing && actorRoleInput !== 'traveler')
            ? 'creator' : 'traveler';
        // Vincula creatorId só quando o ator é o dono.
        const creatorIdForRecord = isOwnerSharing ? itinerary.creatorId : null;

        // Cria o registro. Re-tenta uma vez em colisão extremamente improvável de shareCode.
        let shareCode = generateShareCode();
        let share;
        for (let attempt = 0; attempt < 3; attempt++) {
            try {
                share = await (prisma as any).itineraryShare.create({
                    data: {
                        itineraryId,
                        travelerId,
                        creatorId: creatorIdForRecord,
                        saleId: ownedSaleId,
                        actorRole,
                        surface,
                        channel,
                        status,
                        shareCode,
                        completedAt: status === 'completed' ? new Date() : null,
                    },
                    select: { id: true, shareCode: true },
                });
                break;
            } catch (err: any) {
                if (err?.code === 'P2002' && attempt < 2) {
                    shareCode = generateShareCode();
                    continue;
                }
                throw err;
            }
        }
        if (!share) {
            res.status(500).json({ error: 'Failed to record the share' });
            return;
        }

        // XP / missão: só concedemos quando status === completed e há viajante logado.
        // Aplica teto mensal: conta XP já ganho via ITINERARY_SHARED neste mês.
        let xpAwarded = 0;
        let alreadyCompletedBefore = false;
        let missionCompleted = false;

        if (status === 'completed' && travelerId) {
            const now = new Date();
            const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

            const previousCompleted = await (prisma as any).itineraryShare.count({
                where: {
                    travelerId,
                    status: 'completed',
                    id: { not: share.id },
                },
            });
            alreadyCompletedBefore = previousCompleted > 0;
            missionCompleted = !alreadyCompletedBefore;

            const completedThisMonth = await (prisma as any).itineraryShare.count({
                where: {
                    travelerId,
                    status: 'completed',
                    completedAt: { gte: monthStart },
                    id: { not: share.id },
                },
            });
            const xpAlreadyThisMonth = completedThisMonth * ITINERARY_SHARED_XP;
            const remaining = Math.max(0, ITINERARY_SHARED_MONTHLY_CAP - xpAlreadyThisMonth);
            xpAwarded = Math.max(0, Math.min(ITINERARY_SHARED_XP, remaining));
        }

        const shareUrl = `${PUBLIC_BACKEND_URL}/api/share/${share.shareCode}/resolve`;

        res.status(201).json({
            shareId: share.id,
            shareCode: share.shareCode,
            shareUrl,
            // URL de destino caso o cliente prefira pular o backend (sem trackeamento).
            publicUrl: `${PUBLIC_WEB_URL}/itinerary/${itineraryId}`,
            xpAwarded,
            missionCompleted,
            alreadyCompletedBefore,
        });
    } catch (error) {
        console.error('[itineraries.share] Error:', error);
        res.status(500).json({ error: 'Failed to register share' });
    }
});

export default router;
