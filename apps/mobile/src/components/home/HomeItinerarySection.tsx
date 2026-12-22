/**
 * HomeItinerarySection — seção de roteiros da Home (cabeçalho + carrossel).
 *
 * Existe para que TODA seção da Home mostre o roteiro do mesmo jeito. Antes,
 * "Destaque"/"Novos" usavam o `ItineraryCard` oficial enquanto "Continue sua
 * busca"/"Experiências inesquecíveis" usavam um mini card local — o mesmo
 * roteiro aparecia como dois produtos diferentes.
 *
 * O que varia por seção: título, subtítulo, rótulo e destino do "Ver todos",
 * o conjunto de roteiros e a origem no analytics. O card, a largura, o gap e
 * o padding são idênticos em todas.
 */
import React, { useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, useWindowDimensions } from 'react-native';
import { theme } from '../../theme/theme';
import { ItineraryCard } from '../cards/ItineraryCard';
import {
    getHomeItineraryCardWidth,
    getDesktopHomeItineraryCardWidth,
    HOME_CAROUSEL_GAP,
    HOME_CAROUSEL_PADDING_HORIZONTAL,
} from '../../utils/homeItineraryLayout';
import { DASHBOARD_MAX_WIDTH, getDesktopHomeCardCount, WIDE_BREAKPOINT } from '../../layout/breakpoints';
import { DesktopCarouselArrows } from '../layout/DesktopCarouselArrows';

export interface HomeItinerarySectionProps {
    title: string;
    subtitle: string;
    /** Roteiros já selecionados pela regra da seção (selectFeatured, etc.). */
    itineraries: any[];
    seeAllLabel?: string;
    onSeeAll: () => void;
    /** Abre o roteiro. A seção informa a origem para o analytics do chamador. */
    onOpenItinerary: (itineraryId: string) => void;
    /**
     * Conteúdo alternativo quando não há roteiros (loading, erro, vazio).
     * Sem ele e sem roteiros, a seção inteira não renderiza.
     */
    fallback?: React.ReactNode;
}

export function HomeItinerarySection({
    title,
    subtitle,
    itineraries,
    seeAllLabel = 'See all',
    onSeeAll,
    onOpenItinerary,
    fallback,
}: HomeItinerarySectionProps) {
    const { width: windowWidth } = useWindowDimensions();
    const isDesktop = windowWidth >= WIDE_BREAKPOINT;
    const containerInnerWidth = isDesktop
        ? Math.min(windowWidth, DASHBOARD_MAX_WIDTH) - 48
        : windowWidth;
    const visibleCount = getDesktopHomeCardCount(windowWidth);
    const mobileCardWidth = getHomeItineraryCardWidth(windowWidth);
    const cardWidth = isDesktop
        ? getDesktopHomeItineraryCardWidth(windowWidth, containerInnerWidth, visibleCount)
        : mobileCardWidth;
    const scrollRef = useRef<ScrollView>(null);
    const [offsetX, setOffsetX] = useState(0);
    const snap = cardWidth + HOME_CAROUSEL_GAP;

    const hasItineraries = itineraries.length > 0;
    if (!hasItineraries && !fallback) return null;

    const scrollBy = (direction: -1 | 1) => {
        const next = Math.max(0, offsetX + direction * snap * Math.max(1, visibleCount));
        scrollRef.current?.scrollTo({ x: next, animated: true });
        setOffsetX(next);
    };

    return (
        <View style={styles.section}>
            <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>{title}</Text>
                <View style={styles.headerActions}>
                    {hasItineraries && (
                        <DesktopCarouselArrows
                            onPrev={() => scrollBy(-1)}
                            onNext={() => scrollBy(1)}
                            canPrev={offsetX > 4}
                            canNext={itineraries.length > visibleCount}
                        />
                    )}
                    <TouchableOpacity
                        onPress={onSeeAll}
                        accessibilityRole="button"
                        accessibilityLabel={`${seeAllLabel}: ${title}`}
                    >
                        <Text style={styles.seeAllText}>{seeAllLabel}</Text>
                    </TouchableOpacity>
                </View>
            </View>
            <Text style={styles.sectionSubtitle}>{subtitle}</Text>

            {hasItineraries ? (
                <ScrollView
                    ref={scrollRef}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.carouselContent}
                    onScroll={(e) => setOffsetX(e.nativeEvent.contentOffset.x)}
                    scrollEventThrottle={16}
                >
                    {itineraries.map((itinerary) => (
                        <ItineraryCard
                            key={itinerary.id}
                            width={cardWidth}
                            itinerary={itinerary}
                            onPress={() => onOpenItinerary(itinerary.id)}
                        />
                    ))}
                </ScrollView>
            ) : (
                fallback
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    section: {
        marginBottom: 40,
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-end',
        paddingHorizontal: HOME_CAROUSEL_PADDING_HORIZONTAL,
        marginBottom: 8,
        gap: 12,
    },
    headerActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    sectionTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: theme.colors.text.primary,
        letterSpacing: -0.5,
        flexShrink: 1,
    },
    sectionSubtitle: {
        fontSize: 14,
        color: theme.colors.text.tertiary,
        paddingHorizontal: HOME_CAROUSEL_PADDING_HORIZONTAL,
        marginBottom: 16,
    },
    seeAllText: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.primary,
    },
    // Padding e gap únicos: o primeiro card alinha com o título da seção e
    // todos os carrosséis respiram igual.
    carouselContent: {
        paddingHorizontal: HOME_CAROUSEL_PADDING_HORIZONTAL,
        gap: HOME_CAROUSEL_GAP,
    },
});

export default HomeItinerarySection;
