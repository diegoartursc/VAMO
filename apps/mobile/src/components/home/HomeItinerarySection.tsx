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
import { Icon } from '../common/Icons';
import { useDesktop } from '../../hooks/useDesktop';
import { ItineraryCard } from '../cards/ItineraryCard';
import {
    getHomeItineraryCardWidth,
    HOME_CAROUSEL_GAP,
    HOME_CAROUSEL_PADDING_HORIZONTAL,
} from '../../utils/homeItineraryLayout';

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
    const cardWidth = getHomeItineraryCardWidth(windowWidth);

    // No computador o mouse não arrasta o carrossel: as setas fazem esse papel.
    const { isDesktop } = useDesktop();
    const scrollRef = useRef<ScrollView>(null);
    const [offset, setOffset] = useState(0);
    const [viewport, setViewport] = useState(0);
    const step = cardWidth + HOME_CAROUSEL_GAP;
    const contentWidth = itineraries.length * step - HOME_CAROUSEL_GAP + HOME_CAROUSEL_PADDING_HORIZONTAL * 2;
    const maxOffset = Math.max(0, contentWidth - (viewport || windowWidth));
    const scrollByCards = (direction: 1 | -1) => {
        const page = Math.max(1, Math.floor((viewport || windowWidth) / step) - 1) * step;
        scrollRef.current?.scrollTo({ x: Math.max(0, Math.min(maxOffset, offset + direction * page)), animated: true });
    };

    const hasItineraries = itineraries.length > 0;
    if (!hasItineraries && !fallback) return null;

    return (
        <View style={styles.section}>
            <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>{title}</Text>
                <View style={styles.headerActions}>
                {isDesktop && maxOffset > 0 && ([[-1, 'chevron-left', 'Previous'], [1, 'chevron-right', 'Next']] as const).map(([dir, icon, label]) => {
                    const disabled = dir === -1 ? offset <= 1 : offset >= maxOffset - 1;
                    return (
                        <TouchableOpacity
                            key={icon}
                            style={[styles.arrow, disabled && styles.arrowDisabled]}
                            onPress={() => scrollByCards(dir)}
                            disabled={disabled}
                            accessibilityRole="button"
                            accessibilityLabel={`${label} itineraries: ${title}`}
                        >
                            <Icon name={icon} size={18} color="#006e65" />
                        </TouchableOpacity>
                    );
                })}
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
                    onScroll={(e) => setOffset(e.nativeEvent.contentOffset.x)}
                    onLayout={(e) => setViewport(e.nativeEvent.layout.width)}
                    scrollEventThrottle={64}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.carouselContent}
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
    },
    headerActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    arrow: {
        width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: '#c9d8d2', backgroundColor: '#fff',
        alignItems: 'center', justifyContent: 'center',
    },
    arrowDisabled: { opacity: 0.35 },
    sectionTitle: {
        fontSize: 32,
        flexShrink: 1,
        fontFamily: 'VamoDisplay',
        color: '#102e37',
        letterSpacing: -0.5,
    },
    sectionSubtitle: {
        fontSize: 14,
        color: '#496466',
        paddingHorizontal: HOME_CAROUSEL_PADDING_HORIZONTAL,
        marginBottom: 16,
    },
    seeAllText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#006e65',
    },
    // Padding e gap únicos: o primeiro card alinha com o título da seção e
    // todos os carrosséis respiram igual.
    carouselContent: {
        paddingHorizontal: HOME_CAROUSEL_PADDING_HORIZONTAL,
        gap: HOME_CAROUSEL_GAP,
    },
});

export default HomeItinerarySection;
