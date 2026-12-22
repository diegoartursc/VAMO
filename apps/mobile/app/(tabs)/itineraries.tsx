import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    ActivityIndicator,
    useWindowDimensions,
    Platform,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { theme } from '../../src/theme/theme';
import { RecommendedCreatorsSection } from '../../src/components/creator/RecommendedCreatorsSection';
import { ErrorState } from '../../src/components/common/ErrorState';
import { EditorialTopNav } from '../../src/components/common/EditorialTopNav';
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

const SORT_OPTIONS: { key: string; label: string; icon: IconName }[] = [
    { key: 'relevance', label: 'Most relevant', icon: 'compass' },
    { key: 'popular', label: 'Most popular', icon: 'star' },
    { key: 'sales', label: 'Best sellers', icon: 'shopping-cart' },
    { key: 'rating', label: 'Top rated', icon: 'award' },
    { key: 'newest', label: "What's new", icon: 'gem' },
    { key: 'price_asc', label: 'Lowest price', icon: 'wallet' },
    { key: 'price_desc', label: 'Highest price', icon: 'trophy' },
];

const SORT_LABELS: Record<string, string> = Object.fromEntries(
    SORT_OPTIONS.map((o) => [o.key, o.label]),
);

const DEFAULT_SORT = 'relevance';

const ts = (it: any) =>
    new Date(it?.publishedAt || it?.approvedAt || it?.createdAt || it?.updatedAt || 0).getTime();

const salesOf = (it: any) =>
    Number(it?.salesCount ?? it?.purchasesCount ?? it?.soldCount ?? it?.creator?.salesCount ?? 0);

const popularityOf = (it: any) =>
    Number(it?.popularityScore ?? 0) ||
    salesOf(it) * 3 +
    Number(it?.favoritesCount ?? 0) * 2 +
    Number(it?.viewsCount ?? 0);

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
            return list;
    }
};

export default function ItinerariesScreen() {
    const router = useRouter();
    const { width: viewport } = useWindowDimensions();
    const wide = viewport >= theme.layout.desktopBreakpoint;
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
    const [activeSort, setActiveSort] = useState<string>(sortParam ?? DEFAULT_SORT);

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
            .map((category) => CATEGORIES.find((cat) => cat.id === category)?.label)
            .filter(Boolean);
        if (labels.length <= 2) return labels.join(' or ');
        return `${labels.slice(0, 2).join(' or ')} +${labels.length - 2}`;
    }, [selectedCategories]);

    const sectionTitle = activeCategoryLabel
        ? `${activeCategoryLabel} itineraries`
        : filters.destination
        ? `Itineraries in ${filters.destination}`
        : 'Itineraries found';

    const sortLabel = SORT_LABELS[activeSort] ?? SORT_LABELS[DEFAULT_SORT];
    const resultsCount = itinerariesToShow.length;

    // Responsive editorial grid sizing
    const horizontalPadding = wide ? 28 : 16;
    const gridGap = 20;
    const containerInnerWidth = Math.max(
        280,
        Math.min(viewport, theme.layout.maxContentWidth) - horizontalPadding * 2,
    );
    const columns = viewport >= 1080 ? 3 : viewport >= 720 ? 2 : 1;
    const cardWidth =
        columns === 1
            ? containerInnerWidth
            : Math.floor((containerInnerWidth - gridGap * (columns - 1)) / columns);

    return (
        <View style={styles.container}>
            <EditorialTopNav
                activeRoute="itineraries"
                variant="solid"
                onSearchPress={() => setSearchModalVisible(true)}
            />

            <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
                {/* Editorial Masthead Banner */}
                <LinearGradient
                    colors={theme.colors.gradients.institutional as unknown as [string, string]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={[styles.gradientHeader, wide && styles.gradientHeaderWide]}
                >
                    <View style={[styles.mastheadInner, { paddingHorizontal: horizontalPadding }]}>
                        <Text style={styles.headerEyebrow}>TRAVELER CATALOG</Text>
                        <Text style={[styles.headerTitle, wide && styles.headerTitleWide]}>
                            Traveler Itineraries
                        </Text>
                        <Text style={styles.headerSubtitle}>
                            Explore field-tested itineraries from people who actually lived each destination.
                        </Text>
                    </View>
                </LinearGradient>

                {/* Floating Search Capsule */}
                <View style={[styles.searchWrapper, { paddingHorizontal: horizontalPadding }]}>
                    <IconicSearchBar
                        placeholder={
                            filters.destination
                                ? `Searching "${filters.destination}" — refine filters`
                                : 'Find traveler itineraries by destination, length, or style'
                        }
                        onPress={() => setSearchModalVisible(true)}
                    />
                </View>

                <View style={styles.pageFrame}>
                    {/* Sort Rail */}
                    <View style={[styles.sortChipsRow, { paddingHorizontal: horizontalPadding }]}>
                        <Text style={styles.sortChipsLabel}>Sort by</Text>
                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.sortScrollContent}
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
                                            color={active ? '#FFFFFF' : theme.colors.primary}
                                            strokeWidth={2.1}
                                        />
                                        <Text style={[styles.sortChipText, active && styles.sortChipTextActive]}>
                                            {f.label}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>
                    </View>

                    {/* 1. Public Itineraries Grid */}
                    <View style={[styles.section, { paddingHorizontal: horizontalPadding }]}>
                        <View style={styles.resultsHeaderRow}>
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
                                    style={styles.clearFiltersPill}
                                    onPress={handleClearAllFilters}
                                    activeOpacity={0.82}
                                >
                                    <Icon name="close" size={13} color={theme.colors.primary} />
                                    <Text style={styles.clearFiltersText}>Clear filters</Text>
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
                            <View style={[styles.cardsGrid, columns > 1 && { gap: gridGap }]}>
                                {itinerariesToShow.map((itinerary) => (
                                    <ItineraryCard
                                        key={itinerary.id}
                                        width={cardWidth}
                                        itinerary={itinerary}
                                        onPress={() => router.push(`/itinerary/${itinerary.id}`)}
                                    />
                                ))}
                            </View>
                        )}
                    </View>

                    {/* 2. Recommended Creators */}
                    <RecommendedCreatorsSection
                        destination={filters.destination || undefined}
                        categories={selectedCategories.length ? selectedCategories : undefined}
                        hasResults={itinerariesToShow.length > 0}
                        hasActiveFilters={hasActiveFilters}
                        onOpenCreator={(creatorId) => router.push(`/creator/${creatorId}`)}
                        onOpenItinerary={(itineraryId) => router.push(`/itinerary/${itineraryId}`)}
                    />

                    {/* 3. Creator Reputation Trail */}
                    <View style={[styles.section, { paddingHorizontal: horizontalPadding }]}>
                        <View style={styles.reputationHeader}>
                            <Icon name="shield-check" size={18} color={theme.colors.primary} strokeWidth={2} />
                            <Text style={styles.sectionTitle}>Creator Reputation</Text>
                        </View>
                        <Text style={styles.sectionSubtitle}>
                            Understand the level of experience and trust behind each itinerary — the same track used on each creator's profile.
                        </Text>

                        <View style={styles.badgesGrid}>
                            {CREATOR_REPUTATION_LEVELS.map((config, index) => {
                                const isLast = index === CREATOR_REPUTATION_LEVELS.length - 1;
                                const a11yLabel =
                                    `Level ${index + 1} of ${CREATOR_REPUTATION_LEVELS.length}: ${config.label}. ${config.description}` +
                                    (config.manualOnly ? ' Assigned manually by the VAMO team.' : '');
                                return (
                                    <View
                                        key={config.level}
                                        style={styles.badgeExplanation}
                                        accessibilityRole="text"
                                        accessibilityLabel={a11yLabel}
                                    >
                                        <View style={styles.trailIconColumn}>
                                            <View style={[styles.reputationChip, { backgroundColor: config.bgColor }]}>
                                                <Text
                                                    style={{ fontSize: 20 }}
                                                    accessibilityElementsHidden
                                                    importantForAccessibility="no"
                                                >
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
                                                <Text style={{ fontSize: 14.5, fontWeight: '700', color: config.color }}>
                                                    {config.label}
                                                </Text>
                                                {config.manualOnly && (
                                                    <View style={styles.manualBadge}>
                                                        <Text style={styles.manualBadgeText}>VAMO Selection</Text>
                                                    </View>
                                                )}
                                            </View>
                                            <Text style={styles.badgeDescription}>{config.description}</Text>
                                            <Text style={styles.badgeCriteria}>{config.criteriaSummary}</Text>
                                        </View>
                                    </View>
                                );
                            })}
                        </View>
                    </View>

                    {/* 4. Community Coming Soon */}
                    <View style={[styles.section, { paddingHorizontal: horizontalPadding }]}>
                        <View style={styles.communityCard}>
                            <View style={styles.communityHeader}>
                                <View style={styles.communityIconWrap}>
                                    <Icon name="users" size={20} color={theme.colors.primary} />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.communityTitle}>Community</Text>
                                    <Text style={styles.communitySubtitle}>Chat with real travelers</Text>
                                </View>
                                <View style={styles.comingSoonBadge}>
                                    <Text style={styles.comingSoonText}>Coming Soon</Text>
                                </View>
                            </View>

                            <View style={styles.communityPreview}>
                                {[
                                    { icon: 'landmark' as IconName, name: 'Paris', type: 'Chat', members: 234, user: 'Diego Artur', msg: 'Just got back! The Eiffel Tower at night is unmissable...' },
                                    { icon: 'compass' as IconName, name: 'Cancún', type: 'Chat', members: 189, user: 'Maria Clara', msg: 'Anyone know the best time to go?' },
                                    { icon: 'mountain' as IconName, name: 'Machu Picchu', type: 'Itinerary', members: 67, user: 'Pedro Henrique', msg: 'Remember to bring coca tea for the altitude!' },
                                ].map((item, idx) => (
                                    <View key={idx} style={[styles.communityEntry, idx < 2 && styles.communityEntryBorder]}>
                                        <View style={styles.communityEntryAvatar}>
                                            <Icon name={item.icon} size={18} color={theme.colors.primary} />
                                        </View>
                                        <View style={styles.communityEntryContent}>
                                            <Text style={styles.communityEntryName}>{item.name}</Text>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                                <Icon name="users" size={11} color={theme.colors.primary} />
                                                <Text style={styles.communityEntryMeta}>
                                                    {item.type} · {item.members} members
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

                            <View style={styles.communityFooter}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                    <Icon name="bell" size={14} color={theme.colors.text.secondary} />
                                    <Text style={styles.communityFooterText}>
                                        Want to be notified when it launches?
                                    </Text>
                                </View>
                                <TouchableOpacity style={styles.communityNotifyButton} activeOpacity={0.85}>
                                    <Text style={styles.communityNotifyText}>Notify me</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>

                    {/* CTA Carousel */}
                    <View style={[styles.section, { paddingHorizontal: horizontalPadding }]}>
                        <CTACarousel />
                    </View>

                    <View style={{ height: 48 }} />
                </View>
            </ScrollView>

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
        backgroundColor: theme.colors.background,
    },
    content: {
        flex: 1,
    },
    gradientHeader: {
        paddingTop: Platform.OS === 'web' ? 32 : 58,
        paddingBottom: 46,
    },
    gradientHeaderWide: {
        paddingTop: 42,
        paddingBottom: 56,
    },
    mastheadInner: {
        width: '100%',
        maxWidth: theme.layout.maxContentWidth,
        alignSelf: 'center',
    },
    headerEyebrow: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 10.5,
        fontWeight: '700',
        letterSpacing: 1.8,
        color: theme.colors.mint,
        marginBottom: 8,
    },
    headerTitle: {
        fontFamily: theme.typography.fontFamily.display,
        fontSize: 34,
        lineHeight: 38,
        color: '#FFFFFF',
        letterSpacing: -0.5,
        marginBottom: 6,
    },
    headerTitleWide: {
        fontSize: 44,
        lineHeight: 48,
    },
    headerSubtitle: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 15,
        lineHeight: 22,
        color: 'rgba(251, 249, 244, 0.84)',
        maxWidth: 580,
    },
    searchWrapper: {
        width: '100%',
        maxWidth: theme.layout.maxContentWidth,
        alignSelf: 'center',
        marginTop: -28,
        marginBottom: 16,
    },
    pageFrame: {
        width: '100%',
        maxWidth: theme.layout.maxContentWidth,
        alignSelf: 'center',
    },
    section: {
        paddingVertical: 16,
    },
    sortChipsRow: {
        paddingTop: 6,
        paddingBottom: 10,
        gap: 8,
    },
    sortChipsLabel: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 10.5,
        fontWeight: '700',
        letterSpacing: 1.4,
        color: theme.colors.text.tertiary,
        textTransform: 'uppercase',
    },
    sortScrollContent: {
        gap: 8,
        paddingRight: 16,
    },
    sortChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 15,
        paddingVertical: 9,
        backgroundColor: theme.colors.surface,
        borderRadius: 9999,
        borderWidth: 1,
        borderColor: theme.colors.border,
        ...Platform.select({ web: { cursor: 'pointer' } as object, default: {} }),
    },
    sortChipActive: {
        backgroundColor: theme.colors.secondary,
        borderColor: theme.colors.secondary,
    },
    sortChipText: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 13,
        fontWeight: '600',
        color: theme.colors.text.primary,
    },
    sortChipTextActive: {
        color: '#FFFFFF',
    },
    resultsHeaderRow: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        gap: 12,
        marginBottom: 18,
    },
    sectionTitle: {
        fontFamily: theme.typography.fontFamily.display,
        fontSize: 28,
        lineHeight: 33,
        color: theme.colors.secondary,
        letterSpacing: -0.4,
        marginBottom: 3,
    },
    sectionMeta: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 13,
        color: theme.colors.text.secondary,
    },
    sectionMetaStrong: {
        fontWeight: '700',
        color: theme.colors.secondary,
    },
    clearFiltersPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 999,
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        ...Platform.select({ web: { cursor: 'pointer' } as object, default: {} }),
    },
    clearFiltersText: {
        fontFamily: theme.typography.fontFamily.sans,
        color: theme.colors.primary,
        fontSize: 12.5,
        fontWeight: '700',
    },
    cardsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'flex-start',
    },
    reputationHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    sectionSubtitle: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 14,
        lineHeight: 20,
        color: theme.colors.text.secondary,
        marginBottom: 14,
    },
    listState: {
        minHeight: 168,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 32,
        paddingHorizontal: 22,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface,
    },
    listStateTitle: {
        marginTop: 12,
        fontFamily: theme.typography.fontFamily.display,
        fontSize: 20,
        color: theme.colors.text.primary,
        textAlign: 'center',
    },
    listStateText: {
        marginTop: 8,
        fontFamily: theme.typography.fontFamily.sans,
        color: theme.colors.text.secondary,
        fontSize: 13.5,
        textAlign: 'center',
    },
    listStateButton: {
        marginTop: 16,
        borderRadius: 999,
        backgroundColor: theme.colors.primary,
        paddingHorizontal: 20,
        paddingVertical: 11,
    },
    listStateButtonText: {
        fontFamily: theme.typography.fontFamily.sans,
        color: '#FFFFFF',
        fontSize: 13.5,
        fontWeight: '700',
    },
    badgesGrid: {
        gap: 12,
    },
    badgeExplanation: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
        backgroundColor: theme.colors.surface,
        padding: 16,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    badgeDescription: {
        flex: 1,
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 13,
        lineHeight: 19,
        color: theme.colors.text.secondary,
        marginTop: 2,
    },
    badgeCriteria: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 11.5,
        color: theme.colors.text.tertiary,
        marginTop: 4,
        fontStyle: 'italic',
    },
    reputationChip: {
        width: 44,
        height: 44,
        borderRadius: 14,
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
        width: 17,
        height: 17,
        borderRadius: 8.5,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1.5,
        borderColor: theme.colors.surface,
    },
    trailStepText: {
        fontSize: 9,
        fontWeight: '800',
        color: '#FFFFFF',
    },
    trailConnector: {
        position: 'absolute',
        top: 44,
        width: 2,
        height: 16,
        backgroundColor: theme.colors.border,
    },
    manualBadge: {
        backgroundColor: theme.colors.surfaceLight,
        borderRadius: theme.borderRadius.full,
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    manualBadgeText: {
        fontSize: 10,
        fontWeight: '700',
        color: theme.colors.text.secondary,
    },
    communityCard: {
        backgroundColor: theme.colors.surface,
        borderRadius: 22,
        overflow: 'hidden',
        ...theme.shadows.medium,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    communityHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 18,
        gap: 12,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.borderLight,
    },
    communityIconWrap: {
        width: 40,
        height: 40,
        borderRadius: 12,
        backgroundColor: theme.colors.sage,
        alignItems: 'center',
        justifyContent: 'center',
    },
    communityTitle: {
        fontFamily: theme.typography.fontFamily.display,
        fontSize: 22,
        color: theme.colors.secondary,
    },
    communitySubtitle: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 13,
        color: theme.colors.text.secondary,
        marginTop: 1,
    },
    comingSoonBadge: {
        backgroundColor: theme.colors.secondary,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: theme.borderRadius.full,
    },
    comingSoonText: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 11,
        fontWeight: '700',
        color: theme.colors.mint,
        textTransform: 'uppercase',
        letterSpacing: 0.8,
    },
    communityPreview: {
        paddingHorizontal: 18,
        paddingVertical: 8,
        opacity: 0.65,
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
    communityEntryAvatar: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: theme.colors.surfaceLight,
        alignItems: 'center',
        justifyContent: 'center',
    },
    communityEntryContent: {
        flex: 1,
    },
    communityEntryName: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 15,
        fontWeight: '700',
        color: theme.colors.text.primary,
        marginBottom: 2,
    },
    communityEntryMeta: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 12,
        color: theme.colors.primary,
        fontWeight: '600',
        marginBottom: 3,
    },
    communityEntryMsg: {
        fontFamily: theme.typography.fontFamily.sans,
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
        paddingVertical: 18,
        paddingHorizontal: 18,
        borderTopWidth: 1,
        borderTopColor: theme.colors.borderLight,
        backgroundColor: theme.colors.background,
        gap: 10,
    },
    communityFooterText: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 13.5,
        color: theme.colors.text.secondary,
    },
    communityNotifyButton: {
        backgroundColor: theme.colors.primary,
        paddingHorizontal: 24,
        paddingVertical: 10,
        borderRadius: theme.borderRadius.full,
        ...theme.shadows.button,
    },
    communityNotifyText: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 13.5,
        fontWeight: '700',
        color: '#FFFFFF',
    },
});
