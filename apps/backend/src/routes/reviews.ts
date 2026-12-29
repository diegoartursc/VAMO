import { Request, Response } from 'express';
import { z } from 'zod';
import { Router } from '../lib/router';
import { ACTIVE_SALE_WHERE } from '../lib/money';
import prisma from '../lib/prisma';
import { optionalAuthMiddleware, AuthRequest } from '../middleware/auth';
import { travelerAuthMiddleware, TravelerAuthRequest } from '../middleware/traveler-auth';
import { sendNewReviewEmail, sendReviewReportedEmail, sendReviewResponseEmail } from '../lib/mailer';

const reviewReplySchema = z.object({
    text: z.string().trim().min(1, 'Write a reply before sending.').max(2000, 'Keep the reply under 2000 characters.'),
});

const router = Router();

function normalizePhotoUrls(photos: unknown): string[] {
    if (!Array.isArray(photos)) return [];
    return photos
        .map((photo) => {
            if (typeof photo === 'string') return photo;
            if (photo && typeof photo === 'object' && typeof (photo as any).url === 'string') {
                return (photo as any).url;
            }
            return '';
        })
        .map((url) => url.trim())
        .filter((url) => /^https?:\/\//i.test(url));
}

// Avaliações escondidas pela moderação (hidden=true) não entram na nota nem na contagem.
export async function recalculateItineraryAndCreatorRating(itineraryId: string) {
    const itineraryReviews = await prisma.review.findMany({
        where: { itineraryId, hidden: false },
        select: { rating: true },
    });
    const newAvg = itineraryReviews.length > 0
        ? itineraryReviews.reduce((sum, r) => sum + r.rating, 0) / itineraryReviews.length
        : 0;

    const itinerary = await prisma.itinerary.update({
        where: { id: itineraryId },
        data: {
            rating: Math.round(newAvg * 10) / 10,
            reviewCount: itineraryReviews.length,
        },
        select: { creatorId: true },
    });

    const creatorReviews = await prisma.review.findMany({
        where: { itinerary: { creatorId: itinerary.creatorId }, hidden: false },
        select: { rating: true },
    });
    const creatorAvg = creatorReviews.length > 0
        ? creatorReviews.reduce((sum, r) => sum + r.rating, 0) / creatorReviews.length
        : 0;

    await prisma.creator.update({
        where: { id: itinerary.creatorId },
        data: { averageRating: creatorReviews.length > 0 ? Math.round(creatorAvg * 10) / 10 : null },
    });
}

// GET /api/reviews?packageId=X or ?itineraryId=X
router.get('/', async (req: Request, res: Response) => {
    try {
        const { packageId, itineraryId } = req.query;
        const where: any = { hidden: false };
        if (packageId) where.packageId = packageId as string;
        if (itineraryId) where.itineraryId = itineraryId as string;

        const reviews = await prisma.review.findMany({
            where,
            include: { images: { select: { url: true } }, responses: { select: { text: true, createdAt: true } } },
            orderBy: { createdAt: 'desc' },
        });

        const result = reviews.map(r => ({
            id: r.id, packageId: r.packageId, itineraryId: r.itineraryId,
            travelerId: r.travelerId,
            rating: r.rating, text: r.comment,
            date: r.createdAt.toISOString().split('T')[0],
            verified: r.verified, language: r.language, helpful: r.helpful,
            user: { name: r.userName, location: r.userLocation, avatar: r.userAvatar, initial: r.userInitial },
            photos: r.images.map(img => img.url),
            response: r.responses[0] ? { date: r.responses[0].createdAt.toISOString().split('T')[0], text: r.responses[0].text } : undefined,
        }));

        const totalReviews = result.length;
        const averageRating = totalReviews > 0 ? result.reduce((sum, r) => sum + r.rating, 0) / totalReviews : 0;

        res.json({ reviews: result, stats: { total: totalReviews, averageRating: Math.round(averageRating * 10) / 10 } });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch reviews' });
    }
});

// GET /api/reviews/my
// Retorna todas as avaliações feitas pelo traveler
router.get('/my', travelerAuthMiddleware, async (req: TravelerAuthRequest, res: Response) => {
    try {
        const travelerId = req.traveler!.travelerId;

        const reviews = await prisma.review.findMany({
            where: { travelerId },
            include: {
                images: { select: { url: true } },
                itinerary: { select: { id: true, title: true, destination: true, country: true, images: { select: { url: true }, take: 1, orderBy: { order: 'asc' } } } },
            },
            orderBy: { createdAt: 'desc' },
        });

        const result = reviews.map(r => ({
            id: r.id,
            itineraryId: r.itineraryId,
            rating: r.rating,
            comment: r.comment,
            date: r.createdAt.toISOString().split('T')[0],
            photos: r.images.map(img => img.url),
            itinerary: r.itinerary ? {
                id: r.itinerary.id,
                title: r.itinerary.title,
                destination: r.itinerary.destination,
                country: r.itinerary.country,
                image: r.itinerary.images[0]?.url ?? null,
            } : null,
        }));

        res.json({ reviews: result });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch reviews' });
    }
});

// POST /api/reviews
// Envia uma avaliação de roteiro comprado
router.post('/', optionalAuthMiddleware, async (req: AuthRequest, res: Response) => {
    try {
        const { itineraryId, rating, comment, photos } = req.body;
        const travelerId = req.traveler?.travelerId;

        // Validações básicas
        if (!travelerId) {
            return res.status(401).json({ error: 'Sign in to submit a review' });
        }
        if (!itineraryId || rating === undefined || rating === null) {
            return res.status(400).json({ error: 'itineraryId and rating are required' });
        }
        const numericRating = Number(rating);
        if (!Number.isFinite(numericRating) || numericRating < 1 || numericRating > 5) {
            return res.status(400).json({ error: 'rating must be between 1 and 5' });
        }
        const photoUrls = normalizePhotoUrls(photos);
        if (Array.isArray(photos) && photoUrls.length !== photos.length) {
            return res.status(400).json({ error: 'Review photos must be valid URLs.' });
        }

        // Verificar se já avaliou este roteiro
        const existing = await prisma.review.findFirst({
            where: { travelerId, itineraryId },
        });
        if (existing) {
            return res.status(409).json({ error: 'You\'ve already reviewed this itinerary' });
        }

        // Buscar dados do traveler para denormalizar no review
        const traveler = await prisma.traveler.findUnique({ where: { id: travelerId } }).catch(() => null);
        const userName = traveler?.name ?? 'Traveler';
        const userInitial = userName.charAt(0).toUpperCase();

        // Apenas quem comprou o roteiro pode avaliá-lo. Conferimos via
        // ItinerarySale; sem registro de compra, recusamos a submissão.
        const purchase = await prisma.itinerarySale.findFirst({
            where: { travelerId, itineraryId, ...ACTIVE_SALE_WHERE },
            select: { id: true },
        });
        if (!purchase) {
            return res.status(403).json({ error: 'Only people who purchased this itinerary can review it.' });
        }

        // Criar bloqueio extra: o criador não avalia o próprio roteiro
        const itineraryRow = await prisma.itinerary.findUnique({
            where: { id: itineraryId },
            select: { id: true, title: true, creator: { select: { travelerId: true, traveler: { select: { email: true, name: true } } } } },
        });
        if (!itineraryRow) {
            return res.status(404).json({ error: 'Itinerary not found' });
        }
        if (itineraryRow?.creator?.travelerId === travelerId) {
            return res.status(403).json({ error: 'Creators can\'t review their own itineraries.' });
        }

        // Criar o review
        const review = await prisma.review.create({
            data: {
                travelerId,
                itineraryId,
                rating: numericRating,
                comment: typeof comment === 'string' ? comment.trim() : '',
                verified: true,
                language: 'en-US',
                userName,
                userInitial,
                userAvatar: traveler?.avatar ?? null,
                userLocation: null,
            },
        });

        // Criar as imagens da review (se houver)
        if (photoUrls.length > 0) {
            await prisma.reviewImage.createMany({
                data: photoUrls.map((url: string, order: number) => ({ reviewId: review.id, url, order })),
            });
        }

        await recalculateItineraryAndCreatorRating(itineraryId);

        // Só aqui (review nova). PUT /:id é edição e não avisa de novo.
        const creatorTraveler = itineraryRow.creator?.traveler;
        if (itineraryRow.creator?.travelerId && creatorTraveler) {
            prisma.notification.create({
                data: {
                    travelerId: itineraryRow.creator.travelerId,
                    type: 'SYSTEM',
                    title: 'New review received',
                    body: `Your itinerary ${itineraryRow.title} received a ${review.rating}/5 review.`,
                    data: { reviewId: review.id, itineraryId, source: 'itinerary_review' },
                },
            }).catch((error) => console.warn('Failed to create review notification:', error));
            void sendNewReviewEmail({
                to: creatorTraveler.email,
                name: creatorTraveler.name,
                itineraryTitle: itineraryRow.title,
                rating: review.rating,
                comment: review.comment,
            });
        }

        res.status(201).json({ review: { id: review.id, itineraryId, rating: review.rating, comment: review.comment, photos: photoUrls } });
    } catch (error: any) {
        // Dois envios ao mesmo tempo: o índice único do banco barra o segundo.
        if (error?.code === 'P2002') {
            return res.status(409).json({ error: 'You\'ve already reviewed this itinerary' });
        }
        console.error('Error creating review:', error);
        res.status(500).json({ error: 'Failed to submit review' });
    }
});

// POST /api/reviews/:id/response
// Resposta pública do criador dono do roteiro. Uma por avaliação.
// Grava primeiro; o e-mail ao viajante sai depois e só na criação (idempotente).
router.post('/:id/response', travelerAuthMiddleware, async (req: TravelerAuthRequest, res: Response) => {
    try {
        const reviewId = String(req.params.id);
        const travelerId = req.traveler!.travelerId;
        const parsed = reviewReplySchema.safeParse(req.body ?? {});
        if (!parsed.success) {
            return res.status(422).json({
                error: 'Validation failed',
                details: z.flattenError(parsed.error).fieldErrors,
            });
        }
        const text = parsed.data.text;

        const review = await prisma.review.findUnique({
            where: { id: reviewId },
            select: {
                id: true,
                hidden: true,
                travelerId: true,
                itineraryId: true,
                itinerary: {
                    select: {
                        id: true,
                        title: true,
                        creator: {
                            select: {
                                id: true,
                                travelerId: true,
                                traveler: { select: { name: true } },
                            },
                        },
                    },
                },
                traveler: { select: { email: true, name: true } },
                responses: { select: { id: true }, take: 1 },
            },
        });
        if (!review || review.hidden) return res.status(404).json({ error: 'Review not found' });
        if (!review.itineraryId || !review.itinerary?.creator) {
            return res.status(400).json({ error: 'This review doesn\'t belong to an itinerary.' });
        }
        if (review.itinerary.creator.travelerId !== travelerId) {
            return res.status(403).json({ error: 'Only the creator of this itinerary can reply.' });
        }
        if (review.responses.length > 0) {
            return res.status(409).json({ error: 'This review already has a reply.' });
        }

        let created;
        try {
            created = await prisma.reviewResponse.create({
                data: {
                    reviewId: review.id,
                    creatorId: review.itinerary.creator.id,
                    text,
                },
            });
        } catch (err: any) {
            if (err?.code === 'P2002') {
                return res.status(409).json({ error: 'This review already has a reply.' });
            }
            throw err;
        }

        prisma.notification.create({
            data: {
                travelerId: review.travelerId,
                type: 'SYSTEM',
                title: 'The creator replied to your review',
                body: `The creator of ${review.itinerary.title} replied to your review.`,
                data: { reviewId: review.id, itineraryId: review.itineraryId, source: 'review_response' },
            },
        }).catch((error) => console.warn('Failed to create review-response notification:', error));

        if (review.traveler?.email) {
            void sendReviewResponseEmail({
                to: review.traveler.email,
                name: review.traveler.name,
                itineraryId: review.itinerary.id,
                itineraryTitle: review.itinerary.title,
                creatorName: review.itinerary.creator.traveler?.name || 'The creator',
                responseText: text,
            });
        }

        res.status(201).json({
            response: {
                id: created.id,
                text: created.text,
                createdAt: created.createdAt.toISOString(),
            },
        });
    } catch (error) {
        console.error('Error replying to review:', error);
        res.status(500).json({ error: 'Failed to reply to review' });
    }
});

// POST /api/reviews/:id/report
// Denuncia uma avaliação (spam, ofensiva, falsa...). Uma denúncia por pessoa. A avaliação
// NÃO some sozinha: o admin é avisado por e-mail e decide no painel (Avaliações).
export const REVIEW_REPORT_REASONS = ['spam', 'offensive', 'fake', 'irrelevant', 'other'] as const;
router.post('/:id/report', travelerAuthMiddleware, async (req: TravelerAuthRequest, res: Response) => {
    try {
        const reviewId = String(req.params.id);
        const reporterId = req.traveler!.travelerId;
        const reason = String(req.body?.reason || '').trim().toLowerCase();
        const details = typeof req.body?.details === 'string' ? req.body.details.trim().slice(0, 1000) : null;
        if (!(REVIEW_REPORT_REASONS as readonly string[]).includes(reason)) {
            return res.status(400).json({ error: 'Choose a valid reason for the report.' });
        }

        const review = await prisma.review.findUnique({
            where: { id: reviewId },
            select: { id: true, travelerId: true, hidden: true, comment: true, rating: true, itinerary: { select: { id: true, title: true } } },
        });
        if (!review || review.hidden) return res.status(404).json({ error: 'Review not found' });
        if (review.travelerId === reporterId) {
            return res.status(400).json({ error: 'You can\'t report your own review.' });
        }

        try {
            await prisma.reviewReport.create({ data: { reviewId, reporterId, reason, details } });
        } catch (err: any) {
            if (err?.code === 'P2002') return res.status(409).json({ error: 'You\'ve already reported this review.' });
            throw err;
        }

        const totalReports = await prisma.reviewReport.count({ where: { reviewId } });
        void sendReviewReportedEmail({
            reviewId,
            itineraryTitle: review.itinerary?.title ?? '',
            rating: review.rating,
            comment: review.comment,
            reason,
            details,
            totalReports,
        });
        res.status(201).json({ reported: true });
    } catch (error) {
        console.error('Error reporting review:', error);
        res.status(500).json({ error: 'Failed to report review' });
    }
});

// PUT /api/reviews/:id
// Atualiza uma avaliação já feita pelo comprador.
router.put('/:id', optionalAuthMiddleware, async (req: AuthRequest, res: Response) => {
    try {
        const id = String(req.params.id);
        const { rating, comment, photos } = req.body;
        const travelerId = req.traveler?.travelerId;

        if (!travelerId) {
            return res.status(401).json({ error: 'Sign in to update a review' });
        }
        if (rating === undefined || rating === null) {
            return res.status(400).json({ error: 'rating is required' });
        }
        const numericRating = Number(rating);
        if (!Number.isFinite(numericRating) || numericRating < 1 || numericRating > 5) {
            return res.status(400).json({ error: 'rating must be between 1 and 5' });
        }
        const photoUrls = normalizePhotoUrls(photos);
        if (Array.isArray(photos) && photoUrls.length !== photos.length) {
            return res.status(400).json({ error: 'Review photos must be valid URLs.' });
        }

        const existing = await prisma.review.findUnique({
            where: { id },
            select: { id: true, travelerId: true, itineraryId: true },
        });
        if (!existing) {
            return res.status(404).json({ error: 'Review not found' });
        }
        if (existing.travelerId !== travelerId) {
            return res.status(403).json({ error: 'You can only edit your own reviews.' });
        }
        if (!existing.itineraryId) {
            return res.status(400).json({ error: 'This review doesn\'t belong to an itinerary.' });
        }

        const review = await prisma.$transaction(async (tx) => {
            await tx.reviewImage.deleteMany({ where: { reviewId: id } });
            const updated = await tx.review.update({
                where: { id },
                data: {
                    rating: numericRating,
                    comment: typeof comment === 'string' ? comment.trim() : '',
                },
            });

            if (photoUrls.length > 0) {
                await tx.reviewImage.createMany({
                    data: photoUrls.map((url: string, order: number) => ({ reviewId: id, url, order })),
                });
            }

            return updated;
        });

        await recalculateItineraryAndCreatorRating(existing.itineraryId);

        res.json({ review: { id: review.id, itineraryId: existing.itineraryId, rating: review.rating, comment: review.comment, photos: photoUrls } });
    } catch (error) {
        console.error('Error updating review:', error);
        res.status(500).json({ error: 'Failed to update review' });
    }
});

export default router;
