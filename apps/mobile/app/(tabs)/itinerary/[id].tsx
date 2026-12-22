import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    StatusBar,
    Platform,
    ActivityIndicator,
    useWindowDimensions,
} from 'react-native';
import { useShareItinerary } from '../../../src/hooks/useShareItinerary';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { safeBack } from '../../../src/utils/navigation';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../../src/theme/theme';
import { EditorialTopNav } from '../../../src/components/common/EditorialTopNav';
import { getItineraryById, getCurrencyRates } from '../../../src/services/api';
import { CreatorIdentityLink } from '../../../src/components/creator/CreatorIdentityLink';
import { resolveCreatorId, buildCreatorProfileHref } from '../../../src/utils/creatorProfile';
import { analytics } from '../../../src/services/analytics';
import { VERIFICATION_CONFIGS, VerificationLevel } from '../../../src/types/creator';
import CollapsibleSection from '../../../src/components/common/CollapsibleSection';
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
import { Icon } from '../../../src/components/common/Icons';
import { CoverCarousel } from '../../../src/components/common/CoverCarousel';
import MediaGallery from '../../../src/components/common/MediaGallery';
import { getCoverImages, getCoverFocalPoint } from '../../../src/utils/itineraryMedia';
import { LinearGradient } from 'expo-linear-gradient';
import FAQSection from '../../../src/components/FAQSection';
import { PurchaseSuccessModal } from '../../../src/components/modals/PurchaseSuccessModal';
import { useFavorites } from '../../../src/hooks/useFavorites';
import { useCart } from '../../../src/hooks/useCart';
import { evaluateItineraryAvailability } from '../../../src/utils/availability';
import { notify } from '../../../src/utils/notify';
import { useAuth } from '../../../src/contexts/AuthContext';
import { useSearchContext } from '../../../src/contexts/SearchContext';
import {
    InteractiveExperienceSection,
    InteractiveRouteBadge,
} from '../../../src/components/itinerary/InteractiveExperienceSection';
import { PurchaseBenefitsCard } from '../../../src/components/itinerary/PurchaseBenefitsCard';
import { TravelCostSummarySection } from '../../../src/components/itinerary/TravelCostSummarySection';
import { ExperienceSummaryCard } from '../../../src/components/itinerary/ExperienceSummaryCard';
import { TrustStrip, TrustSignal } from '../../../src/components/itinerary/TrustStrip';
import { features } from '../../../src/config/features';
import { formatMoney, getRouteRatingDisplay, getPrimaryBudgetStyle, getCostReferences, getCurrencySymbol } from '@vamo/shared/itinerary';
import BudgetStyleGuideSheet from '../../../src/components/common/BudgetStyleGuideSheet';

export default function ItineraryDetailScreen() {
    const { id, showSuccess } = useLocalSearchParams<{ id: string; showSuccess?: string }>();
    const itineraryId = Array.isArray(id) ? id[0] : id;
    const router = useRouter();
    const { width: viewport } = useWindowDimensions();
    const wide = viewport >= theme.layout.desktopBreakpoint;
    const heroWidth = wide ? Math.min(viewport - 48, theme.layout.maxDetailWidth) : viewport;
    const heroHeight = wide ? 480 : 400;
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

    const goBackOrExplore = () => {
        if (router.canGoBack()) {
            safeBack(router, '/(tabs)');
            return;
        }
        router.replace('/(tabs)/itineraries' as any);
    };

    if (isLoading) {
        return (
            <View style={styles.stateContainer}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
                <Text style={styles.stateTitle}>Loading itinerary...</Text>
                <Text style={styles.stateText}>We're fetching the details, photos and reviews for this digital itinerary.</Text>
            </View>
        );
    }

    if (!itinerary) {
        return (
            <View style={styles.stateContainer}>
                <Ionicons name="map-outline" size={42} color={theme.colors.text.tertiary} />
                <Text style={styles.stateTitle}>{loadError || 'Itinerary unavailable'}</Text>
                <Text style={styles.stateText}>
                    It may have been removed, paused or not yet approved for the storefront.
                </Text>
                <View style={styles.stateActions}>
                    <TouchableOpacity style={styles.stateSecondaryButton} onPress={goBackOrExplore}>
                        <Ionicons name="arrow-back" size={17} color={theme.colors.primary} />
                        <Text style={styles.stateSecondaryText}>Back</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.statePrimaryButton} onPress={loadItinerary}>
                        <Ionicons name="refresh" size={17} color="#fff" />
                        <Text style={styles.statePrimaryText}>Try again</Text>
                    </TouchableOpacity>
                </View>
            </View>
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
    const destinationLabel = [itinerary.destination, itinerary.country].filter(Boolean).join(', ') || 'VAMO Destination';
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


    return (
        <View style={styles.container}>
            <StatusBar barStyle="light-content" />
            <EditorialTopNav activeRoute="itineraries" variant="solid" />

            <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
                <View style={[styles.dossierFrame, wide && styles.dossierFrameWide]}>
                {/* Hero Image */}
                <View style={[styles.heroContainer, { height: heroHeight }, wide && styles.heroContainerWide]}>
                    <CoverCarousel
                        images={getCoverImages(itinerary)}
                        width={heroWidth}
                        height={heroHeight}
                        focalPoint={getCoverFocalPoint(itinerary)}
                        panEnabled={false}
                    />
                    {/* Editorial dark-lagoon vignette */}
                    <LinearGradient
                        colors={['rgba(9, 30, 36, 0.34)', 'transparent', 'rgba(9, 30, 36, 0.56)']}
                        locations={[0, 0.45, 1]}
                        style={StyleSheet.absoluteFillObject}
                        pointerEvents="none"
                    />

                    {/* Navigation Header with Blur */}
                    <BlurView intensity={70} tint="dark" style={styles.navBlur}>
                        <TouchableOpacity style={styles.backButton} onPress={() => safeBack(router, '/(tabs)')}>
                            <Ionicons name="arrow-back" size={22} color="#fff" />
                        </TouchableOpacity>
                        <View style={styles.navActions}>
                            <TouchableOpacity
                                style={styles.navIconButton}
                                onPress={handleToggleFavorite}
                            >
                                <Ionicons
                                    name={isFavorite(itineraryId) ? 'heart' : 'heart-outline'}
                                    size={21}
                                    color={isFavorite(itineraryId) ? '#E14D43' : '#fff'}
                                />
                            </TouchableOpacity>
                            {itinerary.allowShare !== false && (
                                <TouchableOpacity
                                    style={styles.navIconButton}
                                    onPress={() => { haptics.light(); shareItinerary(); }}
                                    disabled={isSharing}
                                    accessibilityLabel="Share itinerary"
                                >
                                    <Ionicons name="share-outline" size={21} color="#fff" />
                                </TouchableOpacity>
                            )}
                        </View>
                    </BlurView>
                </View>

                {/* Content Sheet */}
                <View style={[styles.contentSheet, wide && styles.contentSheetWide]}>
                    {/* Title & Location */}
                    <Text style={styles.title}>{itinerary.title}</Text>
                    <View style={[styles.locationRow, { flexWrap: 'wrap', gap: 10 }]}>
                        {(() => {
                            const parts: string[] = [];
                            // Main location
                            if (itinerary.country && itinerary.destination) parts.push(`${itinerary.country} (${itinerary.destination})`);
                            else if (itinerary.country) parts.push(itinerary.country);
                            else if (itinerary.destination) parts.push(itinerary.destination);
                            // Structured extra locations (new format)
                            if (itinerary.locations && Array.isArray(itinerary.locations) && itinerary.locations.length > 0) {
                                itinerary.locations.forEach((loc: { country: string; cities: string[] }) => {
                                    if (!loc.country && (!loc.cities || loc.cities.length === 0)) return;
                                    const citiesStr = (loc.cities || []).filter(Boolean).join(", ");
                                    if (loc.country && citiesStr) parts.push(`${loc.country} (${citiesStr})`);
                                    else if (loc.country) parts.push(loc.country);
                                    else if (citiesStr) parts.push(citiesStr);
                                });
                            } else {
                                // Legacy flat arrays fallback
                                const maxLen = Math.max((itinerary.extraCountries || []).length, (itinerary.extraCities || []).length);
                                for (let i = 0; i < maxLen; i++) {
                                    const c = (itinerary.extraCountries || [])[i];
                                    const d = (itinerary.extraCities || [])[i];
                                    if (c && d) parts.push(`${c} (${d})`);
                                    else if (c) parts.push(c);
                                    else if (d) parts.push(d);
                                }
                            }
                            return parts.map((part, index) => (
                                <View key={index} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                    <Ionicons name="location" size={16} color={theme.colors.primary} />
                                    <Text style={styles.location}>{part}</Text>
                                </View>
                            ));
                        })()}
                    </View>

                    {/* Stats Row */}
                    <View style={styles.statsCard}>
                        <View style={styles.statItem}>
                            {(() => {
                                const rd = getRouteRatingDisplay({
                                    averageRating: averageReviewRating ?? rating,
                                    reviewCount,
                                });
                                const muted = rd.type === 'new';
                                return (
                                    <>
                                        <Icon
                                            name="star"
                                            size={16}
                                            color={muted ? theme.colors.text.tertiary : '#F59E0B'}
                                            strokeWidth={2.5}
                                        />
                                        <Text style={styles.statText}>{rd.label}</Text>
                                        {rd.type === 'rating' && (
                                            <Text style={styles.statLabel}>({rd.reviewCount})</Text>
                                        )}
                                    </>
                                );
                            })()}
                        </View>
                        <View style={styles.statDivider} />
                        <View style={styles.statItem}>
                            <Icon name="calendar" size={16} color={theme.colors.primary} />
                            <Text style={styles.statText}>{duration} {duration === 1 ? 'day' : 'days'}</Text>
                        </View>
                    </View>

                    {/* Badge: roteiro interativo */}
                    {features.interactivePurchasedRouteEnabled && (
                        <View style={{ marginBottom: theme.spacing.md }}>
                            <InteractiveRouteBadge />
                        </View>
                    )}

                    {/* Sobre o Roteiro */}
                    <CollapsibleSection title="About this Itinerary" defaultExpanded>
                        <Text style={styles.description}>{itinerary.description}</Text>
                    </CollapsibleSection>

                    {/* Resumo da experiência — estilo + categorias, compacto */}
                    {(() => {
                        const expStyle = getExperienceStyle(itinerary);
                        const categoryChips = getCategoryChips(itinerary);
                        return (
                            <ExperienceSummaryCard
                                styleLabel={expStyle?.label}
                                styleBlurb={expStyle?.blurb}
                                categories={categoryChips}
                                onOpenStyleGuide={() => setBudgetHelpOpen(true)}
                            />
                        );
                    })()}

                    {/* Destaques */}
                    {itinerary.highlights && itinerary.highlights.length > 0 && (
                        <CollapsibleSection title="Trip highlights" defaultExpanded>
                            <View style={styles.highlightsContainer}>
                                {itinerary.highlights.map((highlight: any, index: number) => (
                                    <View key={index} style={styles.highlightRow}>
                                        <View style={styles.checkIcon}>
                                            <Ionicons name="checkmark" size={12} color="#fff" />
                                        </View>
                                        <Text style={styles.highlightText}>{highlight}</Text>
                                    </View>
                                ))}
                            </View>
                        </CollapsibleSection>
                    )}

                    {/* Fotos e Vídeos da Viagem (highlightPhotos + images + mediaUrls) */}
                    <MediaGallery itinerary={itinerary} />

                    {/* Para quem é este roteiro */}
                    {(() => {
                        const bullets = getIdealForBullets(itinerary);
                        if (bullets.length === 0) return null;
                        return (
                            <View style={styles.idealForCard}>
                                <View style={styles.idealForHeader}>
                                    <Ionicons name="people-circle-outline" size={20} color={theme.colors.primaryDark} />
                                    <Text style={styles.idealForTitle}>Who this itinerary is for</Text>
                                </View>
                                <Text style={styles.idealForIntro}>This itinerary is ideal if you're looking for:</Text>
                                <View style={styles.idealForList}>
                                    {bullets.map((b, i) => (
                                        <View key={i} style={styles.idealForItem}>
                                            <View style={styles.idealForBullet} />
                                            <Text style={styles.idealForText}>{b}</Text>
                                        </View>
                                    ))}
                                </View>
                            </View>
                        );
                    })()}

                    {/* Por que comprar este roteiro? */}
                    {(() => {
                        const bullets = getWhyBuyBullets(itinerary);
                        if (bullets.length === 0) return null;
                        return (
                            <View style={styles.whyBuyCard}>
                                <View style={styles.whyBuyHeader}>
                                    <Ionicons name="ribbon" size={18} color={theme.colors.primary} />
                                    <Text style={styles.whyBuyTitle}>Why buy this itinerary?</Text>
                                </View>
                                <View style={styles.whyBuyList}>
                                    {bullets.map((text, i) => (
                                        <View key={i} style={styles.whyBuyItem}>
                                            <View style={styles.whyBuyDot}>
                                                <Ionicons name="checkmark" size={11} color="#fff" />
                                            </View>
                                            <Text style={styles.whyBuyText}>{text}</Text>
                                        </View>
                                    ))}
                                </View>
                            </View>
                        );
                    })()}

                    {/* Creator Badge */}
                    <View style={styles.creatorRow}>
                        <CreatorIdentityLink
                            creator={creator}
                            name={creatorName}
                            rating={creatorRating}
                            salesCount={creatorSales}
                            href={creatorProfileHref}
                            onOpen={handleOpenCreatorProfile}
                        />

                        {/* Creator Verification Link — ação SEPARADA do perfil */}
                        <TouchableOpacity
                            style={styles.verificationLink}
                            onPress={() => router.push('/verification-explained' as any)}
                        >
                            <Ionicons name="shield-checkmark" size={16} color={theme.colors.verified} />
                            <Text style={styles.verificationLinkText}>How we verify creators</Text>
                            <Ionicons name="chevron-forward" size={16} color={theme.colors.text.tertiary} />
                        </TouchableOpacity>
                    </View>

                    {/* Price & CTA — editorial Deep Abyssal Lagoon purchase dossier */}
                    <LinearGradient
                        colors={theme.colors.gradients.institutional as unknown as [string, string]}
                        style={styles.priceSection}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                    >
                        <View style={styles.priceInfo}>
                            <Text style={styles.priceLabelText}>Complete itinerary</Text>
                            <View style={styles.priceRow}>
                                <Text style={styles.priceSymbolText}>{getCurrencySymbol(itinerary.currency)}</Text>
                                <Text style={styles.priceValueText}>
                                    {price.toFixed(2)}
                                </Text>
                            </View>
                            <View style={styles.priceMeta}>
                                <Ionicons name="flash" size={12} color={theme.colors.mint} />
                                <Text style={styles.priceMetaText}>Instant access after purchase</Text>
                            </View>
                        </View>

                        <View style={styles.purchaseActions}>
                            {/* Adicionar ao carrinho / No carrinho */}
                            <TouchableOpacity
                                style={[styles.cartCtaWide, isInCart(itineraryId) && styles.cartCtaWideActive]}
                                onPress={handleAddToCart}
                                activeOpacity={0.85}
                                accessibilityLabel={isInCart(itineraryId) ? 'In cart' : 'Add to cart'}
                            >
                                <Icon
                                    name={isInCart(itineraryId) ? 'verified' : 'shopping-cart'}
                                    size={18}
                                    color={isInCart(itineraryId) ? theme.colors.mint : '#FFFFFF'}
                                />
                                <Text style={[styles.cartCtaWideText, isInCart(itineraryId) && styles.cartCtaWideTextActive]}>
                                    {isInCart(itineraryId) ? 'In cart' : 'Add'}
                                </Text>
                            </TouchableOpacity>

                            {/* Comprar Agora — CTA primário */}
                            <TouchableOpacity
                                style={styles.buyButton}
                                onPress={handleBuyNow}
                                activeOpacity={0.85}
                            >
                                <Text style={styles.buyButtonText}>Buy now</Text>
                                <Icon name="chevron-right" size={16} color="#fff" strokeWidth={2.5} />
                            </TouchableOpacity>
                        </View>
                    </LinearGradient>

                    {/* Toast carrinho adicionado */}
                    {cartToast && (
                        <View style={styles.cartToast}>
                            <Ionicons name="cart-outline" size={16} color="#fff" />
                            <Text style={styles.cartToastText}>Added to cart!</Text>
                        </View>
                    )}

                    {/* O que você recebe — seção única (produto digital + entrega +
                        organização pós-compra), substitui os dois cards antigos que
                        repetiam a mesma mensagem. */}
                    <PurchaseBenefitsCard />

                    {/* O que você vai receber — apenas módulos ativos E preenchidos no roteiro real */}
                    {(() => {
                        const receivedModules = getReceivedModules(itinerary);
                        if (receivedModules.length === 0) return null;
                        return (
                            <CollapsibleSection title="What you'll get" defaultExpanded>
                                <Text style={styles.inclusionsIntro}>
                                    When you buy this itinerary, you'll get access to:
                                </Text>

                                <View style={styles.inclusionsList}>
                                    {receivedModules.map((item) => (
                                        <View key={item.key} style={styles.inclusionItem}>
                                            <View style={[styles.inclusionIcon, { backgroundColor: item.bgColor }]}>
                                                <Icon name={item.icon} size={24} color={item.iconColor} />
                                            </View>
                                            <View style={styles.inclusionContent}>
                                                <Text style={styles.inclusionTitle}>{item.title}</Text>
                                                <Text style={styles.inclusionDesc}>
                                                    {item.description}
                                                </Text>
                                            </View>
                                        </View>
                                    ))}
                                </View>
                            </CollapsibleSection>
                        );
                    })()}

                    {/* Prévia do que você vai desbloquear */}
                    {(() => {
                        const cards = getUnlockPreviewCards(itinerary);
                        if (cards.length === 0) return null;
                        return (
                            <View style={styles.unlockSection}>
                                <View style={styles.unlockHeader}>
                                    <Ionicons name="lock-closed" size={16} color={theme.colors.primary} />
                                    <Text style={styles.unlockTitle}>Preview of what you'll unlock</Text>
                                </View>
                                <Text style={styles.unlockSubtitle}>
                                    Full content unlocked in My Itineraries after purchase.
                                </Text>
                                <View style={styles.unlockGrid}>
                                    {cards.map((card) => (
                                        <View key={card.key} style={styles.unlockCard}>
                                            <View style={styles.unlockIconBox}>
                                                <Icon name={card.icon} size={18} color={theme.colors.primaryDark} />
                                            </View>
                                            <Text style={styles.unlockCardTitle} numberOfLines={2}>{card.title}</Text>
                                            <Text style={styles.unlockCardSub} numberOfLines={2}>{card.subtitle}</Text>
                                            <View style={styles.unlockLockRow}>
                                                <Ionicons name="lock-closed" size={11} color={theme.colors.text.tertiary} />
                                                <Text style={styles.unlockLockText}>After purchase</Text>
                                            </View>
                                        </View>
                                    ))}
                                </View>
                            </View>
                        );
                    })()}

                    {/* Depois da compra, este roteiro vira sua central de viagem */}
                    {features.interactivePurchasedRouteEnabled && <InteractiveExperienceSection />}

                    {/* Referência de custos da viagem — seção única (resumo geral +
                        categorias agregadas + simulador de grupo + aviso), substitui
                        as três áreas antigas que repetiam o mesmo assunto. */}
                    {(() => {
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
                        const trustItems: TrustSignal[] = [
                            { icon: 'shield-checkmark', label: 'Verified creator' },
                            { icon: 'flash', label: 'Instant access' },
                        ];
                        if (hasCostData) {
                            trustItems.push({ icon: 'wallet-outline', label: 'Costs provided' });
                        }
                        return (
                            <>
                                <TravelCostSummarySection
                                    form={costForm as any}
                                    activeModules={itinerary.activeModules}
                                    currencyRates={currencyRates}
                                    peopleCount={peopleCount}
                                    onPeopleCountChange={setPeopleCount}
                                />
                                <TrustStrip items={trustItems} />
                            </>
                        );
                    })()}

                    {/* Trust Info */}
                    <View style={styles.trustBox}>
                        <Ionicons name="shield-checkmark" size={24} color={theme.colors.verified} />
                        <View style={styles.trustContent}>
                            <Text style={styles.trustTitle}>{creatorReputation.label}</Text>
                            <Text style={styles.trustText}>
                                {creatorName} has {creatorReputation.description.toLowerCase()}
                                {creatorSales > 0 ? ` and ${creatorSales.toLocaleString('en-US')} itinerar${creatorSales === 1 ? 'y' : 'ies'} sold` : ''}.
                            </Text>
                        </View>
                    </View>

                    {/* Premium Reviews Section */}
                    {reviews.length > 0 && (
                        <View style={styles.reviewsSection}>
                            <PremiumReviewsSection
                                reviews={reviews}
                                averageRating={averageReviewRating}
                                totalReviews={reviews.length}
                                communityPhotos={reviewPhotos}
                                topRatedSummary="Reviews from travelers who purchased this itinerary"
                            />
                        </View>
                    )}

                    {/* Como você vai receber */}
                    <CollapsibleSection title="How you'll receive it">
                        <View style={styles.howReceiveContainer}>
                            <View style={styles.howReceiveStep}>
                                <View style={styles.howReceiveIconBox}>
                                    <Ionicons name="cart-outline" size={22} color={theme.colors.primary} />
                                </View>
                                <View style={styles.howReceiveContent}>
                                    <Text style={styles.howReceiveStepTitle}>1. Buy the itinerary</Text>
                                    <Text style={styles.howReceiveStepDesc}>Secure payment and instant access after confirmation</Text>
                                </View>
                            </View>
                            <View style={styles.howReceiveLine} />
                            <View style={styles.howReceiveStep}>
                                <View style={styles.howReceiveIconBox}>
                                    <Ionicons name="phone-portrait-outline" size={22} color={theme.colors.primary} />
                                </View>
                                <View style={styles.howReceiveContent}>
                                    <Text style={styles.howReceiveStepTitle}>2. Open it in the app</Text>
                                    <Text style={styles.howReceiveStepDesc}>Your itinerary appears in My Itineraries instantly</Text>
                                </View>
                            </View>
                            <View style={styles.howReceiveLine} />
                            <View style={styles.howReceiveStep}>
                                <View style={styles.howReceiveIconBox}>
                                    <Ionicons name="document-text-outline" size={22} color={theme.colors.primary} />
                                </View>
                                <View style={styles.howReceiveContent}>
                                    <Text style={styles.howReceiveStepTitle}>3. Save as PDF</Text>
                                    <Text style={styles.howReceiveStepDesc}>After purchase, export the itinerary as a PDF to use outside VAMO</Text>
                                </View>
                            </View>
                            <View style={styles.howReceiveLine} />
                            <View style={styles.howReceiveStep}>
                                <View style={styles.howReceiveIconBox}>
                                    <Ionicons name="infinite-outline" size={22} color={theme.colors.primary} />
                                </View>
                                <View style={styles.howReceiveContent}>
                                    <Text style={styles.howReceiveStepTitle}>
                                        {itinerary.lifetimeAccess ? '4. Lifetime access' : '4. Content saved to your account'}
                                    </Text>
                                    <Text style={styles.howReceiveStepDesc}>
                                        {itinerary.lifetimeAccess
                                            ? 'Open the itinerary whenever you want, as many times as you need'
                                            : 'Open the itinerary in the app any time you\'re signed in to your account'}
                                    </Text>
                                </View>
                            </View>
                        </View>
                    </CollapsibleSection>

                    {/* Antes de comprar, saiba */}
                    <View style={styles.beforeBuyBox}>
                        <View style={styles.beforeBuyHeader}>
                            <Ionicons name="information-circle-outline" size={18} color={theme.colors.text.primary} />
                            <Text style={styles.beforeBuyTitle}>Before you buy</Text>
                        </View>
                        <View style={styles.beforeBuyList}>
                            {getBeforeBuyItems(itinerary).map((item, i) => (
                                <View key={i} style={styles.beforeBuyItem}>
                                    <Icon name={item.icon} size={15} color={theme.colors.text.secondary} />
                                    <Text style={styles.beforeBuyItemText}>{item.text}</Text>
                                </View>
                            ))}
                        </View>
                        <Text style={styles.beforeBuyDisclaimer}>
                            Amounts are references provided by the creator and can vary by date, season, exchange rate, availability and spending style.
                        </Text>
                    </View>

                    {/* Perguntas Frequentes */}
                    <FAQSection
                        itineraryId={itineraryId}
                        creatorName={creatorName}
                        creatorId={creator?.id}
                    />

                    <View style={{ height: 100 }} />
                </View>
                </View>
            </ScrollView>

            {/* Purchase Success Modal */}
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
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: theme.colors.background,
    },
    scrollView: {
        flex: 1,
    },
    dossierFrame: {
        width: '100%',
    },
    dossierFrameWide: {
        maxWidth: theme.layout.maxDetailWidth,
        alignSelf: 'center',
        marginTop: 28,
        marginBottom: 48,
        borderRadius: 28,
        overflow: 'hidden',
        backgroundColor: theme.colors.background,
        borderWidth: 1,
        borderColor: theme.colors.border,
        ...theme.shadows.large,
    },
    heroContainer: {
        height: 400,
        position: 'relative',
    },
    heroContainerWide: {
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
        overflow: 'hidden',
    },
    heroImage: {
        width: '100%',
        height: '100%',
    },
    navBlur: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingTop: Platform.OS === 'ios' ? 50 : 18,
        paddingBottom: 12,
        paddingHorizontal: 18,
        overflow: 'hidden',
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.12)',
    },
    backButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(9, 30, 36, 0.45)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.22)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    navActions: {
        flexDirection: 'row',
        gap: 8,
    },
    navIconButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(9, 30, 36, 0.45)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.22)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    shareButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(9, 30, 36, 0.45)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    contentSheet: {
        backgroundColor: theme.colors.background,
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
        marginTop: -26,
        paddingTop: 28,
        paddingHorizontal: 20,
    },
    contentSheetWide: {
        paddingTop: 36,
        paddingHorizontal: 40,
    },
    creatorRow: {
        marginBottom: 22,
    },
    // Estilos do bloco do criador vivem em components/creator/CreatorIdentityLink.
    title: {
        fontFamily: theme.typography.fontFamily.display,
        fontSize: 32,
        color: theme.colors.secondary,
        marginBottom: 10,
        lineHeight: 38,
        letterSpacing: -0.5,
    },
    locationRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        marginBottom: 18,
    },
    location: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 15,
        color: theme.colors.text.secondary,
        fontWeight: '500',
    },
    statsCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: theme.colors.surface,
        borderRadius: 16,
        paddingVertical: 14,
        paddingHorizontal: 20,
        marginBottom: 20,
        gap: 0,
        borderWidth: 1,
        borderColor: theme.colors.border,
        ...theme.shadows.xs,
    },
    statDivider: {
        width: 1,
        height: 28,
        backgroundColor: theme.colors.border,
        marginHorizontal: 18,
    },
    statItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    statText: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 14,
        fontWeight: '700',
        color: theme.colors.text.primary,
    },
    statLabel: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 13,
        color: theme.colors.text.secondary,
    },
    priceSection: {
        flexDirection: 'column',
        backgroundColor: theme.colors.secondary,
        padding: 24,
        borderRadius: 22,
        marginBottom: 26,
        gap: 16,
        borderWidth: 1,
        borderColor: 'rgba(169, 240, 218, 0.2)',
        ...theme.shadows.large,
    },
    priceInfo: {
        gap: 4,
    },
    priceLabelText: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 11,
        fontWeight: '700',
        color: theme.colors.mint,
        textTransform: 'uppercase',
        letterSpacing: 1.4,
    },
    priceRow: {
        flexDirection: 'row',
        alignItems: 'baseline',
        gap: 5,
        marginTop: 4,
    },
    priceSymbolText: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 18,
        fontWeight: '600',
        color: theme.colors.mint,
    },
    priceValueText: {
        fontFamily: theme.typography.fontFamily.display,
        fontSize: 40,
        color: '#FFFFFF',
        letterSpacing: -0.8,
    },
    priceMeta: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        marginTop: 6,
    },
    priceMetaText: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 12,
        color: 'rgba(251, 249, 244, 0.72)',
    },
    purchaseActions: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 4,
    },
    cartCtaWide: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingHorizontal: 18,
        paddingVertical: 14,
        borderRadius: 999,
        borderWidth: 1.5,
        borderColor: 'rgba(251, 249, 244, 0.28)',
        backgroundColor: 'rgba(251, 249, 244, 0.08)',
        minHeight: 50,
        minWidth: 130,
    },
    cartCtaWideActive: {
        borderColor: theme.colors.mint,
        backgroundColor: 'rgba(169, 240, 218, 0.16)',
    },
    cartCtaWideText: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 13.5,
        fontWeight: '700',
        color: '#FFFFFF',
    },
    cartCtaWideTextActive: {
        color: theme.colors.mint,
    },
    buyButton: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        backgroundColor: theme.colors.primary,
        paddingHorizontal: 20,
        paddingVertical: 14,
        borderRadius: 999,
        minHeight: 50,
        ...theme.shadows.button,
    },
    buyButtonText: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 15,
        fontWeight: '700',
        color: '#FFFFFF',
        letterSpacing: 0.1,
    },
    cartToast: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: theme.colors.secondary,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 20,
        marginBottom: 12,
        alignSelf: 'center',
    },
    cartToastText: {
        fontSize: 13,
        fontWeight: '600',
        color: '#fff',
    },
    description: {
        fontSize: 15,
        color: theme.colors.text.primary,
        lineHeight: 22,
    },
    inclusionsIntro: {
        fontSize: 14,
        color: theme.colors.text.secondary,
        lineHeight: 20,
        marginBottom: 20,
    },
    inclusionsList: {
        gap: 16,
    },
    inclusionItem: {
        flexDirection: 'row',
        gap: 12,
    },
    inclusionIcon: {
        width: 48,
        height: 48,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    inclusionContent: {
        flex: 1,
    },
    inclusionTitle: {
        fontSize: 15,
        fontWeight: '600',
        color: theme.colors.text.primary,
        marginBottom: 4,
    },
    inclusionDesc: {
        fontSize: 13,
        color: theme.colors.text.secondary,
        lineHeight: 18,
    },

    // Spending Estimate Styles
    spendingTotalCard: {
        borderRadius: 16,
        padding: 20,
        marginBottom: 16,
    },
    spendingTotalLabel: {
        fontSize: 12,
        color: 'rgba(255,255,255,0.65)',
        fontWeight: '500',
        marginBottom: 6,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    spendingTotalRange: {
        fontSize: 26,
        fontWeight: '800',
        color: '#FFFFFF',
        letterSpacing: -0.5,
    },
    flightDepartureRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        marginTop: 8,
    },
    flightDepartureText: {
        fontSize: 12,
        color: 'rgba(255,255,255,0.75)',
        fontWeight: '500',
    },
    spendingTotalNote: {
        fontSize: 11,
        color: 'rgba(255,255,255,0.4)',
        marginTop: 10,
        fontStyle: 'italic',
    },
    // Highlights Styles
    highlightsContainer: {
        gap: 12,
        paddingVertical: 8,
    },
    highlightRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    checkIcon: {
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: theme.colors.success,
        alignItems: 'center',
        justifyContent: 'center',
    },
    highlightText: {
        fontSize: 15,
        color: theme.colors.text.primary,
        flex: 1,
    },

    reviewsSection: {
        marginTop: 24,
    },
    verificationLink: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingVertical: 12,
        paddingHorizontal: 4,
        marginTop: 12,
    },
    verificationLinkText: {
        flex: 1,
        fontSize: 13,
        color: theme.colors.verified,
        fontWeight: '500',
    },
    trustBox: {
        flexDirection: 'row',
        gap: 12,
        backgroundColor: `${theme.colors.primary}08`,
        padding: 16,
        borderRadius: 12,
        marginTop: 16,
        borderWidth: 1,
        borderColor: `${theme.colors.primary}20`,
        borderLeftWidth: 3,
        borderLeftColor: theme.colors.primary,
    },
    trustContent: {
        flex: 1,
    },
    trustTitle: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.text.primary,
        marginBottom: 4,
    },
    trustText: {
        fontSize: 13,
        color: theme.colors.text.secondary,
        lineHeight: 18,
    },
    errorText: {
        fontSize: 16,
        color: theme.colors.error,
        textAlign: 'center',
    },
    stateContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 28,
        backgroundColor: theme.colors.background,
    },
    stateTitle: {
        marginTop: 14,
        fontSize: 18,
        fontWeight: '800',
        color: theme.colors.text.primary,
        textAlign: 'center',
    },
    stateText: {
        marginTop: 8,
        fontSize: 14,
        lineHeight: 20,
        color: theme.colors.text.secondary,
        textAlign: 'center',
    },
    stateActions: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 22,
    },
    statePrimaryButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        minHeight: 44,
        paddingHorizontal: 16,
        borderRadius: 999,
        backgroundColor: theme.colors.primary,
    },
    statePrimaryText: {
        fontSize: 13,
        fontWeight: '800',
        color: '#fff',
    },
    stateSecondaryButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        minHeight: 44,
        paddingHorizontal: 16,
        borderRadius: 999,
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.borderLight,
    },
    stateSecondaryText: {
        fontSize: 13,
        fontWeight: '800',
        color: theme.colors.primary,
    },

    // Disclaimer Box (detailed section)
    disclaimerBox: {
        backgroundColor: theme.colors.surfaceLight,
        borderRadius: 12,
        padding: 16,
        marginTop: 20,
        borderWidth: 1,
        borderColor: theme.colors.borderLight,
    },
    disclaimerHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 14,
    },
    disclaimerTitle: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.text.secondary,
    },
    disclaimerItems: {
        gap: 12,
    },
    disclaimerItem: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 10,
    },
    disclaimerBullet: {
        fontSize: 14,
        marginTop: 1,
    },
    disclaimerItemText: {
        flex: 1,
        fontSize: 13,
        color: theme.colors.text.secondary,
        lineHeight: 19,
    },
    disclaimerItemBold: {
        fontWeight: '600',
        color: theme.colors.text.primary,
    },

    // ── How Receive
    howReceiveContainer: { paddingVertical: 4 },
    howReceiveStep: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
    howReceiveIconBox: {
        width: 44, height: 44, borderRadius: 12,
        backgroundColor: theme.colors.primary + '12',
        alignItems: 'center', justifyContent: 'center',
    },
    howReceiveContent: { flex: 1, paddingTop: 2 },
    howReceiveStepTitle: { fontSize: 14, fontWeight: '700', color: theme.colors.text.primary, marginBottom: 2 },
    howReceiveStepDesc: { fontSize: 13, color: theme.colors.text.secondary, lineHeight: 19 },
    howReceiveLine: { width: 2, height: 16, backgroundColor: theme.colors.primary + '25', marginLeft: 21 },

    // ── Why buy
    whyBuyCard: {
        marginBottom: 16,
        padding: 16,
        backgroundColor: theme.colors.surface,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: theme.colors.borderLight,
    },
    whyBuyHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 12,
    },
    whyBuyTitle: {
        fontSize: 16,
        fontWeight: '800',
        color: theme.colors.text.primary,
    },
    whyBuyList: {
        gap: 10,
    },
    whyBuyItem: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 10,
    },
    whyBuyDot: {
        width: 18,
        height: 18,
        borderRadius: 9,
        backgroundColor: theme.colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 1,
    },
    whyBuyText: {
        flex: 1,
        fontSize: 13.5,
        lineHeight: 19,
        color: theme.colors.text.primary,
    },

    // ── Unlock preview
    unlockSection: {
        marginBottom: 16,
        padding: 16,
        backgroundColor: theme.colors.surfaceLight,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: theme.colors.borderLight,
    },
    unlockHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginBottom: 4,
    },
    unlockTitle: {
        fontSize: 15,
        fontWeight: '800',
        color: theme.colors.text.primary,
    },
    unlockSubtitle: {
        fontSize: 12,
        color: theme.colors.text.secondary,
        marginBottom: 12,
    },
    unlockGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
    },
    unlockCard: {
        width: '48%',
        backgroundColor: theme.colors.surface,
        borderRadius: 12,
        padding: 12,
        borderWidth: 1,
        borderColor: theme.colors.borderLight,
    },
    unlockIconBox: {
        width: 32,
        height: 32,
        borderRadius: 10,
        backgroundColor: `${theme.colors.primary}1A`,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 8,
    },
    unlockCardTitle: {
        fontSize: 13,
        fontWeight: '800',
        color: theme.colors.text.primary,
        marginBottom: 3,
    },
    unlockCardSub: {
        fontSize: 11.5,
        color: theme.colors.text.secondary,
        lineHeight: 15,
        marginBottom: 8,
    },
    unlockLockRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    unlockLockText: {
        fontSize: 10.5,
        color: theme.colors.text.tertiary,
        fontWeight: '600',
    },

    // ── Para quem é este roteiro
    idealForCard: {
        marginBottom: 16,
        padding: 16,
        backgroundColor: theme.colors.surface,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: theme.colors.borderLight,
    },
    idealForHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 6,
    },
    idealForTitle: {
        fontSize: 16,
        fontWeight: '800',
        color: theme.colors.text.primary,
    },
    idealForIntro: {
        fontSize: 13,
        color: theme.colors.text.secondary,
        marginBottom: 10,
    },
    idealForList: {
        gap: 8,
    },
    idealForItem: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 10,
    },
    idealForBullet: {
        width: 6,
        height: 6,
        borderRadius: 3,
        marginTop: 7,
        backgroundColor: theme.colors.primary,
    },
    idealForText: {
        flex: 1,
        fontSize: 13.5,
        lineHeight: 19,
        color: theme.colors.text.primary,
    },

    // ── Antes de comprar saiba
    beforeBuyBox: {
        marginBottom: 16,
        padding: 16,
        backgroundColor: theme.colors.surfaceLight,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: theme.colors.borderLight,
    },
    beforeBuyHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 12,
    },
    beforeBuyTitle: {
        fontSize: 14,
        fontWeight: '800',
        color: theme.colors.text.primary,
    },
    beforeBuyList: {
        gap: 10,
    },
    beforeBuyItem: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 10,
    },
    beforeBuyItemText: {
        flex: 1,
        fontSize: 12.5,
        lineHeight: 17,
        color: theme.colors.text.secondary,
    },
    beforeBuyDisclaimer: {
        marginTop: 12,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: theme.colors.borderLight,
        fontSize: 11,
        lineHeight: 15,
        color: theme.colors.text.tertiary,
        fontStyle: 'italic',
    },
});
