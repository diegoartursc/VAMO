import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, useWindowDimensions, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../theme/theme';
import { Icon } from '../common/Icons';
import { CoverCarousel } from '../common/CoverCarousel';
import { VerifiedBadge } from '../creator/VerifiedBadge';
import { VERIFICATION_CONFIGS, VerificationLevel } from '../../types/creator';
import { CreatorAvatar } from '../common/CreatorAvatar';
import { getModuleBadges, getCategoryChips } from '../../utils/itineraryCardBadges';
import { getCoverImages, getCoverFocalPoint } from '../../utils/itineraryMedia';
import { ItinerarySummaryPanel } from './ItinerarySummaryPanel';
import { formatItineraryDestination } from '../../utils/itineraryCardSummary';
import { useFavorites } from '../../hooks/useFavorites';
import { useCart } from '../../hooks/useCart';
import { evaluateItineraryAvailability } from '../../utils/availability';
import { calculateBudgetSummary, formatMoney, getRouteRatingDisplay, BASE_CURRENCY } from '@vamo/shared/itinerary';

/** Padding horizontal do bloco de conteúdo — precisa bater com `styles.content`. */
const CONTENT_PADDING_HORIZONTAL = 16;

/**
 * Margem horizontal típica das listas que renderizam o card em largura total.
 */
const FULL_WIDTH_LIST_INSET = 40;

export interface ItineraryCardProps {
    itinerary: any;
    onPress: () => void;
    /** Largura fixa (carrosséis / grids responsivos). Sem ela, ocupa o container. */
    width?: number;
}

const CARD_BORDER_WIDTH = 1;

export const ItineraryCard: React.FC<ItineraryCardProps> = ({ itinerary, onPress, width }) => {
    const { width: windowWidth } = useWindowDimensions();
    const cardWidth = width ?? Math.max(0, windowWidth - FULL_WIDTH_LIST_INSET);
    const contentWidth = Math.max(0, cardWidth - CONTENT_PADDING_HORIZONTAL * 2);
    const categoryChips = getCategoryChips(itinerary);
    const moduleBadges = getModuleBadges(itinerary);
    const { isFavorite, toggleFavorite } = useFavorites();
    const { isInCart, addToCart, isOwned } = useCart();
    const [cartAdded, setCartAdded] = useState(false);

    const itineraryId = typeof itinerary?.id === 'string' ? itinerary.id : '';
    const fav = itineraryId ? isFavorite(itineraryId) : false;
    const inCart = itineraryId ? isInCart(itineraryId) : false;
    const owned = itineraryId ? isOwned(itineraryId) : false;
    const itineraryPrice = Number(itinerary.price);
    const priceLabel = Number.isFinite(itineraryPrice) && itineraryPrice > 0
        ? formatMoney(itineraryPrice, itinerary.currency || BASE_CURRENCY)
        : 'Free';
    const creatorName = itinerary.creator?.name || 'VAMO Creator';
    const verificationLevel = (itinerary.creator?.verificationLevel || 'basic') as VerificationLevel;
    const verificationLabel = (VERIFICATION_CONFIGS[verificationLevel] ?? VERIFICATION_CONFIGS.basic).label;
    const ratingDisplay = getRouteRatingDisplay({
        averageRating: itinerary.averageRating ?? itinerary.rating,
        reviewCount: itinerary.reviewCount ?? itinerary.reviewsCount ?? itinerary.totalReviews,
    });
    const salesCount = Number(itinerary.salesCount ?? itinerary.creator?.salesCount);
    const salesLabel = Number.isFinite(salesCount) && salesCount > 0
        ? `${salesCount.toLocaleString('en-US')} ${salesCount === 1 ? 'sale' : 'sales'}`
        : 'Creator';
    const title = itinerary.title || 'Digital itinerary';
    const description = typeof itinerary.description === 'string' ? itinerary.description.trim() : '';
    const destinationLabel = formatItineraryDestination(itinerary);

    const budget = calculateBudgetSummary({
        accommodations: itinerary.accommodations,
        attractions: itinerary.attractions,
        transports: itinerary.transports,
        restaurants: itinerary.restaurants,
        extraSpendingItems: itinerary.extraSpendingItems,
        flightCost: itinerary.flightInfo?.cost,
        flightSpending: itinerary.flightInfo?.spending,
    });
    const budgetBadge =
        budget.confidenceLevel === 'verified' ? { label: 'Costs reviewed by VAMO', tone: 'success' as const }
      : budget.confidenceLevel === 'high'     ? { label: 'Partially verified costs', tone: 'success' as const }
      : budget.confidenceLevel === 'medium'   ? { label: 'With estimated costs', tone: 'info' as const }
      : null;

    const handleFav = async (e: any) => {
        e.stopPropagation?.();
        if (!itineraryId) return;
        await toggleFavorite(itineraryId);
    };

    const handleCart = async (e: any) => {
        e.stopPropagation?.();
        if (!itineraryId) return;
        if (inCart) return;
        if (owned) return;
        const avail = evaluateItineraryAvailability(itinerary);
        if (!avail.ok) return;
        await addToCart(itineraryId);
        setCartAdded(true);
        setTimeout(() => setCartAdded(false), 2000);
    };

    return (
        <TouchableOpacity
            style={[styles.card, width ? { width } : {}]}
            onPress={onPress}
            activeOpacity={0.94}
        >
            {/* ── Imagem com overlay editorial ── */}
            <View style={styles.imageWrapper}>
                <CoverCarousel
                    images={getCoverImages(itinerary)}
                    width={Math.max(1, cardWidth - CARD_BORDER_WIDTH * 2)}
                    aspectRatio={4 / 3}
                    focalPoint={getCoverFocalPoint(itinerary)}
                    coverMode="containWithBlurredBg"
                    dotsBottom={46}
                    showCounter={false}
                />

                <LinearGradient
                    colors={['rgba(9, 30, 36, 0.14)', 'transparent', 'rgba(9, 30, 36, 0.62)']}
                    locations={[0, 0.42, 1]}
                    style={styles.imageGradient}
                    pointerEvents="none"
                />

                {/* Preço flutuante em cápsula Lagoon */}
                <View style={styles.priceBadge}>
                    <Text style={styles.priceBadgeText}>{priceLabel}</Text>
                </View>

                {/* Botão favoritar */}
                <TouchableOpacity
                    style={[styles.favButton, fav && styles.favButtonActive]}
                    onPress={handleFav}
                    activeOpacity={0.82}
                    accessibilityLabel={fav ? 'Remove from favorites' : 'Add to favorites'}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                    <Ionicons
                        name={fav ? 'heart' : 'heart-outline'}
                        size={19}
                        color={fav ? '#E14D43' : '#FFFFFF'}
                    />
                </TouchableOpacity>

                {/* Duração sobre imagem */}
                {itinerary.duration && (
                    <View style={styles.durationBadge}>
                        <Icon name="calendar" size={11} color="rgba(251, 249, 244, 0.92)" />
                        <Text style={styles.durationText}>
                            {itinerary.duration} {itinerary.duration === 1 ? 'day' : 'days'}
                        </Text>
                    </View>
                )}
            </View>

            {/* ── Conteúdo editorial ── */}
            <View style={styles.content}>
                {/* 1. Criador — única ocorrência do selo de verificação */}
                <View style={styles.creatorRow}>
                    <CreatorAvatar creator={itinerary.creator} size={32} />
                    <View style={styles.creatorInfo}>
                        <Text style={styles.creatorName} numberOfLines={1}>
                            {creatorName}
                        </Text>
                        <View style={styles.ratingRow}>
                            <Icon
                                name="star"
                                size={11}
                                color={ratingDisplay.type === 'rating' ? theme.colors.gold : theme.colors.text.tertiary}
                                strokeWidth={2.5}
                            />
                            <Text
                                style={[
                                    styles.ratingText,
                                    ratingDisplay.type === 'new' && styles.ratingTextMuted,
                                ]}
                            >
                                {ratingDisplay.label}
                            </Text>
                            <Text style={styles.ratingDivider}>·</Text>
                            <Text style={styles.salesText} numberOfLines={1}>
                                {salesLabel}
                            </Text>
                        </View>
                    </View>
                    <View accessible accessibilityLabel={`${verificationLabel} Creator`}>
                        <VerifiedBadge level={verificationLevel} size="small" showLabel={false} />
                    </View>
                </View>

                {/* 2. Título editorial */}
                <Text style={styles.title} numberOfLines={2}>
                    {title}
                </Text>

                {/* 3. Destino — contexto principal, logo abaixo do título */}
                {destinationLabel && (
                    <View style={styles.destinationRow}>
                        <Icon name="location" size={13} color={theme.colors.primary} />
                        <Text style={styles.destinationText} numberOfLines={1}>
                            {destinationLabel}
                        </Text>
                    </View>
                )}

                {/* 4. Descrição — uma linha */}
                {!!description && (
                    <Text style={styles.description} numberOfLines={1} ellipsizeMode="tail">
                        {description}
                    </Text>
                )}

                {/* 5. Painel de resumo (Style + Includes) */}
                {(categoryChips.length > 0 || moduleBadges.length > 0) && (
                    <View style={styles.summaryWrapper}>
                        <ItinerarySummaryPanel
                            categories={categoryChips}
                            modules={moduleBadges}
                            availableWidth={contentWidth}
                        />
                    </View>
                )}

                {/* 6. Confiança dos custos */}
                {budgetBadge && (
                    <View style={styles.budgetBadgeRow}>
                        <Ionicons
                            name={budgetBadge.tone === 'success' ? 'shield-checkmark-outline' : 'wallet-outline'}
                            size={12}
                            color={budgetBadge.tone === 'success' ? theme.colors.verified : theme.colors.info}
                        />
                        <Text
                            style={[
                                styles.budgetBadgeText,
                                { color: budgetBadge.tone === 'success' ? theme.colors.verified : theme.colors.info },
                            ]}
                            numberOfLines={1}
                        >
                            {budgetBadge.label}
                        </Text>
                    </View>
                )}

                {/* 7. Ações */}
                <View style={styles.footerActions}>
                    <TouchableOpacity
                        style={[styles.cartButton, (inCart || cartAdded) && styles.cartButtonActive]}
                        onPress={handleCart}
                        activeOpacity={0.8}
                        accessibilityRole="button"
                        accessibilityState={{ selected: inCart, disabled: inCart || owned }}
                        accessibilityLabel={inCart ? 'Already in cart' : 'Add to cart'}
                        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    >
                        <Icon
                            name={inCart || cartAdded ? 'verified' : 'shopping-cart'}
                            size={18}
                            color={inCart || cartAdded ? theme.colors.primary : theme.colors.secondary}
                        />
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={styles.ctaButton}
                        onPress={onPress}
                        activeOpacity={0.88}
                        accessibilityRole="button"
                        accessibilityLabel={`View itinerary ${title}`}
                    >
                        <Text style={styles.ctaText}>View itinerary</Text>
                        <Icon name="chevron-right" size={15} color="#FFFFFF" strokeWidth={2.4} />
                    </TouchableOpacity>
                </View>
            </View>
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    card: {
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.xl,
        overflow: 'hidden',
        marginBottom: 20,
        borderWidth: CARD_BORDER_WIDTH,
        borderColor: theme.colors.border,
        ...theme.shadows.medium,
        ...Platform.select({ web: { cursor: 'pointer', transitionDuration: '200ms' } as object, default: {} }),
    },

    // ── Imagem ──
    imageWrapper: {
        position: 'relative',
    },
    imageGradient: {
        ...StyleSheet.absoluteFillObject,
    },
    priceBadge: {
        position: 'absolute',
        bottom: 14,
        left: 14,
        backgroundColor: 'rgba(9, 30, 36, 0.82)',
        borderWidth: 1,
        borderColor: 'rgba(251, 249, 244, 0.22)',
        paddingHorizontal: 12,
        paddingVertical: 5,
        borderRadius: 999,
    },
    priceBadgeText: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 14.5,
        fontWeight: '700',
        color: '#FBF9F4',
        letterSpacing: -0.2,
    },
    favButton: {
        position: 'absolute',
        top: 12,
        left: 12,
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: 'rgba(9, 30, 36, 0.44)',
        borderWidth: 1,
        borderColor: 'rgba(251, 249, 244, 0.24)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    favButtonActive: {
        backgroundColor: 'rgba(251, 249, 244, 0.94)',
        borderColor: 'rgba(251, 249, 244, 1)',
    },
    durationBadge: {
        position: 'absolute',
        bottom: 14,
        right: 14,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        backgroundColor: 'rgba(9, 30, 36, 0.72)',
        borderWidth: 1,
        borderColor: 'rgba(251, 249, 244, 0.18)',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 999,
    },
    durationText: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 11.5,
        fontWeight: '600',
        color: '#FBF9F4',
    },

    // ── Conteúdo ──
    content: {
        padding: CONTENT_PADDING_HORIZONTAL,
    },

    // 1. Criador
    creatorRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 9,
        marginBottom: 10,
    },
    creatorInfo: {
        flex: 1,
        minWidth: 0,
    },
    creatorName: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 13,
        fontWeight: '700',
        color: theme.colors.text.primary,
        marginBottom: 1,
    },
    ratingRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    ratingText: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 11.5,
        fontWeight: '700',
        color: theme.colors.gold,
    },
    ratingTextMuted: {
        color: theme.colors.text.tertiary,
        fontWeight: '600',
    },
    ratingDivider: {
        fontSize: 11,
        color: theme.colors.text.tertiary,
    },
    salesText: {
        flexShrink: 1,
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 11.5,
        color: theme.colors.text.tertiary,
    },

    // 2. Título
    title: {
        fontFamily: theme.typography.fontFamily.display,
        fontSize: 21,
        color: theme.colors.text.primary,
        lineHeight: 25,
        letterSpacing: -0.3,
    },

    // 3. Destino (logo abaixo do título)
    destinationRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        marginTop: 5,
    },
    destinationText: {
        flex: 1,
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 12.5,
        color: theme.colors.text.secondary,
        fontWeight: '500',
    },

    // 4. Descrição (uma linha)
    description: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 13,
        color: theme.colors.text.secondary,
        lineHeight: 19,
        marginTop: 7,
    },

    // 5. Painel de resumo (Style / Includes)
    summaryWrapper: {
        marginTop: 12,
    },

    // 6. Confiança dos custos
    budgetBadgeRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        marginTop: 8,
    },
    budgetBadgeText: {
        flexShrink: 1,
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 11.5,
        fontWeight: '600',
    },

    // 7. Ações
    footerActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginTop: 14,
        paddingTop: 14,
        borderTopWidth: 1,
        borderTopColor: theme.colors.borderLight,
    },
    cartButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.background,
        alignItems: 'center',
        justifyContent: 'center',
    },
    cartButtonActive: {
        borderColor: theme.colors.primary,
        backgroundColor: theme.colors.sage,
    },
    ctaButton: {
        flex: 1,
        backgroundColor: theme.colors.primary,
        paddingHorizontal: 16,
        paddingVertical: 11,
        borderRadius: theme.borderRadius.full,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 5,
        minHeight: 44,
        ...theme.shadows.button,
    },
    ctaText: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 13.5,
        fontWeight: '700',
        color: '#FFFFFF',
        letterSpacing: 0.1,
    },
});
