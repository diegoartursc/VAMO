import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, useWindowDimensions } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { theme } from '../../src/theme/theme';
import { RecommendedCreatorsSection } from '../../src/components/creator/RecommendedCreatorsSection';
import { ErrorState } from '../../src/components/common/ErrorState';
import { CREATOR_REPUTATION_LEVELS } from '../../src/gamification';
import { IconicSearchBar } from '../../src/components/search/IconicSearchBar';
import { SearchModal } from '../../src/components/search/SearchModal';
import { useSearch } from '../../src/hooks/useSearch';
import { CTACarousel } from '../../src/components/home/CTACarousel';
import { Icon, IconName } from '../../src/components/common/Icons';
import { ItineraryCard } from '../../src/components/cards/ItineraryCard';
import { CATEGORIES } from '../../src/constants/categories';
import { DEFAULT_DURATION_PRESET, getDurationRange } from '../../src/constants/durationPresets';
import { isPublicItinerary } from '../../src/utils/searchUtils';
import { useIsDesktop } from '../../src/hooks/useIsDesktop';
import { PageContainer } from '../../src/components/layout/PageContainer';
import { DASHBOARD_MAX_WIDTH, getItineraryGridColumns } from '../../src/layout/breakpoints';

// Critérios de ORDENAÇÃO (não filtro). Cada opção apenas reorganiza a
// lista — nunca esconde resultados. "relevance" é o estado padrão.
const SORT_OPTIONS: { key: string; label: string; icon: IconName }[] = [
    { key: 'relevance', label: 'Most relevant',  icon: 'compass' },
    { key: 'popular',   label: 'Most popular',   icon: 'star' },
    { key: 'sales',     label: 'Best sellers',    icon: 'shopping-cart' },
    { key: 'rating',    label: 'Top rated', icon: 'award' },
    { key: 'newest',    label: 'What\'s new',        icon: 'gem' },
    { key: 'price_asc', label: 'Lowest price',      icon: 'wallet' },
    { key: 'price_desc',label: 'Highest price',      icon: 'trophy' },
];

const SORT_LABELS: Record<string, string> = Object.fromEntries(
    SORT_OPTIONS.map((o) => [o.key, o.label]),
);

const DEFAULT_SORT = 'relevance';

// `isPublicItinerary` vem de utils/searchUtils — mesmo critério de
// disponibilidade usado pela prévia de contagem do SearchModal.

const ts = (it: any) =>
    new Date(it?.publishedAt || it?.approvedAt || it?.createdAt || it?.updatedAt || 0).getTime();

const salesOf = (it: any) =>
    Number(it?.salesCount ?? it?.purchasesCount ?? it?.soldCount ?? it?.creator?.salesCount ?? 0);

const popularityOf = (it: any) =>
    Number(it?.popularityScore ?? 0) ||
    salesOf(it) * 3 +
    Number(it?.favoritesCount ?? 0) * 2 +
    Number(it?.viewsCount ?? 0);

/**
 * Ordena uma lista de roteiros sem nunca filtrá-la.
 * Roteiros sem dado no critério escolhido vão pro fim, mas continuam visíveis.
 */
const sortItineraries = (itineraries: any[], sort: string | null) => {
    const list = [...itineraries];
    const key = sort || DEFAULT_SORT;

    switch (key) {
        case 'sales':
            return list.sort((a, b) => salesOf(b) - salesOf(a) || ts(b) - ts(a));
        case 'rating':
            return list.sort((a, b) =>
                Number(b?.rating || 0) - Number(a?.rating || 0) ||
                Number(b?.reviewCount || 0) - Number(a?.reviewCount || 0) ||
                salesOf(b) - salesOf(a),
            );
        case 'newest':
            return list.sort((a, b) => ts(b) - ts(a));
        case 'popular':
            return list.sort((a, b) =>
                Number(b?.featured === true) - Number(a?.featured === true) ||
                popularityOf(b) - popularityOf(a) ||
                Number(b?.qualityScore || 0) - Number(a?.qualityScore || 0) ||
                Number(b?.rating || 0) - Number(a?.rating || 0),
            );
        case 'price_asc':
            return list.sort((a, b) => Number(a?.price || 0) - Number(b?.price || 0));
        case 'price_desc':
            return list.sort((a, b) => Number(b?.price || 0) - Number(a?.price || 0));
        case 'relevance':
        default:
            // Mantém a ordem natural da busca (já vem ranqueada pelo backend/useSearch)
            return list;
    }
};

export default function ItinerariesScreen() {
    const router = useRouter();
    const { width } = useWindowDimensions();
    const isDesktop = useIsDesktop();
    const gridColumns = getItineraryGridColumns(width);
    const gridGap = 16;
    // PageContainer (24*2) + section padding (16*2) no desktop.
    const gridCardWidth = isDesktop
        ? Math.max(1, (Math.min(width, DASHBOARD_MAX_WIDTH) - 80 - gridGap * (gridColumns - 1)) / gridColumns)
        : undefined;
    const {
        sort: sortParam,
        category: categoryParam,
        intent: intentParam,
        destination: destinationParam,
    } = useLocalSearchParams<{
        sort?: string;
        category?: string;
        intent?: string;
        destination?: string;
    }>();
    const {
        filters,
        applyFilters,
        allItineraries,
        filteredItineraries,
        hasActiveFilters,
        selectedCategories,
        setSelectedCategory,
        setTravelIntent,
        loading,
        error,
        reload,
    } = useSearch();
    const [searchModalVisible, setSearchModalVisible] = useState(false);

    // Estado local da ordenação ativa. Hidratado pelo query param "sort" da home.
    // Nunca null — sempre cai no DEFAULT_SORT pra deixar claro que ordenação é
    // independente dos filtros reais.
    const [activeSort, setActiveSort] = useState<string>(sortParam ?? DEFAULT_SORT);

    // Sincroniza com o query param vindo da home (caso o usuário troque
    // de chip clicando em outro shortcut antes de voltar à home).
    useEffect(() => {
        if (sortParam && sortParam !== activeSort && SORT_LABELS[sortParam]) {
            setActiveSort(sortParam);
        }
    }, [sortParam]);

    useEffect(() => {
        if (categoryParam) setSelectedCategory(categoryParam);
        if (intentParam) setTravelIntent(intentParam);
        if (destinationParam && destinationParam !== filters.destination) {
            applyFilters({ ...filters, destination: destinationParam });
        }
    }, [categoryParam, intentParam, destinationParam]);

    const itinerariesToShow = useMemo(() => {
        const base = hasActiveFilters ? filteredItineraries : allItineraries;
        return sortItineraries(base.filter(isPublicItinerary), activeSort);
    }, [activeSort, hasActiveFilters, filteredItineraries, allItineraries]);

    /** Zera TODOS os filtros — inclusive a faixa de duração (volta a "Qualquer"). */
    const handleClearAllFilters = useCallback(() => {
        setActiveSort(DEFAULT_SORT);
        setSelectedCategory(null);
        setTravelIntent(null);
        applyFilters({
            destination: '',
            ...getDurationRange(DEFAULT_DURATION_PRESET),
        });
    }, [applyFilters, setSelectedCategory, setTravelIntent]);

    const activeCategoryLabel = useMemo(() => {
        if (selectedCategories.length === 0) return undefined;
        const labels = selectedCategories
            .map(category => CATEGORIES.find(cat => cat.id === category)?.label)
            .filter(Boolean);
        if (labels.length <= 2) return labels.join(' or ');
        return `${labels.slice(0, 2).join(' or ')} +${labels.length - 2}`;
    }, [selectedCategories]);

    // Título reflete apenas filtros reais — nunca a ordenação. A ordenação
    // aparece como subtexto pra não dar a impressão de que "Melhor avaliados"
    // está limitando a lista.
    const sectionTitle = activeCategoryLabel
        ? `${activeCategoryLabel} itineraries`
        : filters.destination
        ? `Itineraries in ${filters.destination}`
        : 'Itineraries found';

    const sortLabel = SORT_LABELS[activeSort] ?? SORT_LABELS[DEFAULT_SORT];
    const resultsCount = itinerariesToShow.length;

    return (
        <View style={styles.container}>
            {/* Header with Gradient */}
            <LinearGradient
                colors={theme.colors.gradients.institutional as unknown as [string, string]}
                style={styles.gradientHeader}
            >
                <PageContainer>
                <View style={styles.headerContent}>
                    <Text style={styles.headerTitle}>Traveler Itineraries</Text>
                    <Text style={styles.headerSubtitle}>
                        Explore detailed itineraries from people who've lived each destination
                    </Text>
                </View>
                </PageContainer>
            </LinearGradient>

            {/* Iconic Search Bar */}
            <View style={styles.searchWrapper}>
                <IconicSearchBar
                    placeholder="Find traveler itineraries"
                    onPress={() => setSearchModalVisible(true)}
                />
            </View>

            <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
            <PageContainer>
                {/* Ordenação — chips que só reorganizam, nunca filtram a lista */}
                <View style={styles.sortChipsRow}>
                    <Text style={styles.sortChipsLabel}>Sort by</Text>
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}
                    >
                        {SORT_OPTIONS.map((f) => {
                            const active = activeSort === f.key;
                            return (
                                <TouchableOpacity
                                    key={f.key}
                                    style={[styles.sortChip, active && styles.sortChipActive]}
                                    onPress={() => setActiveSort(f.key)}
                                    activeOpacity={0.85}
                                    accessibilityRole="button"
                                    accessibilityState={{ selected: active }}
                                >
                                    <Icon
                                        name={f.icon}
                                        size={14}
                                        color={active ? '#fff' : theme.colors.primary}
                                        strokeWidth={2.2}
                                    />
                                    <Text style={[styles.sortChipText, active && styles.sortChipTextActive]}>
                                        {f.label}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </ScrollView>
                </View>

                {/* 1. Lista pública de roteiros digitais */}
                <View style={styles.section}>
                    <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.sectionTitle}>{sectionTitle}</Text>
                            {!loading && resultsCount > 0 && (
                                <Text style={styles.sectionMeta}>
                                    {resultsCount} {resultsCount === 1 ? 'itinerary' : 'itineraries'}
                                    {'  ·  '}
                                    Sorted by <Text style={styles.sectionMetaStrong}>{sortLabel}</Text>
                                </Text>
                            )}
                        </View>
                        {hasActiveFilters && (
                            <TouchableOpacity
                                onPress={handleClearAllFilters}
                            >
                                <Text style={{ color: theme.colors.primary, fontSize: 13, fontWeight: '600' }}>
                                    Limpar filtros
                                </Text>
                            </TouchableOpacity>
                        )}
                    </View>

                    {loading ? (
                        <View style={styles.listState}>
                            <ActivityIndicator color={theme.colors.primary} />
                            <Text style={styles.listStateText}>Loading digital itineraries...</Text>
                        </View>
                    ) : error ? (
                        <View style={styles.listState}>
                            <ErrorState
                                compact
                                title="Couldn't load itineraries"
                                message={error}
                                onRetry={reload}
                            />
                        </View>
                    ) : itinerariesToShow.length === 0 ? (
                        <View style={styles.listState}>
                            <Icon name="search" size={32} color={theme.colors.text.tertiary} />
                            <Text style={styles.listStateTitle}>
                                {hasActiveFilters
                                    ? 'No itineraries found for the selected filters.'
                                    : 'No itineraries available yet.'}
                            </Text>
                            <Text style={styles.listStateText}>
                                {hasActiveFilters
                                    ? 'Adjust the filters or explore all active itineraries.'
                                    : 'New itineraries will be published here soon.'}
                            </Text>
                            {hasActiveFilters && (
                                <TouchableOpacity
                                    style={styles.listStateButton}
                                    onPress={handleClearAllFilters}
                                    activeOpacity={0.85}
                                >
                                    <Text style={styles.listStateButtonText}>Clear filters</Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    ) : (
                        <View style={isDesktop ? { flexDirection: 'row', flexWrap: 'wrap', gap: gridGap } : undefined}>
                        {itinerariesToShow.map((itinerary) => (
                            <View key={itinerary.id} style={isDesktop ? { width: gridCardWidth } : undefined}>
                            <ItineraryCard
                                itinerary={itinerary}
                                width={gridCardWidth}
                                onPress={() => router.push(`/itinerary/${itinerary.id}`)}
                            />
                            </View>
                        ))}
                        </View>
                    )}
                </View>

                {/* 2️⃣ Criadores recomendados — componente próprio (busca, estado,
                    copy contextual e analytics isolados de itineraries.tsx). */}
                <RecommendedCreatorsSection
                    destination={filters.destination || undefined}
                    categories={selectedCategories.length ? selectedCategories : undefined}
                    hasResults={itinerariesToShow.length > 0}
                    hasActiveFilters={hasActiveFilters}
                    onOpenCreator={(creatorId) => router.push(`/creator/${creatorId}`)}
                    onOpenItinerary={(itineraryId) => router.push(`/itinerary/${itineraryId}`)}
                />

                {/* 3️⃣ Reputação dos Roteiristas (Trilha do Roteirista) */}
                <View style={styles.section}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Icon name="shield-check" size={18} color={theme.colors.primary} strokeWidth={2} />
                        <Text style={styles.sectionTitle}>Creator Reputation</Text>
                    </View>
                    <Text style={styles.sectionSubtitle}>
                        Understand the level of experience and trust behind each itinerary — the same track used on each creator's profile.
                    </Text>

                    {/* Trilha vertical: passo numerado + linha conectando os níveis.
                        Config vem 100% de CREATOR_REPUTATION_LEVELS (fonte única
                        compartilhada com backend) — nada escrito manualmente aqui. */}
                    <View style={styles.badgesGrid}>
                        {CREATOR_REPUTATION_LEVELS.map((config, index) => {
                            const isLast = index === CREATOR_REPUTATION_LEVELS.length - 1;
                            const a11yLabel = `Level ${index + 1} of ${CREATOR_REPUTATION_LEVELS.length}: ${config.label}. ${config.description}`
                                + (config.manualOnly ? ' Assigned manually by the VAMO team.' : '');
                            return (
                                <View key={config.level} style={styles.badgeExplanation} accessibilityRole="text" accessibilityLabel={a11yLabel}>
                                    <View style={styles.trailIconColumn}>
                                        <View style={[styles.reputationChip, { backgroundColor: config.bgColor }]}>
                                            <Text style={{ fontSize: 20 }} accessibilityElementsHidden importantForAccessibility="no">
                                                {config.icon}
                                            </Text>
                                        </View>
                                        <View style={[styles.trailStepBadge, { backgroundColor: config.color }]}>
                                            <Text style={styles.trailStepText}>{index + 1}</Text>
                                        </View>
                                        {!isLast && <View style={styles.trailConnector} />}
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                            <Text style={{ fontSize: 14, fontWeight: '700', color: config.color }}>
                                                {config.label}
                                            </Text>
                                            {config.manualOnly && (
                                                <View style={styles.manualBadge}>
                                                    <Text style={styles.manualBadgeText}>VAMO Selection</Text>
                                                </View>
                                            )}
                                        </View>
                                        <Text style={styles.badgeDescription}>
                                            {config.description}
                                        </Text>
                                        <Text style={styles.badgeCriteria}>
                                            {config.criteriaSummary}
                                        </Text>
                                    </View>
                                </View>
                            );
                        })}
                    </View>
                </View>

                {/* 4️⃣ Community Coming Soon */}
                <View style={styles.section}>
                    <View style={styles.communityCard}>
                        {/* Header */}
                        <View style={styles.communityHeader}>
                            <Icon name="users" size={24} color={theme.colors.primary} />
                            <View style={{ flex: 1 }}>
                                <Text style={styles.communityTitle}>Community</Text>
                                <Text style={styles.communitySubtitle}>Chat with real travelers</Text>
                            </View>
                            <View style={styles.comingSoonBadge}>
                                <Text style={styles.comingSoonText}>Coming Soon</Text>
                            </View>
                        </View>

                        {/* Preview entries - faded */}
                        <View style={styles.communityPreview}>
                            {[
                                { icon: 'landmark' as IconName, name: 'Paris', type: 'Chat', members: 234, user: 'Diego Artur', msg: 'Just got back! The Eiffel Tower at night is unmissable...' },
                                { icon: 'compass' as IconName, name: 'Cancún', type: 'Chat', members: 189, user: 'Maria Clara', msg: 'Anyone know the best time to go?' },
                                { icon: 'mountain' as IconName, name: 'Machu Picchu', type: 'Itinerary', members: 67, user: 'Pedro Henrique', msg: 'Remember to bring coca tea for the altitude!' },
                            ].map((item, idx) => (
                                <View key={idx} style={[styles.communityEntry, idx < 2 && styles.communityEntryBorder]}>
                                    <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: theme.colors.surfaceLight, alignItems: 'center', justifyContent: 'center' }}>
                                        <Icon name={item.icon} size={20} color={theme.colors.primary} />
                                    </View>
                                    <View style={styles.communityEntryContent}>
                                        <Text style={styles.communityEntryName}>{item.name}</Text>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                            <Icon name="users" size={11} color={theme.colors.primary} />
                                            <Text style={styles.communityEntryMeta}>
                                                {item.type} • {item.members} members
                                            </Text>
                                        </View>
                                        <Text style={styles.communityEntryMsg} numberOfLines={1}>
                                            <Text style={styles.communityEntryUser}>{item.user}: </Text>
                                            {item.msg}
                                        </Text>
                                    </View>
                                </View>
                            ))}
                        </View>

                        {/* CTA */}
                        <View style={styles.communityFooter}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                <Icon name="bell" size={14} color={theme.colors.text.secondary} />
                                <Text style={styles.communityFooterText}>
                                    Want to be notified when it launches?
                                </Text>
                            </View>
                            <TouchableOpacity style={styles.communityNotifyButton}>
                                <Text style={styles.communityNotifyText}>Notify me!</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>

                {/* CTA Carousel - Auto-Play */}
                <View style={styles.section}>
                    <CTACarousel />
                </View>

                <View style={{ height: 40 }} />
            </PageContainer>
            </ScrollView>
            {/* Search Modal */}
            <SearchModal
                visible={searchModalVisible}
                onClose={() => setSearchModalVisible(false)}
                onSearch={(newFilters) => {
                    applyFilters(newFilters);
                    setSearchModalVisible(false);
                }}
                context="itineraries"
                initialFilters={filters}
            />
        </View>
    );
}



const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: theme.colors.surface,
    },
    gradientHeader: {
        paddingTop: 60,
        paddingBottom: 20,
        borderBottomLeftRadius: 24,
        borderBottomRightRadius: 24,
    },
    searchWrapper: {
        marginTop: -28,
        marginBottom: theme.spacing.md,
    },
    headerContent: {
        paddingHorizontal: theme.spacing.md,
        marginBottom: theme.spacing.sm,
    },
    headerTitle: {
        fontSize: 24,
        fontWeight: '700',
        color: theme.colors.text.inverse,
        marginBottom: 4,
    },
    headerSubtitle: {
        fontSize: 14,
        color: theme.colors.text.inverse,
        opacity: 0.9,
    },
    content: {
        flex: 1,
    },
    section: {
        padding: theme.spacing.md,
    },
    sortChipsRow: {
        paddingTop: 10,
        paddingBottom: 12,
        backgroundColor: '#fff',
        gap: 8,
    },
    sortChipsLabel: {
        paddingHorizontal: 16,
        fontSize: 11,
        fontWeight: '700',
        letterSpacing: 0.6,
        color: theme.colors.text.tertiary,
        textTransform: 'uppercase',
    },
    sortChip: {
        flexDirection: 'row', alignItems: 'center', gap: 6,
        paddingHorizontal: 14, paddingVertical: 8,
        backgroundColor: theme.colors.surface,
        borderRadius: 9999,
        borderWidth: 1, borderColor: theme.colors.borderLight,
    },
    sortChipActive: {
        backgroundColor: theme.colors.primary,
        borderColor: theme.colors.primary,
    },
    sortChipText: {
        fontSize: 13, fontWeight: '600', color: theme.colors.text.primary,
    },
    sortChipTextActive: { color: '#fff' },
    sectionTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: theme.colors.text.primary,
        marginBottom: 4,
    },
    sectionMeta: {
        fontSize: 12,
        color: theme.colors.text.secondary,
        marginBottom: 6,
    },
    sectionMetaStrong: {
        fontWeight: '700',
        color: theme.colors.text.primary,
    },
    sectionSubtitle: {
        fontSize: 14,
        color: theme.colors.text.secondary,
        marginBottom: 10,
    },
    listState: {
        minHeight: 150,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 28,
        paddingHorizontal: 18,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.borderLight,
        backgroundColor: theme.colors.background,
    },
    listStateTitle: {
        marginTop: 10,
        fontSize: 15,
        fontWeight: '700',
        color: theme.colors.text.primary,
        textAlign: 'center',
    },
    listStateText: {
        marginTop: 8,
        color: theme.colors.text.secondary,
        fontSize: 13,
        textAlign: 'center',
    },
    listStateButton: {
        marginTop: 14,
        borderRadius: 10,
        backgroundColor: theme.colors.primary,
        paddingHorizontal: 16,
        paddingVertical: 10,
    },
    listStateButtonText: {
        color: '#FFFFFF',
        fontSize: 13,
        fontWeight: '700',
    },
    badgesGrid: {
        gap: theme.spacing.sm,
    },
    badgeExplanation: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.md,
        backgroundColor: theme.colors.background,
        padding: theme.spacing.md,
        borderRadius: theme.borderRadius.md,
    },
    badgeDescription: {
        flex: 1,
        fontSize: 13,
        color: theme.colors.text.secondary,
    },
    badgeCriteria: {
        fontSize: 11,
        color: theme.colors.text.tertiary,
        marginTop: 3,
        fontStyle: 'italic',
    },
    reputationChip: {
        width: 44,
        height: 44,
        borderRadius: theme.borderRadius.md,
        alignItems: 'center',
        justifyContent: 'center',
    },
    trailIconColumn: {
        alignItems: 'center',
        position: 'relative',
    },
    trailStepBadge: {
        position: 'absolute',
        top: -4,
        right: -4,
        width: 16,
        height: 16,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1.5,
        borderColor: theme.colors.background,
    },
    trailStepText: {
        fontSize: 9,
        fontWeight: '800',
        color: '#fff',
    },
    trailConnector: {
        position: 'absolute',
        top: 44,
        width: 2,
        height: theme.spacing.sm + 2,
        backgroundColor: theme.colors.borderLight,
    },
    manualBadge: {
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.full,
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderWidth: 1,
        borderColor: theme.colors.borderLight,
    },
    manualBadgeText: {
        fontSize: 10,
        fontWeight: '700',
        color: theme.colors.text.secondary,
    },
    toggleButton: {
        paddingVertical: theme.spacing.sm,
    },
    toggleButtonText: {
        fontSize: 15,
        color: theme.colors.primary,
        fontWeight: '500',
    },
    // Community Teaser Card
    communityCard: {
        backgroundColor: theme.colors.background,
        borderRadius: theme.borderRadius.lg,
        overflow: 'hidden',
        ...theme.shadows.medium,
        borderWidth: 1,
        borderColor: theme.colors.borderLight,
    },
    communityHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        gap: 12,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.borderLight,
    },
    communityIcon: {
        fontSize: 28,
    },
    communityTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: theme.colors.text.primary,
    },
    communitySubtitle: {
        fontSize: 13,
        color: theme.colors.text.secondary,
        marginTop: 2,
    },
    comingSoonBadge: {
        backgroundColor: theme.colors.primary,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: theme.borderRadius.full,
    },
    comingSoonText: {
        fontSize: 12,
        fontWeight: '700',
        color: '#FFFFFF',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    communityPreview: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        opacity: 0.55,
    },
    communityEntry: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 14,
        gap: 12,
    },
    communityEntryBorder: {
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.borderLight,
    },
    communityEntryEmoji: {
        fontSize: 36,
    },
    communityEntryContent: {
        flex: 1,
    },
    communityEntryName: {
        fontSize: 16,
        fontWeight: '700',
        color: theme.colors.text.primary,
        marginBottom: 2,
    },
    communityEntryMeta: {
        fontSize: 12,
        color: theme.colors.primary,
        fontWeight: '600',
        marginBottom: 4,
    },
    communityEntryMsg: {
        fontSize: 13,
        color: theme.colors.text.secondary,
        lineHeight: 18,
    },
    communityEntryUser: {
        fontWeight: '700',
        color: theme.colors.text.primary,
    },
    communityFooter: {
        alignItems: 'center',
        paddingVertical: 16,
        paddingHorizontal: 16,
        borderTopWidth: 1,
        borderTopColor: theme.colors.borderLight,
        gap: 10,
    },
    communityFooterText: {
        fontSize: 14,
        color: theme.colors.text.secondary,
    },
    communityNotifyButton: {
        backgroundColor: theme.colors.primary,
        paddingHorizontal: 24,
        paddingVertical: 10,
        borderRadius: theme.borderRadius.full,
    },
    communityNotifyText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#FFFFFF',
    },
});
