import React, { useState, useEffect, useCallback, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useShareItinerary } from '../../../src/hooks/useShareItinerary';
import { getItineraryById, getCurrencyRates } from '../../../src/services/api';
import { resolveCreatorId, buildCreatorProfileHref } from '../../../src/utils/creatorProfile';
import { analytics } from '../../../src/services/analytics';
import { VERIFICATION_CONFIGS, VerificationLevel } from '../../../src/types/creator';
import PremiumReviewsSection from '../../../src/components/reviews/PremiumReviewsSection';
import { haptics } from '../../../src/services/haptics';
import { getReceivedModules, getCategoryChips } from '../../../src/utils/itineraryCardBadges';
import {
    getExperienceStyle,
    getWhyBuyBullets,
    getIdealForBullets,
    getUnlockPreviewCards,
    getBeforeBuyItems,
} from '../../../src/utils/itinerarySales';
import { CreatorAvatar } from '../../../src/components/common/CreatorAvatar';
import { useMediaLightbox } from '../../../src/components/common/MediaLightbox';
import { getAllMedia, getCoverImages } from '../../../src/utils/itineraryMedia';
import FAQSection from '../../../src/components/FAQSection';
import { PurchaseSuccessModal } from '../../../src/components/modals/PurchaseSuccessModal';
import { useFavorites } from '../../../src/hooks/useFavorites';
import { useCart } from '../../../src/hooks/useCart';
import { evaluateItineraryAvailability } from '../../../src/utils/availability';
import { notify } from '../../../src/utils/notify';
import { useAuth } from '../../../src/contexts/AuthContext';
import { useSearchContext } from '../../../src/contexts/SearchContext';
import { InteractiveExperienceSection } from '../../../src/components/itinerary/InteractiveExperienceSection';
import { PurchaseBenefits } from '../../../src/components/itinerary/PurchaseBenefitsCard';
import { TravelCostSummarySection } from '../../../src/components/itinerary/TravelCostSummarySection';
import { features } from '../../../src/config/features';
import { formatMoney, getRouteRatingDisplay, getPrimaryBudgetStyle, getCostReferences } from '@vamo/shared/itinerary';
import BudgetStyleGuideSheet from '../../../src/components/common/BudgetStyleGuideSheet';
import {
    Actions, Blank, Box, Btn, C, Eyebrow, Fold, Gallery, H3, Head, LinkRow, Loading, P, Page, Perk, Small, Split, T, useV6,
} from '../../../src/components/v6';

export default function ItineraryDetailScreen() {
    const { stacked } = useV6();
    const lightbox = useMediaLightbox();
    const { id, showSuccess } = useLocalSearchParams<{ id: string; showSuccess?: string }>();
    const itineraryId = Array.isArray(id) ? id[0] : id;
    const router = useRouter();
    const [itinerary, setItinerary] = useState<any>(null);
    const [budgetHelpOpen, setBudgetHelpOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [showSuccessModal, setShowSuccessModal] = useState(showSuccess === 'true');
    const [currencyRates, setCurrencyRates] = useState<Record<string, number>>({});
    const [peopleCount, setPeopleCount] = useState<number>(1);
    const [cartToast, setCartToast] = useState(false);
    /** Evita repetir o warn de "roteiro sem creatorId" a cada render. */
    const missingCreatorIdWarned = useRef(false);

    // Compartilhamento: hook é chamado SEMPRE no topo (regra dos hooks); os
    // params dependem de `itinerary` que pode estar nulo no primeiro render,
    // por isso usamos optional chaining + fallback. O CTA só renderiza
    // depois que `itinerary` carrega — não há risco de chamar shareItinerary
    // com dados vazios.
    const { share: shareItinerary, isSharing } = useShareItinerary({
        itineraryId: itineraryId || '',
        title: itinerary?.title || '',
        destination: itinerary?.destination ?? null,
        country: itinerary?.country ?? null,
        allowShare: itinerary?.allowShare !== false,
        isShareable: String(itinerary?.status || '').toUpperCase() === 'ACTIVE',
        surface: 'detail',
        actorRole: 'traveler',
    });
    const { isFavorite, toggleFavorite } = useFavorites();
    const { isInCart, addToCart, isOwned } = useCart();
    const { accessToken } = useAuth();
    const { recordSearchIntent } = useSearchContext();

    const loadItinerary = useCallback(async () => {
        if (!itineraryId) {
            setItinerary(null);
            setLoadError('Invalid itinerary.');
            setIsLoading(false);
            return;
        }

        setIsLoading(true);
        setLoadError(null);
        try {
            const data = await getItineraryById(itineraryId);
            if (!data) {
                setItinerary(null);
                setLoadError('Itinerary not found or unavailable.');
                return;
            }
            setItinerary(data);
        } catch (error) {
            console.error('Error loading itinerary:', error);
            setItinerary(null);
            setLoadError('We couldn\'t load this itinerary right now.');
        } finally {
            setIsLoading(false);
        }
    }, [itineraryId]);

    useEffect(() => {
        loadItinerary();
        getCurrencyRates().then(setCurrencyRates).catch(console.error);
    }, [loadItinerary]);

    // Registra a visualização para alimentar "Continue sua busca" na Home.
    useEffect(() => {
        if (!itinerary?.id) return;
        recordSearchIntent({
            lastViewedIds: [String(itinerary.id)],
            lastCountry: itinerary.country,
            lastCity: itinerary.destination,
            lastCategories: Array.isArray(itinerary.categories) ? itinerary.categories : undefined,
        });
    }, [itinerary?.id, recordSearchIntent]);

    if (isLoading) {
        return <Page fallback="/itineraries"><Loading label="Loading itinerary..." /></Page>;
    }

    if (!itinerary) {
        return (
            <Page fallback="/itineraries">
                <Blank
                    icon="Compass"
                    title={loadError || 'Itinerary unavailable'}
                    text="It may have been removed, paused or not yet approved for the storefront."
                    action="Try again"
                    onPress={loadItinerary}
                />
                <LinkRow title="Explore all trips" onPress={() => router.replace('/itineraries')} />
            </Page>
        );
    }

    const price = Number(itinerary.price) || 0;
    const duration = Number(itinerary.duration) || 0;
    const rating = Number(itinerary.rating) || 0;
    const reviewCount = Number(itinerary.reviewCount) || 0;
    const creator = itinerary.creator || {};
    // Rota do perfil PÚBLICO do criador deste roteiro. `null` quando o payload
    // veio sem id — o bloco continua renderizando, só não navega.
    const creatorId = resolveCreatorId(itinerary);
    const creatorProfileHref = buildCreatorProfileHref(creatorId, {
        from: `/itinerary/${itineraryId}`,
    });
    const creatorName = creator.name || 'VAMO Creator';
    const creatorRating = Number(creator.rating) || 0;
    // `creatorSales` agora representa as VENDAS REAIS DESTE ROTEIRO
    // (top-level `itinerary.salesCount` = ItinerarySale.count no backend).
    // Mantém fallback ao `creator.salesCount` (acumulado do criador) pra
    // back-compat com rotas legadas que ainda não foram atualizadas.
    const creatorSales = Number(itinerary.salesCount ?? creator.salesCount) || 0;
    const creatorReputation =
        VERIFICATION_CONFIGS[(creator.verificationLevel || 'basic') as VerificationLevel]
        ?? VERIFICATION_CONFIGS.basic;
    const reviews = Array.isArray(itinerary.reviews) ? itinerary.reviews : [];
    const averageReviewRating = reviews.length > 0
        ? Number((reviews.reduce((sum: number, review: any) => sum + (Number(review.rating) || 0), 0) / reviews.length).toFixed(1))
        : rating;
    const reviewPhotos = reviews.flatMap((review: any) => Array.isArray(review.photos) ? review.photos : []);

    // Payload sem id de criador é anomalia de dados, não estado esperado:
    // avisa uma vez em dev e segue com o bloco inerte (sem rota inválida).
    if (__DEV__ && !creatorProfileHref && !missingCreatorIdWarned.current) {
        missingCreatorIdWarned.current = true;
        console.warn(
            `[itinerary/${itineraryId}] roteiro sem id de criador no payload — bloco do criador renderizado sem link.`,
        );
    }

    /** Analytics do acesso ao perfil público a partir dos detalhes do roteiro. */
    const handleOpenCreatorProfile = () => {
        haptics.light();
        if (creatorId) {
            analytics.creatorProfileOpened(creatorId, {
                itineraryId,
                source: 'itinerary_details',
            });
        }
        if (creatorProfileHref) router.push(creatorProfileHref as any);
    };

    const handleGoToMyTrips = () => {
        setShowSuccessModal(false);
        router.push('/(tabs)/my-trips' as any);
    };
    const handleViewPurchasedItinerary = () => {
        setShowSuccessModal(false);
        router.replace(`/purchased-itinerary/${itineraryId}` as any);
    };
    /** Gate central de compra/carrinho: itinerário precisa estar comprável E
     *  o usuário não pode já ser dono. Quando bloqueia, devolve o motivo e
     *  uma intenção sugerida pra UX (login, ir pra meus roteiros, etc.). */
    const purchaseGate = (): { ok: true } | { ok: false; reason: string; intent?: 'view-purchased' } => {
        if (isOwned(itineraryId)) {
            return { ok: false, reason: 'You\'ve already purchased this itinerary.', intent: 'view-purchased' };
        }
        const avail = evaluateItineraryAvailability(itinerary);
        if (!avail.ok) return { ok: false, reason: avail.reason };
        return { ok: true };
    };

    const handleBuyNow = () => {
        // Login gate: usuário deslogado não pode comprar. Redireciona para
        // login com `next` apontando de volta pra esta tela de detalhe.
        if (!accessToken) {
            router.push({ pathname: '/login' as any, params: { next: `/itinerary/${itineraryId}` } });
            return;
        }
        // Disponibilidade + ownership: já-dono vai pra Meus Roteiros, paused/archived
        // mostra motivo. Mesmas regras que a tela do carrinho aplica.
        const gate = purchaseGate();
        if (!gate.ok) {
            if (gate.intent === 'view-purchased') {
                router.replace(`/purchased-itinerary/${itineraryId}` as any);
                return;
            }
            notify({ title: 'Couldn\'t complete the purchase', message: gate.reason, variant: 'warning' });
            return;
        }
        router.push({
            pathname: `/checkout/itinerary-contact` as any,
            params: {
                itineraryId,
                price: price.toString(),
            },
        });
    };

    const handleToggleFavorite = async () => {
        haptics.light();
        await toggleFavorite(itineraryId);
    };

    const handleAddToCart = async () => {
        haptics.medium();
        if (isInCart(itineraryId)) {
            router.push('/(tabs)/cart' as any);
            return;
        }
        const gate = purchaseGate();
        if (!gate.ok) {
            if (gate.intent === 'view-purchased') {
                router.replace(`/purchased-itinerary/${itineraryId}` as any);
                return;
            }
            notify({ title: 'Can\'t be added to the cart', message: gate.reason, variant: 'warning' });
            return;
        }
        await addToCart(itineraryId);
        setCartToast(true);
        setTimeout(() => setCartToast(false), 2500);
    };


    const owned = isOwned(itineraryId);
    const inCart = isInCart(itineraryId);
    const saved = isFavorite(itineraryId);
    const days = `${duration} ${duration === 1 ? 'day' : 'days'}`;
    const place = itinerary.destination || itinerary.title;
    const extraPlaces = getExtraPlaces(itinerary);
    const ratingInfo = getRouteRatingDisplay({ averageRating: averageReviewRating ?? rating, reviewCount });
    const ratingLabel = ratingInfo.type === 'rating' ? `★ ${ratingInfo.label} (${ratingInfo.reviewCount})` : ratingInfo.label;
    const [lead, ...moreAbout] = String(itinerary.description || '').split(/\n\s*\n+/).filter(Boolean);
    const expStyle = getExperienceStyle(itinerary);
    const categoryChips = getCategoryChips(itinerary);
    const idealFor = getIdealForBullets(itinerary);
    const whyBuy = getWhyBuyBullets(itinerary);
    const receivedModules = getReceivedModules(itinerary);
    const unlockCards = getUnlockPreviewCards(itinerary);

    // Destaques primeiro; a galeria completa (fotos e vídeos) abre no visualizador.
    const media = getAllMedia(itinerary);
    const covers = getCoverImages(itinerary);
    const photos = covers.length >= 3 ? covers : Array.from(new Set([...covers, ...media.filter((m) => m.type === 'image').map((m) => m.url)]));
    const openMedia = (url?: string) => lightbox.open(media, Math.max(0, media.findIndex((m) => m.url === url)), itinerary.title);

    const costForm = {
        accommodations: itinerary.accommodations,
        attractions: itinerary.attractions,
        transports: itinerary.transports,
        restaurants: itinerary.restaurants,
        extraSpendingItems: itinerary.extraSpendingItems,
        flightCost: itinerary.flightInfo?.cost,
        flightSpending: itinerary.flightInfo?.spending,
    };
    const hasCostData = getCostReferences(costForm as any).length > 0;

    // ── Apresentação: o que é a viagem e quem escreveu ──
    const introduction = (
        <>
            <Head title={place} eyebrow={[itinerary.country, days].filter(Boolean).join(' · ')} />
            <T style={styles.title}>{itinerary.title}</T>
            {extraPlaces.length > 0 && <Small>Also visits {extraPlaces.join(' · ')}</Small>}
            <Small>
                {[ratingLabel, features.interactivePurchasedRouteEnabled && 'Interactive itinerary'].filter(Boolean).join(' · ')}
            </Small>
            {!!lead && <P>{lead}</P>}
            {moreAbout.length > 0 && <Fold title="More about this trip">{moreAbout.join('\n\n')}</Fold>}

            <LinkRow
                title={creatorName}
                sub={[
                    'Itinerary creator',
                    creatorRating > 0 && `★ ${creatorRating.toFixed(1)}`,
                    creatorSales > 0 && `${creatorSales.toLocaleString('en-US')} ${creatorSales === 1 ? 'sale' : 'sales'}`,
                ].filter(Boolean).join(' · ')}
                leading={<CreatorAvatar creator={creator} name={creatorName} size={56} style={styles.creatorPhoto} />}
                onPress={creatorProfileHref ? handleOpenCreatorProfile : undefined}
                accessibilityLabel={`View ${creatorName}'s profile`}
            />
            <Small style={{ marginTop: 12 }}>
                {creatorReputation.label}: {creatorName} has {creatorReputation.description.toLowerCase()}.
            </Small>

            {itinerary.highlights?.length > 0 && (
                <>
                    <H3>Highlights</H3>
                    {itinerary.highlights.map((highlight: string, index: number) => <Perk key={index}>{highlight}</Perk>)}
                </>
            )}

            {media.length > 3 && (
                <Actions>
                    <Btn soft icon="Camera" label={`See all ${media.length} photos and videos`} onPress={() => openMedia(media[0].url)} />
                </Actions>
            )}

            {(!!expStyle || categoryChips.length > 0) && (
                <>
                    <H3>Experience summary</H3>
                    {!!expStyle && (
                        <LinkRow
                            title={`Style: ${expStyle.label}`}
                            sub={expStyle.blurb}
                            onPress={() => setBudgetHelpOpen(true)}
                            accessibilityLabel="Understand the style"
                        />
                    )}
                    {categoryChips.length > 0 && (
                        <View style={styles.chips}>
                            {categoryChips.map((chip) => <T key={chip.key} style={styles.chip}>{chip.label}</T>)}
                        </View>
                    )}
                </>
            )}

            {idealFor.length > 0 && (
                <Fold open title="Who this itinerary is for">
                    <T style={styles.foldIntro}>This itinerary is ideal if you're looking for:</T>
                    {idealFor.map((text) => <Perk key={text}>{text}</Perk>)}
                </Fold>
            )}
            {whyBuy.length > 0 && (
                <Fold open title="Why buy this itinerary?">
                    {whyBuy.map((text) => <Perk key={text}>{text}</Perk>)}
                </Fold>
            )}
        </>
    );

    // ── .panel de compra: à direita no computador, depois da apresentação no celular ──
    const purchase = (
        <Box>
            <Eyebrow>Digital itinerary</Eyebrow>
            {owned ? <H3 first>In your library</H3> : <H3 first>{formatMoney(price, itinerary.currency)}</H3>}
            <P>Complete itinerary. Instant access after purchase. Travel bookings are separate.</P>
            {owned ? (
                <Actions>
                    <Btn label="Open itinerary" onPress={handleViewPurchasedItinerary} />
                    <Btn soft icon="Heart" label={saved ? 'Saved' : 'Save'} onPress={handleToggleFavorite} />
                </Actions>
            ) : (
                <Actions>
                    <Btn label="Buy now" onPress={handleBuyNow} />
                    <Btn label={inCart ? 'View cart' : 'Add to cart'} onPress={handleAddToCart} />
                    <Btn soft icon="Heart" label={saved ? 'Saved' : 'Save'} onPress={handleToggleFavorite} />
                </Actions>
            )}
            {cartToast && <T style={{ color: C.green, marginBottom: 8 }}>Added to cart!</T>}
            <Perk>Verified creator</Perk>
            <Perk>Instant access</Perk>
            {hasCostData && <Perk>Costs provided</Perk>}
            <LinkRow
                title="How verification works"
                onPress={() => router.push('/verification-explained')}
                last={itinerary.allowShare === false}
            />
            {itinerary.allowShare !== false && (
                <LinkRow last title={isSharing ? 'Sharing...' : 'Share this itinerary'} onPress={() => { haptics.light(); shareItinerary(); }} />
            )}
        </Box>
    );

    // ── Detalhes da compra, custos, avaliações e perguntas ──
    const details = (
        <>
            {receivedModules.length > 0 && (
                <>
                    <H3>What you'll get</H3>
                    <T style={styles.foldIntro}>When you buy this itinerary, you'll get access to:</T>
                    {receivedModules.map((item) => (
                        <Fold key={item.key} open title={item.title}>{item.description}</Fold>
                    ))}
                </>
            )}
            <PurchaseBenefits />

            {unlockCards.length > 0 && (
                <>
                    <H3>Preview of what you'll unlock</H3>
                    <T style={styles.foldIntro}>Full content unlocked in My Itineraries after purchase.</T>
                    {unlockCards.map((card) => <LinkRow key={card.key} title={card.title} sub={card.subtitle} right={<Small>After purchase</Small>} />)}
                </>
            )}

            {features.interactivePurchasedRouteEnabled && <InteractiveExperienceSection />}

            <TravelCostSummarySection
                form={costForm as any}
                activeModules={itinerary.activeModules}
                currencyRates={currencyRates}
                peopleCount={peopleCount}
                onPeopleCountChange={setPeopleCount}
            />

            {reviews.length > 0 && (
                <PremiumReviewsSection
                    reviews={reviews}
                    averageRating={averageReviewRating}
                    totalReviews={reviews.length}
                    communityPhotos={reviewPhotos}
                    topRatedSummary="Reviews from travelers who purchased this itinerary"
                />
            )}

            <Fold title="How you'll receive it">
                <Perk>Buy the itinerary: secure payment and instant access after confirmation.</Perk>
                <Perk>Open it in the app: your itinerary appears in My Itineraries instantly.</Perk>
                <Perk>Save as PDF: after purchase, export the itinerary as a PDF to use outside VAMO.</Perk>
                <Perk>
                    {itinerary.lifetimeAccess
                        ? 'Lifetime access: open the itinerary whenever you want, as many times as you need.'
                        : 'Content saved to your account: open the itinerary in the app any time you\'re signed in.'}
                </Perk>
            </Fold>
            <Fold open title="Before you buy">
                {getBeforeBuyItems(itinerary).map((item) => <Perk key={item.text}>{item.text}</Perk>)}
                <Small>
                    Amounts are references provided by the creator and can vary by date, season, exchange rate, availability and spending style.
                </Small>
            </Fold>

            <FAQSection itineraryId={itineraryId} creatorName={creatorName} creatorId={creator?.id} />
        </>
    );

    return (
        <Page
            fallback="/itineraries"
            overlay={(
                <>
                    {lightbox.element}
                    <PurchaseSuccessModal
                        visible={showSuccessModal}
                        onClose={() => setShowSuccessModal(false)}
                        onGoToMyTrips={handleGoToMyTrips}
                        onViewItinerary={handleViewPurchasedItinerary}
                        itineraryTitle={itinerary.title}
                    />
                    {/* Critérios da VAMO para o estilo de orçamento */}
                    <BudgetStyleGuideSheet
                        visible={budgetHelpOpen}
                        onClose={() => setBudgetHelpOpen(false)}
                        highlightKey={getPrimaryBudgetStyle(itinerary?.travelStyles)}
                    />
                </>
            )}
        >
            <Gallery photos={photos} onOpen={(index) => openMedia(photos[index])} />
            {stacked
                ? <>{introduction}<View style={{ marginTop: 24 }}>{purchase}</View>{details}</>
                : <Split left={<>{introduction}{details}</>} right={purchase} />}
        </Page>
    );
}

/** Outros lugares do roteiro, no formato novo (locations) ou no antigo (extraCountries/extraCities). */
function getExtraPlaces(itinerary: any): string[] {
    const label = (country?: string, cities?: string) => (country && cities ? `${country} (${cities})` : country || cities || '');
    const places = Array.isArray(itinerary.locations) && itinerary.locations.length > 0
        ? itinerary.locations.map((loc: { country: string; cities: string[] }) => label(loc.country, (loc.cities || []).filter(Boolean).join(', ')))
        : Array.from(
            { length: Math.max((itinerary.extraCountries || []).length, (itinerary.extraCities || []).length) },
            (_, i) => label(itinerary.extraCountries?.[i], itinerary.extraCities?.[i]),
        );
    return places.filter(Boolean);
}

const styles = StyleSheet.create({
    title: { fontSize: 18, lineHeight: 26, marginTop: -10, marginBottom: 6 },
    creatorPhoto: { borderRadius: 9, width: 68, height: 62 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 16 },
    chip: { backgroundColor: C.soft, borderRadius: 32, paddingVertical: 7, paddingHorizontal: 13, fontSize: 13, overflow: 'hidden' },
    foldIntro: { color: C.body, marginBottom: 6 },
});
