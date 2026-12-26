import { Response } from 'express';
import { Router } from '../lib/router';
import { ACTIVE_SALE_WHERE } from '../lib/money';
import { travelerAuthMiddleware, TravelerAuthRequest } from '../middleware/traveler-auth';
import prisma from '../lib/prisma';
import { BASE_CURRENCY } from '@vamo/shared/itinerary';

const router = Router();

// Snapshots congelados antes da migração de uploads para o Supabase Storage
// (2026-06-11) guardam URLs mortas de disco local (localhost:<porta>). Ver
// explicação completa em itineraries.ts (isDeadLocalUploadUrl).
const DEAD_LOCAL_UPLOAD_URL = /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?\/uploads\//i;
function isLiveImage(url: unknown): url is string {
    return typeof url === 'string' && url.length > 0 && !DEAD_LOCAL_UPLOAD_URL.test(url);
}

// GET /api/my-trips - Get current traveler's trips (requires auth)
router.get('/', travelerAuthMiddleware, async (req: TravelerAuthRequest, res: Response) => {
    try {
        const travelerId = req.traveler!.travelerId;
        const itinerarySales = await prisma.itinerarySale.findMany({
            where: { travelerId, ...ACTIVE_SALE_WHERE },
            select: {
                id: true,
                price: true,
                paidAmountCents: true,
                paidCurrency: true,
                createdAt: true,
                purchaseData: true,
                itinerary: {
                    include: {
                        creator: { include: { traveler: { select: { name: true, avatar: true } } } },
                        images: { orderBy: { order: 'asc' }, take: 1, select: { url: true } },
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
        });

        const seenItineraryIds = new Set<string>();
        const purchasedItineraries = itinerarySales.filter((s: any) => {
            const snapshot = s.purchaseData?.routeSnapshot;
            const itineraryId = snapshot?.id || s.itinerary?.id;
            if (!itineraryId || seenItineraryIds.has(itineraryId)) return false;
            seenItineraryIds.add(itineraryId);
            return true;
        }).map((s: any) => {
            const snapshot = s.purchaseData?.routeSnapshot;
            const images = Array.isArray(snapshot?.images) ? snapshot.images : [];
            const highlightPhotos = Array.isArray(snapshot?.highlightPhotos) ? snapshot.highlightPhotos : [];
            // Ignora URLs mortas do snapshot (pré-migração Supabase) e cai
            // para a capa AO VIVO do roteiro — mesmo princípio já aplicado à
            // identidade do criador abaixo.
            const image = images.find(isLiveImage)
                || highlightPhotos.find(isLiveImage)
                || s.itinerary?.images?.[0]?.url
                || '';
            return {
                id: snapshot?.id || s.itinerary.id,
                purchaseId: s.id,
                title: snapshot?.title || s.itinerary.title,
                destination: snapshot?.destination || s.itinerary.destination,
                country: snapshot?.country || s.itinerary.country,
                image,
                purchaseDate: s.createdAt.toISOString().split('T')[0],
                // Identidade do criador = SEMPRE a atual (perfil ao vivo), não o
                // snapshot congelado na compra. Assim a foto/nome atualizados do
                // criador aparecem em "Meus Roteiros". O snapshot preserva o
                // CONTEÚDO do roteiro, não a identidade visual da pessoa.
                creatorName: s.itinerary.creator.traveler.name || snapshot?.creator?.name || 'VAMO Creator',
                creatorAvatar: s.itinerary.creator.traveler.avatar || '',
                price: s.paidAmountCents != null ? s.paidAmountCents / 100 : s.price,
                currency: String(s.paidCurrency || (s.purchaseData as any)?.payment?.currency || snapshot?.currency || s.itinerary.currency || BASE_CURRENCY).toUpperCase(),
                duration: snapshot?.duration || s.itinerary.duration,
            };
        });

        res.json({ purchasedItineraries });
    } catch (error) {
        console.error('Error fetching my trips:', error);
        res.status(500).json({ error: 'Failed to fetch purchased itineraries' });
    }
});

export default router;
