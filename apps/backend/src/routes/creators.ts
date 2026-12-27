import { Request, Response } from 'express';
import { Router } from '../lib/router';
import { earningOf, saleCurrencyOf, summarizeEarnings, summarizeEarningsByCurrency } from '../lib/money';
import type Stripe from 'stripe';
import prisma from '../lib/prisma';
import { travelerAuthMiddleware, TravelerAuthRequest } from '../middleware/traveler-auth';
import { getStripe, APP_BASE_URL } from '../lib/stripe';
import { isGenericCreatorBio } from '../utils/creatorBio';
import { PUBLIC_ITINERARY_WHERE } from '../lib/itineraryStatus';
import { calculateCreatorLevel, CREATOR_REPUTATION_BY_KEY } from '@vamo/shared';
import {
    buildRecommendationCandidate,
    rankRecommendationCandidates,
    classifyRecommendationResult,
    splitCsv,
    normalizeMatchText,
    type RecommendationCandidate,
} from '../utils/creatorRecommendation';
import { BASE_CURRENCY } from '@vamo/shared/itinerary';

const router = Router();

// ─── Stripe Connect (payouts do roteirista) ─────────────────────
// O vínculo criador→conta Connect fica na coluna `creators.stripeAccountId`
// (e também em metadata.creatorId da conta, usado só para recuperar contas antigas).
// O repasse dos 80% é feito por src/jobs/payouts.ts.

type PayoutStatus = 'not_started' | 'pending' | 'verified' | 'restricted' | 'disabled';

/** Mapeia o estado da conta Connect para o status que a UI já conhece. */
function mapAccountStatus(account: Stripe.Account | null): {
    status: PayoutStatus;
    chargesEnabled: boolean;
    payoutsEnabled: boolean;
    detailsSubmitted: boolean;
    requirementsDue: string[];
} {
    if (!account) {
        return { status: 'not_started', chargesEnabled: false, payoutsEnabled: false, detailsSubmitted: false, requirementsDue: [] };
    }
    const detailsSubmitted = !!account.details_submitted;
    const payoutsEnabled = !!account.payouts_enabled;
    const chargesEnabled = !!account.charges_enabled;
    const disabledReason = account.requirements?.disabled_reason || null;
    const requirementsDue = account.requirements?.currently_due ?? [];

    let status: PayoutStatus;
    if (payoutsEnabled && detailsSubmitted) status = 'verified';
    else if (disabledReason && disabledReason.startsWith('rejected')) status = 'disabled';
    else if (disabledReason) status = 'restricted';
    else if (detailsSubmitted || requirementsDue.length > 0) status = 'pending';
    else status = 'pending'; // conta criada mas onboarding ainda não concluído
    return { status, chargesEnabled, payoutsEnabled, detailsSubmitted, requirementsDue };
}

/** Resolve o creator do token (sem fallback). */
async function resolveCreatorFromToken(req: TravelerAuthRequest): Promise<{ id: string; travelerId: string } | null> {
    const travelerId = req.traveler?.travelerId;
    if (!travelerId) return null;
    const creator = await prisma.creator.findUnique({ where: { travelerId }, select: { id: true, travelerId: true } });
    return creator || null;
}

/** Acha a conta Connect do criador: pela coluna `stripeAccountId` e, se vazia, pela metadata (e grava a coluna). */
async function findCreatorStripeAccount(stripe: Stripe, creatorId: string): Promise<Stripe.Account | null> {
    const saved = await prisma.creator.findUnique({ where: { id: creatorId }, select: { stripeAccountId: true } });
    if (saved?.stripeAccountId) {
        try {
            const account = await stripe.accounts.retrieve(saved.stripeAccountId);
            if (!(account as any).deleted) return account as Stripe.Account;
        } catch (e: any) {
            console.error('[stripe] conta Connect salva não encontrada:', e?.message || e);
        }
    }
    for await (const account of stripe.accounts.list({ limit: 100 })) {
        if (account.metadata?.creatorId === creatorId) {
            await prisma.creator.update({ where: { id: creatorId }, data: { stripeAccountId: account.id } }).catch(() => {});
            return account;
        }
    }
    return null;
}

// GET /api/creators/me/stripe/account-status
router.get('/me/stripe/account-status', travelerAuthMiddleware, async (req: TravelerAuthRequest, res: Response) => {
    try {
        const creator = await resolveCreatorFromToken(req);
        if (!creator) { res.json({ connected: false, ...mapAccountStatus(null) }); return; }

        const stripe = getStripe();
        if (!stripe) { res.json({ connected: false, stripeConfigured: false, ...mapAccountStatus(null) }); return; }

        const account = await findCreatorStripeAccount(stripe, creator.id);
        res.json({ connected: !!account, stripeConfigured: true, accountId: account?.id ?? null, ...mapAccountStatus(account) });
    } catch (error: any) {
        console.error('[stripe.account-status] error:', error?.message);
        res.status(500).json({ error: 'Failed to check payout status.' });
    }
});

// POST /api/creators/me/stripe/onboarding-link
// Cria (ou recupera) a conta Connect Express do criador e devolve o link de
// onboarding hospedado pela Stripe (cadastro de banco + verificação de identidade).
router.post('/me/stripe/onboarding-link', travelerAuthMiddleware, async (req: TravelerAuthRequest, res: Response) => {
    try {
        const creator = await resolveCreatorFromToken(req);
        if (!creator) { res.status(403).json({ error: 'Creator profile not found.' }); return; }

        const stripe = getStripe();
        if (!stripe) { res.status(503).json({ error: 'Payouts are unavailable right now (Stripe is not configured).' }); return; }

        const traveler = await prisma.traveler.findUnique({ where: { id: creator.travelerId }, select: { email: true } });

        let account = await findCreatorStripeAccount(stripe, creator.id);
        if (!account) {
            // Conta Express. País = padrão da plataforma (omitido). `transfers`
            // é a capability necessária para receber repasses.
            account = await stripe.accounts.create({
                type: 'express',
                email: traveler?.email || undefined,
                metadata: { creatorId: creator.id, travelerId: creator.travelerId },
                capabilities: { transfers: { requested: true } },
                business_type: 'individual',
            });
            await prisma.creator.update({ where: { id: creator.id }, data: { stripeAccountId: account.id } });
        }

        // Cadastro iniciado no app Android/iOS: a página de retorno (web) devolve a pessoa ao app.
        const appParam = req.body?.returnTo === 'app' ? '&app=1' : '';
        const link = await stripe.accountLinks.create({
            account: account.id,
            refresh_url: `${APP_BASE_URL}/creator-earnings?stripe=refresh${appParam}`,
            return_url: `${APP_BASE_URL}/creator-earnings?stripe=return${appParam}`,
            type: 'account_onboarding',
        });

        res.json({ url: link.url, accountId: account.id });
    } catch (error: any) {
        const msg: string = error?.message || '';
        console.error('[stripe.onboarding-link] error:', msg);
        // Caso comum: a plataforma ainda não fez signup do Connect no dashboard.
        if (/sign(ed)? up for Connect/i.test(msg)) {
            res.status(503).json({
                error: 'Payouts are still being enabled by VAMO. Please try again soon.',
                code: 'connect_not_enabled',
            });
            return;
        }
        res.status(500).json({ error: msg || 'Couldn\'t start payout setup.' });
    }
});

// GET /api/creators/me/earnings
router.get('/me/earnings', travelerAuthMiddleware, async (req: TravelerAuthRequest, res: Response) => {
    try {
        const creator = await prisma.creator.findUnique({
            where: { travelerId: req.traveler!.travelerId },
            include: {
                itineraries: {
                    select: {
                        id: true,
                        title: true,
                        sales: {
                            select: { id: true, price: true, commission: true, createdAt: true, payoutTransferredAt: true, paidAmountCents: true, creatorEarningCents: true, refundedCents: true, disputeLostCents: true, paymentStatus: true, paidCurrency: true, purchaseData: true },
                            orderBy: { createdAt: 'desc' },
                        },
                    },
                },
            },
        });
        if (!creator) {
            res.status(404).json({ error: 'Creator profile not found' });
            return;
        }

        const now = new Date();
        const allSales = creator.itineraries.flatMap((itinerary) => itinerary.sales.map((sale) => ({ itinerary, sale })));
        const transactions = allSales.map(({ itinerary, sale }) => {
            const e = earningOf(sale, now);
            return {
                id: sale.id,
                itineraryId: itinerary.id,
                itineraryTitle: itinerary.title,
                saleDate: sale.createdAt.toISOString(),
                grossAmount: sale.price,
                platformFee: sale.commission,
                // Ganho de 80% congelado na venda, proporcional ao que não foi devolvido (SEC-11/13).
                estimatedPayout: e.amount,
                currency: saleCurrencyOf(sale).toUpperCase(),
                status: e.status,
                releaseDate: e.releaseAt.toISOString(),
            };
        }).sort((a, b) => b.saleDate.localeCompare(a.saleDate));

        // Uma conta só (lib/money.ts): pendente = dentro dos 7 dias; disponível = liberado e
        // ainda não enviado; pago = já transferido. A tabela creator_balances não é usada.
        const salesForTotals = allSales.map((x) => x.sale);
        const totalsByCurrency = summarizeEarningsByCurrency(salesForTotals, now);
        const currencies = Object.keys(totalsByCurrency);
        const summaryCurrency = totalsByCurrency[BASE_CURRENCY]
            ? BASE_CURRENCY
            : (currencies[0] || BASE_CURRENCY);
        const totals = totalsByCurrency[summaryCurrency] || summarizeEarnings(salesForTotals, now);
        res.json({
            summary: {
                currency: summaryCurrency,
                availableBalance: totals.available,
                pendingBalance: totals.pending,
                nextPayoutDate: totals.nextReleaseAt ?? undefined,
                totalEarned: totals.totalEarned,
                paidOut: totals.paidOut,
                payoutAccountStatus: creator.stripeAccountId ? 'pending' : 'not_started',
                totalsByCurrency,
            },
            transactions,
        });
    } catch (error) {
        console.error('Error fetching creator earnings:', error);
        res.status(500).json({ error: 'Failed to load creator earnings' });
    }
});

// GET /api/creators - List all creators (single query, no N+1)
router.get('/', async (req: Request, res: Response) => {
    try {
        const creators = await (prisma.creator as any).findMany({
            include: {
                traveler: { select: { name: true, avatar: true, coverUrl: true } },
                // Vendas reais contam TODOS os status (histórico não some com
                // pausa/arquivamento) — mas a contagem pública de "roteiros
                // publicados" abaixo usa uma query separada só com ACTIVE.
                itineraries: {
                    select: { status: true, _count: { select: { sales: true } } },
                },
            },
        });

        const result = creators.map((c: any) => {
            const realTotalSales = c.itineraries.reduce(
                (sum: number, itinerary: any) => sum + itinerary._count.sales,
                0,
            );
            const publicItinerariesCount = c.itineraries.filter(
                (it: any) => it.status === PUBLIC_ITINERARY_WHERE.status,
            ).length;
            return {
                id: c.id, name: c.traveler.name, avatar: c.traveler.avatar || '👤',
                coverUrl: c.traveler.coverUrl || null,
                verificationLevel: c.verificationLevel.toLowerCase(),
                stats: {
                    itinerariesCount: publicItinerariesCount,
                    totalSales: realTotalSales, averageRating: c.averageRating,
                    responseTime: c.responseTime, tripsCompleted: c.tripsCompleted,
                },
                bio: isGenericCreatorBio(c.bio) ? null : c.bio, destinations: c.destinations,
                memberSince: c.memberSince.getFullYear().toString(),
                languages: c.languages,
                socialLinks: {
                    instagram: c.instagramUrl, youtube: c.youtubeUrl, blog: c.blogUrl,
                },
            };
        }).sort((a: any, b: any) => b.stats.totalSales - a.stats.totalSales);

        res.json(result);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch creators' });
    }
});

// GET /api/creators/by-traveler/:travelerId — resolve creatorId a partir do travelerId
router.get('/by-traveler/:travelerId', travelerAuthMiddleware, async (req: TravelerAuthRequest, res: Response) => {
    try {
        if (req.traveler?.travelerId !== req.params.travelerId) {
            res.status(403).json({ error: 'You can only look up your own creator profile.' });
            return;
        }
        const creator = await (prisma.creator as any).findUnique({
            where: { travelerId: req.params.travelerId },
            select: { id: true, travelerId: true, verificationLevel: true },
        });
        if (!creator) { res.status(404).json({ error: 'Creator not found for this traveler' }); return; }
        res.json({ id: creator.id, travelerId: creator.travelerId, verificationLevel: creator.verificationLevel });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch creator' });
    }
});

// ─── RECOMMENDED CREATORS ───────────────────────────────────────
// GET /api/creators/recommended
//
// Ranking real de "Criadores recomendados" (seção da tela de exploração de
// roteiros). NUNCA ordena só por vendas nem por média simples — ver
// calculateCreatorLevel/confidenceRating em @vamo/shared. Regras:
//
//  1. Elegibilidade: precisa ter ao menos 1 roteiro ACTIVE (senão não há
//     nada pra vender agora) E nível de reputação calculado >= "Roteirista
//     Recomendado" (ver CREATOR_REPUTATION_ORDER). Um criador com só
//     rascunhos/pendentes/pausados/arquivados nunca aparece aqui, mesmo
//     com histórico de vendas antigo.
//  2. Score de ranking pondera vendas reais (log1p, satura influência de
//     volume bruto), nota com confiança estatística (confidenceRating —
//     suaviza notas com poucas avaliações), o PRÓPRIO nível de reputação
//     (peso adicional, não único critério) e qualidade média dos roteiros
//     ATIVOS. `responseRatePct`/`complaintRatePct` ainda não têm dado real
//     persistido no produto — entram como 0 (nem penalizam nem promovem
//     por dado inexistente; documentado como limitação conhecida).
//  3. Bônus contextual (destino/categoria/estilo do filtro ativo) é somado
//     DEPOIS do score de reputação e é limitado (CONTEXT_BONUS_CAP) pra
//     nunca superar a diferença típica entre dois níveis de reputação —
//     um criador sem histórico nunca fica em primeiro só por ter 1 roteiro
//     no destino pesquisado, porque ele nem passa da elegibilidade.
//  4. Sem candidato elegível relacionado ao contexto → cai pros melhores
//     elegíveis GLOBAIS (nunca perfis aleatórios, nunca afrouxa o piso de
//     elegibilidade só pra preencher a seção).
router.get('/recommended', async (req: Request, res: Response) => {
    try {
        const {
            destination, country, categories, travelStyles, limit: limitParam,
        } = req.query as Record<string, string | undefined>;

        const parsedLimit = parseInt(String(limitParam ?? ''), 10);
        const limit = Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 20) : 4;

        const wantedCategories = splitCsv(categories);
        const wantedStyles = splitCsv(travelStyles);
        const wantedDestination = normalizeMatchText(destination);
        const wantedCountry = normalizeMatchText(country);
        const hasContext = !!(wantedDestination || wantedCountry || wantedCategories.length || wantedStyles.length);

        const creators = await (prisma.creator as any).findMany({
            include: {
                traveler: { select: { name: true, avatar: true, coverUrl: true } },
                itineraries: {
                    select: {
                        id: true, title: true, status: true, destination: true, country: true,
                        categories: true, travelStyles: true, qualityScore: true,
                        reviews: { select: { rating: true } },
                        _count: { select: { sales: true } },
                        images: { orderBy: { order: 'asc' }, take: 1, select: { url: true } },
                    },
                },
            },
        });

        const candidates: RecommendationCandidate[] = creators.map((c: any) => buildRecommendationCandidate(
            { ...c, itineraries: c.itineraries.map((it: any) => ({ ...it, coverImage: it.images?.[0]?.url ?? null })) },
            { wantedDestination, wantedCountry, wantedCategories, wantedStyles },
        ));

        // Fallback automático embutido no próprio score: o bônus contextual
        // só existe quando há match real — sem nenhum match no pool
        // elegível, o ranking cai naturalmente pros melhores critérios
        // GLOBAIS (nunca afrouxa elegibilidade nem mostra perfil aleatório
        // só pra preencher a seção).
        const eligible = candidates.filter((c) => c.eligible);
        const ranked = rankRecommendationCandidates(eligible, limit);
        const type = classifyRecommendationResult(ranked, hasContext);

        res.json({ type, creators: ranked.map((c) => c.payload) });
    } catch (error) {
        console.error('[creators.recommended] error:', error);
        res.status(500).json({ error: 'Failed to fetch recommended creators' });
    }
});

// GET /api/creators/:id
router.get('/:id', async (req: Request, res: Response) => {
    try {
        const c = await (prisma.creator as any).findUnique({
            where: { id: req.params.id },
            include: {
                traveler: { select: { name: true, avatar: true, coverUrl: true } },
                itineraries: {
                    where: { ...PUBLIC_ITINERARY_WHERE },
                    include: {
                        images: { orderBy: { order: 'asc' }, take: 1, select: { url: true } },
                        _count: { select: { sales: true } },
                    },
                },
            },
        });

        if (!c) { res.status(404).json({ error: 'Creator not found' }); return; }
        // O perfil público lista apenas roteiros ativos, mas o total de
        // vendas deve preservar compras de roteiros arquivados.
        const realTotalSales = await prisma.itinerarySale.count({
            where: { itinerary: { creatorId: c.id } },
        });
        // Avaliação REAL (agregado de Review, não o campo cacheado
        // `Creator.averageRating`, que pode estar desatualizado) — mesma
        // fonte usada pelo ranking de /recommended, pra nunca divergir.
        const reviewAgg = await prisma.review.aggregate({
            where: { itinerary: { creatorId: c.id } },
            _avg: { rating: true },
            _count: { rating: true },
        });
        const realReviewCount = reviewAgg._count.rating;
        const realAverageRating = reviewAgg._avg.rating ?? 0;

        // Reputação REAL calculada — a MESMA fórmula/config de
        // /api/creators/recommended (@vamo/shared). O card de recomendado e
        // o perfil público nunca podem mostrar níveis diferentes pro mesmo
        // criador.
        const reputationLevelResult = calculateCreatorLevel({
            identityApproved: true,
            activeItineraries: c.itineraries.length,
            totalSales: realTotalSales,
            averageRating: realAverageRating,
            reviewCount: realReviewCount,
            manualAmbassador: String(c.verificationLevel).toUpperCase() === 'AMBASSADOR',
        });
        const reputationConfig = CREATOR_REPUTATION_BY_KEY[reputationLevelResult.level];

        const result = {
            id: c.id, name: c.traveler.name, avatar: c.traveler.avatar || '👤',
            coverUrl: c.traveler.coverUrl || null,
            verificationLevel: c.verificationLevel.toLowerCase(),
            // Reputação calculada (fonte de verdade). `verificationLevel`
            // acima é mantido só por compatibilidade com badges antigos que
            // ainda não migraram pra este campo — ver nota na ponte
            // VERIFICATION_TO_REPUTATION no mobile.
            reputation: {
                level: reputationConfig.level,
                label: reputationConfig.label,
                icon: reputationConfig.icon,
                color: reputationConfig.color,
            },
            stats: {
                itinerariesCount: c.itineraries.length, totalSales: realTotalSales,
                averageRating: realReviewCount > 0 ? Math.round(realAverageRating * 10) / 10 : null,
                reviewCount: realReviewCount,
                responseTime: c.responseTime,
                tripsCompleted: c.tripsCompleted,
            },
            bio: isGenericCreatorBio(c.bio) ? null : c.bio, destinations: c.destinations,
            memberSince: c.memberSince.getFullYear().toString(),
            languages: c.languages,
            socialLinks: { instagram: c.instagramUrl, youtube: c.youtubeUrl, blog: c.blogUrl },
            itineraries: c.itineraries.map((it: any) => ({
                id: it.id, title: it.title, destination: it.destination, country: it.country,
                price: it.price, currency: it.currency, rating: it.rating, reviewCount: it.reviewCount,
                duration: it.duration, images: it.images.map((img: any) => img.url),
                salesCount: it._count.sales, categories: it.categories, activeModules: it.activeModules,
            })),
        };

        res.json(result);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch creator' });
    }
});

export default router;
