/**
 * HomeItinerarySection — seção editorial de roteiros da Home (cabeçalho + carrossel).
 *
 * Toda seção da Home usa o `ItineraryCard` oficial com métricas compartilhadas
 * (largura responsiva, gap e padding centralizados em `homeItineraryLayout`).
 */
import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, useWindowDimensions, Platform } from 'react-native';
import { theme } from '../../theme/theme';
import { Icon } from '../common/Icons';
import { ItineraryCard } from '../cards/ItineraryCard';
import {
    getHomeItineraryCardWidth,
    HOME_CAROUSEL_GAP,
    HOME_CAROUSEL_PADDING_HORIZONTAL,
} from '../../utils/homeItineraryLayout';

export interface HomeItinerarySectionProps {
    title: string;
    subtitle: string;
    eyebrow?: string;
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
    eyebrow,
    itineraries,
    seeAllLabel = 'See all',
    onSeeAll,
    onOpenItinerary,
    fallback,
}: HomeItinerarySectionProps) {
    const { width: windowWidth } = useWindowDimensions();
    const cardWidth = getHomeItineraryCardWidth(windowWidth);

    const hasItineraries = itineraries.length > 0;
    if (!hasItineraries && !fallback) return null;

    return (
        <View style={styles.section}>
            <View style={styles.sectionHeader}>
                <View style={styles.titleBlock}>
                    {!!eyebrow && <Text style={styles.eyebrow}>{eyebrow}</Text>}
                    <Text style={styles.sectionTitle}>{title}</Text>
                </View>
                <TouchableOpacity
                    style={styles.seeAllPill}
                    onPress={onSeeAll}
                    activeOpacity={0.82}
                    accessibilityRole="button"
                    accessibilityLabel={`${seeAllLabel}: ${title}`}
                >
                    <Text style={styles.seeAllText}>{seeAllLabel}</Text>
                    <Icon name="chevron-right" size={14} color={theme.colors.primary} strokeWidth={2.4} />
                </TouchableOpacity>
            </View>
            <Text style={styles.sectionSubtitle}>{subtitle}</Text>

            {hasItineraries ? (
                <ScrollView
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
        marginBottom: 44,
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-end',
        paddingHorizontal: HOME_CAROUSEL_PADDING_HORIZONTAL,
        gap: 12,
        marginBottom: 6,
    },
    titleBlock: {
        flex: 1,
        minWidth: 0,
    },
    eyebrow: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 10.5,
        fontWeight: '700',
        letterSpacing: 1.8,
        textTransform: 'uppercase',
        color: theme.colors.primary,
        marginBottom: 5,
    },
    sectionTitle: {
        fontSize: 34,
        lineHeight: 38,
        flexShrink: 1,
        fontFamily: theme.typography.fontFamily.display,
        color: theme.colors.secondary,
        letterSpacing: -0.6,
    },
    sectionSubtitle: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 14.5,
        lineHeight: 20,
        color: theme.colors.text.secondary,
        paddingHorizontal: HOME_CAROUSEL_PADDING_HORIZONTAL,
        marginBottom: 18,
    },
    seeAllPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: theme.borderRadius.full,
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        ...Platform.select({ web: { cursor: 'pointer' } as object, default: {} }),
    },
    seeAllText: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 13,
        fontWeight: '700',
        color: theme.colors.primary,
    },
    carouselContent: {
        paddingHorizontal: HOME_CAROUSEL_PADDING_HORIZONTAL,
        gap: HOME_CAROUSEL_GAP,
    },
});

export default HomeItinerarySection;
