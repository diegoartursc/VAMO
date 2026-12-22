import React, { useState, useEffect, useMemo } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    Platform,
    StatusBar,
    SafeAreaView,
    ActivityIndicator,
    useWindowDimensions,
    Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';

import { theme } from '../../src/theme/theme';
import { useSearch } from '../../src/hooks/useSearch';
import { analytics } from '../../src/services/analytics';

// Components
import { Icon } from '../../src/components/common/Icons';
import { ErrorState } from '../../src/components/common/ErrorState';
import { EditorialTopNav } from '../../src/components/common/EditorialTopNav';
import { SearchModal } from '../../src/components/search/SearchModal';
import DecisionAssistant from '../../src/components/home/DecisionAssistant';
import { DestinationImageCarousel } from '../../src/components/home/DestinationImageCarousel';
import { CTACarousel } from '../../src/components/home/CTACarousel';
import WhyDifferent from '../../src/components/common/WhyDifferent';
import { HomeItinerarySection } from '../../src/components/home/HomeItinerarySection';
import {
    selectContinueSearch,
    selectFeatured,
    selectHeroImages,
    selectNew,
    selectUnforgettable,
} from '../../src/utils/homeSections';
import { CoverCarousel } from '../../src/components/common/CoverCarousel';

const isPublicItinerary = (itinerary: any) => {
    const status = String(itinerary?.status ?? itinerary?.approvalStatus ?? 'active').toLowerCase();
    return ['active', 'ativo', 'approved', 'aprovado', 'published', 'publicado'].includes(status);
};

// ─── EDITORIAL HERO SECTION ──────────────────────────────
const HeroHeader = ({
    images,
    onSearchPress,
    onShortcutPress,
}: {
    images: string[];
    onSearchPress: () => void;
    onShortcutPress: (params?: Record<string, string>) => void;
}) => {
    const { width: viewport } = useWindowDimensions();
    const wide = viewport >= theme.layout.desktopBreakpoint;
    const size = Math.min(92, viewport * (wide ? 0.062 : 0.114), wide ? 92 : 58);

    const shortcuts: Array<{
        label: string;
        icon: 'star' | 'utensils' | 'backpack' | 'heart';
        params: Record<string, string>;
    }> = [
        { label: 'Most popular', icon: 'star', params: { sort: 'popular' } },
        { label: 'Food & Drink', icon: 'utensils', params: { category: 'gastronomia' } },
        { label: 'Backpacking', icon: 'backpack', params: { category: 'mochilao', intent: 'mochilao' } },
        { label: 'Romantic', icon: 'heart', params: { category: 'romantico' } },
    ];

    return (
        <View style={styles.heroContainer}>
            {/* Animated editorial backdrop: Ken Burns + crossfade from real itinerary photography */}
            <View style={StyleSheet.absoluteFillObject} pointerEvents="none">
                <Image
                    source={require('../../assets/editorial/0.webp')}
                    style={[StyleSheet.absoluteFillObject, { width: '100%', height: '100%' }]}
                    resizeMode="cover"
                />
                {images.length > 0 && (
                    <CoverCarousel
                        images={images}
                        fillParent
                        showCounter={false}
                        showDots={false}
                    />
                )}
            </View>
            <LinearGradient
                colors={['rgba(7, 26, 33, 0.90)', 'rgba(9, 32, 40, 0.68)', 'rgba(9, 32, 40, 0.30)']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: wide ? 0.15 : 1 }}
                style={StyleSheet.absoluteFillObject}
            />

            <SafeAreaView style={styles.heroSafeArea}>
                <EditorialTopNav activeRoute="home" variant="overlay" onSearchPress={onSearchPress} />

                <View style={[styles.heroContent, wide && styles.heroContentWide]}>
                    <View style={styles.heroEyebrowPill}>
                        <View style={styles.heroEyebrowDot} />
                        <Text style={styles.heroEyebrowText}>CURATED BY REAL TRAVELERS · WORLDWIDE</Text>
                    </View>

                    <Text
                        accessibilityRole="header"
                        style={[
                            styles.heroTitle,
                            {
                                fontSize: size,
                                lineHeight: Math.ceil(size * 1.03),
                                letterSpacing: -size * 0.032,
                            },
                        ]}
                    >
                        Where will your{'\n'}next{' '}
                        <Text
                            style={{
                                fontFamily: Platform.OS === 'android' ? 'serif' : 'Georgia',
                                fontStyle: 'italic',
                                fontSize: size * 0.92,
                                color: theme.colors.mint,
                            }}
                        >
                            adventure
                        </Text>{' '}
                        be?
                    </Text>

                    <Text style={styles.heroTagline}>
                        Field-tested digital itineraries with real timings, local spots, and honest budgets — written by people who actually lived the trip.
                    </Text>

                    {/* Architectural Search Capsule */}
                    <TouchableOpacity
                        style={styles.heroSearchBar}
                        activeOpacity={0.92}
                        onPress={onSearchPress}
                        accessibilityRole="button"
                        accessibilityLabel="Search destinations and itineraries"
                    >
                        <Icon name="search" size={19} color={theme.colors.primary} strokeWidth={2.2} />
                        <Text style={styles.heroSearchPlaceholder} numberOfLines={1}>
                            Where do you want to go?
                        </Text>
                        <View style={styles.heroFilterIcon}>
                            <Icon name="filter" size={16} color="#FFFFFF" strokeWidth={2.2} />
                            {wide && <Text style={styles.heroFilterText}>Filter</Text>}
                        </View>
                    </TouchableOpacity>

                    {/* Discovery Shortcut Capsules */}
                    <View style={styles.heroShortcutsGrid}>
                        {shortcuts.map((shortcut) => (
                            <TouchableOpacity
                                key={shortcut.label}
                                style={styles.heroShortcutCard}
                                onPress={() => onShortcutPress(shortcut.params)}
                                activeOpacity={0.85}
                            >
                                <View style={styles.heroShortcutIconWrap}>
                                    <Icon name={shortcut.icon} size={14} color={theme.colors.mint} strokeWidth={2} />
                                </View>
                                <Text style={styles.heroShortcutText} numberOfLines={1}>
                                    {shortcut.label}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>
            </SafeAreaView>
        </View>
    );
};

// ─── MAIN HOME SCREEN ───────────────────────────────────────
export default function HomeScreen() {
    const router = useRouter();
    const {
        applyFilters,
        filters,
        allItineraries,
        loading,
        error,
        reload,
        setSelectedCategory,
        setTravelIntent,
        searchIntent,
        recordSearchIntent,
    } = useSearch();
    const { width: viewport } = useWindowDimensions();
    const wide = viewport >= theme.layout.desktopBreakpoint;

    const publicItineraries = useMemo(
        () => allItineraries.filter(isPublicItinerary),
        [allItineraries],
    );

    const newItineraries = useMemo(() => selectNew(publicItineraries, 5), [publicItineraries]);
    const featuredItineraries = useMemo(() => selectFeatured(publicItineraries, 5), [publicItineraries]);
    const heroImages = useMemo(() => selectHeroImages(publicItineraries), [publicItineraries]);

    const continueSearchItems = useMemo(
        () => selectContinueSearch(publicItineraries, searchIntent),
        [publicItineraries, searchIntent],
    );

    const unforgettableItems = useMemo(
        () => selectUnforgettable(publicItineraries),
        [publicItineraries],
    );

    const popularDestinations = useMemo(() => {
        const normalizeKey = (s: string) =>
            s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

        const grouped: Record<string, {
            label: string;
            images: string[];
            count: number;
            featured: number;
            rating: number;
        }> = {};

        publicItineraries.forEach((it) => {
            const country = (it.country ?? '').toString().trim();
            if (!country) return;
            const key = normalizeKey(country);
            if (!grouped[key]) {
                grouped[key] = { label: country, images: [], count: 0, featured: 0, rating: 0 };
            }
            grouped[key].count += 1;
            grouped[key].rating = Math.max(grouped[key].rating, it.rating ?? 0);
            if (it.featured) grouped[key].featured += 1;
            (it.images ?? []).filter(Boolean).forEach((img: string) => {
                if (!grouped[key].images.includes(img)) grouped[key].images.push(img);
            });
        });

        return Object.entries(grouped)
            .sort((a, b) =>
                b[1].featured - a[1].featured ||
                b[1].count - a[1].count ||
                b[1].rating - a[1].rating ||
                a[1].label.localeCompare(b[1].label, 'en-US'),
            )
            .slice(0, 8)
            .map(([key, data]) => ({
                id: key.replace(/\s+/g, '-'),
                name: data.label,
                images: data.images.slice(0, 5),
                count: data.count,
            }));
    }, [publicItineraries]);

    const [searchModalVisible, setSearchModalVisible] = useState(false);
    const [decisionAssistantVisible, setDecisionAssistantVisible] = useState(false);

    useEffect(() => {
        analytics.homeViewed();
    }, []);

    const openItinerary = (itineraryId: string, section: string) => {
        analytics.homeItineraryCardClicked(itineraryId, section);
        router.push(`/itinerary/${itineraryId}`);
    };

    const goToItineraries = (params: Record<string, string> = {}) => {
        if (params.category) setSelectedCategory(params.category);
        if (params.intent) setTravelIntent(params.intent);
        if (params.destination) {
            applyFilters({
                ...filters,
                destination: params.destination,
            });
        }

        if (params.category || params.intent || params.destination) {
            recordSearchIntent({
                lastCategories: params.category ? [params.category] : undefined,
                lastStyle: params.intent ?? undefined,
                lastCity: params.destination,
                lastSearchQuery: params.destination,
            });
        }

        router.push({
            pathname: '/(tabs)/itineraries',
            params,
        } as any);
    };

    return (
        <View style={styles.container}>
            <StatusBar barStyle="light-content" />
            <ScrollView
                style={styles.scrollView}
                showsVerticalScrollIndicator={false}
                bounces={false}
                contentContainerStyle={{ paddingBottom: 56 }}
            >
                {/* 1. Editorial Hero */}
                <HeroHeader
                    images={heroImages}
                    onSearchPress={() => setSearchModalVisible(true)}
                    onShortcutPress={goToItineraries}
                />

                {/* 2. Architectural Trust Ribbon */}
                <View style={styles.trustRibbon}>
                    <View style={styles.trustBar}>
                        <View style={styles.trustItem}>
                            <Icon name="verified" size={14} color={theme.colors.primary} />
                            <Text style={styles.trustText}>Human-verified itineraries</Text>
                        </View>
                        <View style={styles.trustDivider} />
                        <View style={styles.trustItem}>
                            <Icon name="wallet" size={14} color={theme.colors.primary} />
                            <Text style={styles.trustText}>Real cost references</Text>
                        </View>
                        <View style={styles.trustDivider} />
                        <View style={styles.trustItem}>
                            <Icon name="shield-check" size={14} color={theme.colors.primary} />
                            <Text style={styles.trustText}>Secure checkout & instant access</Text>
                        </View>
                    </View>
                </View>

                <View style={styles.editorialBody}>
                    {/* 3. New Itineraries */}
                    {!loading && (
                        <HomeItinerarySection
                            eyebrow="JUST PUBLISHED"
                            title="New Itineraries"
                            subtitle="Freshly approved journeys from travelers who just got back."
                            itineraries={newItineraries}
                            seeAllLabel="Explore"
                            onSeeAll={() => goToItineraries({ sort: 'newest' })}
                            onOpenItinerary={(id) => openItinerary(id, 'new')}
                        />
                    )}

                    {/* 4. Editorial Concierge Quiz Banner */}
                    <TouchableOpacity
                        style={[styles.quizCard, wide && styles.quizCardWide]}
                        onPress={() => setDecisionAssistantVisible(true)}
                        activeOpacity={0.92}
                        accessibilityRole="button"
                        accessibilityLabel="Not sure where to go? Start 3-step finder"
                    >
                        <View style={styles.quizIconContainer}>
                            <Icon name="compass" size={24} color={theme.colors.primary} strokeWidth={1.9} />
                        </View>
                        <View style={styles.quizContent}>
                            <Text style={styles.quizEyebrow}>TRIP CONCIERGE</Text>
                            <Text style={styles.quizTitle}>Not sure where to go next?</Text>
                            <Text style={styles.quizSubtitle}>
                                Answer three quick questions to match with itineraries tailored to your pace and taste.
                            </Text>
                        </View>
                        <View style={styles.quizCtaPill}>
                            <Text style={styles.quizCtaText}>{wide ? 'Start 3-step finder' : 'Start'}</Text>
                            <Icon name="chevron-right" size={15} color="#FFFFFF" strokeWidth={2.3} />
                        </View>
                    </TouchableOpacity>

                    {/* 5. Featured Itineraries */}
                    <HomeItinerarySection
                        eyebrow="COMMUNITY FAVORITES"
                        title="Featured Itineraries"
                        subtitle="The top-rated and community-verified picks on VAMO."
                        itineraries={featuredItineraries}
                        onSeeAll={() => goToItineraries()}
                        onOpenItinerary={(id) => openItinerary(id, 'featured')}
                        fallback={
                            newItineraries.length ? null : loading ? (
                                <HomeLoading />
                            ) : error ? (
                                <ErrorState compact message={error} onRetry={reload} />
                            ) : (
                                <HomeEmptyState onPress={() => goToItineraries()} />
                            )
                        }
                    />

                    {/* 6a. Continue your search */}
                    {!loading && (
                        <HomeItinerarySection
                            eyebrow="PICK UP WHERE YOU LEFT OFF"
                            title="Continue your search"
                            subtitle="Itineraries aligned with your recent exploration."
                            itineraries={continueSearchItems}
                            onSeeAll={() => goToItineraries()}
                            onOpenItinerary={(id) => openItinerary(id, 'continue_search')}
                        />
                    )}

                    {/* 6b. Unforgettable experiences */}
                    {!loading && (
                        <HomeItinerarySection
                            eyebrow="SIGNATURE ROUTES"
                            title="Unforgettable experiences"
                            subtitle="Richly detailed journeys with standout highlights and photography."
                            itineraries={unforgettableItems}
                            onSeeAll={() => goToItineraries({ sort: 'score' })}
                            onOpenItinerary={(id) => openItinerary(id, 'unforgettable')}
                        />
                    )}

                    {/* 7. Trending Destinations Gallery */}
                    {!loading && popularDestinations.length > 0 && (
                        <View style={styles.section}>
                            <View style={styles.sectionHeader}>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.destEyebrow}>DESTINATION INDEX</Text>
                                    <Text style={[styles.sectionTitle, { paddingLeft: 0 }]}>
                                        Trending Destinations
                                    </Text>
                                </View>
                                <TouchableOpacity
                                    style={styles.seeAllPill}
                                    onPress={() => goToItineraries()}
                                    activeOpacity={0.82}
                                >
                                    <Text style={styles.seeAllText}>See all</Text>
                                    <Icon name="chevron-right" size={14} color={theme.colors.primary} strokeWidth={2.4} />
                                </TouchableOpacity>
                            </View>
                            <View style={styles.destinationsGrid}>
                                {popularDestinations.map((dest) => (
                                    <TouchableOpacity
                                        key={dest.id}
                                        style={[
                                            styles.destinationCard,
                                            wide
                                                ? { flexBasis: '22%', maxWidth: '25%', height: 204 }
                                                : { flexBasis: '45%', maxWidth: '50%', height: 168 },
                                        ]}
                                        onPress={() => goToItineraries({ destination: dest.name })}
                                        activeOpacity={0.92}
                                    >
                                        <DestinationImageCarousel images={dest.images} />
                                        <LinearGradient
                                            colors={['rgba(9, 30, 36, 0.08)', 'rgba(9, 30, 36, 0.25)', 'rgba(9, 30, 36, 0.84)']}
                                            locations={[0, 0.45, 1]}
                                            style={StyleSheet.absoluteFillObject}
                                        />
                                        <View style={styles.destinationNameContainer}>
                                            <Text style={styles.destinationName} numberOfLines={1}>
                                                {dest.name}
                                            </Text>
                                            <View style={styles.destinationCountPill}>
                                                <Text style={styles.destinationCount}>
                                                    {dest.count} {dest.count === 1 ? 'itinerary' : 'itineraries'}
                                                </Text>
                                            </View>
                                        </View>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        </View>
                    )}

                    {/* 8. CTA Carousel */}
                    <View style={{ marginTop: 12 }}>
                        <CTACarousel />
                    </View>

                    {/* 9. Manifesto Band */}
                    <WhyDifferent />

                    {/* Editorial Colophon */}
                    <View style={styles.colophon}>
                        <View style={styles.colophonRule} />
                        <Text style={styles.footerText}>
                            VAMO — Detailed travel itineraries authored by real travelers who have been there.
                        </Text>
                    </View>
                </View>
            </ScrollView>

            {/* Modals */}
            <SearchModal
                visible={searchModalVisible}
                onClose={() => setSearchModalVisible(false)}
                onSearch={(newFilters) => {
                    applyFilters(newFilters);
                    if (newFilters?.destination) {
                        recordSearchIntent({
                            lastSearchQuery: newFilters.destination,
                            lastCity: newFilters.destination,
                        });
                    }
                    setSearchModalVisible(false);
                    goToItineraries();
                }}
                context="home"
                initialFilters={filters}
            />
            <DecisionAssistant
                visible={decisionAssistantVisible}
                onClose={() => setDecisionAssistantVisible(false)}
            />
        </View>
    );
}

function HomeLoading() {
    return (
        <View style={styles.homeStateContainer}>
            <ActivityIndicator color={theme.colors.primary} />
            <Text style={styles.homeStateText}>Loading digital itineraries...</Text>
        </View>
    );
}

function HomeEmptyState({ onPress }: { onPress: () => void }) {
    return (
        <View style={styles.homeStateContainer}>
            <Icon name="map" size={28} color={theme.colors.text.tertiary} />
            <Text style={styles.homeStateTitle}>No featured itineraries yet</Text>
            <Text style={styles.homeStateText}>
                Itineraries will appear here once they receive real reviews from the community.
            </Text>
            <TouchableOpacity style={styles.homeStateButton} onPress={onPress} activeOpacity={0.85}>
                <Text style={styles.homeStateButtonText}>Explore itineraries</Text>
                <Icon name="chevron-right" size={16} color="#FFFFFF" />
            </TouchableOpacity>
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

    // ── Hero ──
    heroContainer: {
        width: '100%',
        backgroundColor: theme.colors.secondary,
    },
    heroSafeArea: {
        width: '100%',
        maxWidth: theme.layout.maxContentWidth,
        alignSelf: 'center',
    },
    heroContent: {
        paddingHorizontal: 20,
        paddingTop: 34,
        paddingBottom: 46,
    },
    heroContentWide: {
        paddingTop: 52,
        paddingBottom: 68,
    },
    heroEyebrowPill: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: 8,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: theme.borderRadius.full,
        backgroundColor: 'rgba(9, 30, 36, 0.50)',
        borderWidth: 1,
        borderColor: 'rgba(169, 240, 218, 0.30)',
        marginBottom: 18,
    },
    heroEyebrowDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: theme.colors.mint,
    },
    heroEyebrowText: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 10.5,
        fontWeight: '700',
        letterSpacing: 1.6,
        color: '#FBF9F4',
    },
    heroTitle: {
        fontFamily: theme.typography.fontFamily.display,
        color: '#FFFFFF',
    },
    heroTagline: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 16.5,
        lineHeight: 24,
        color: 'rgba(251, 249, 244, 0.88)',
        marginTop: 18,
        marginBottom: 28,
        maxWidth: 560,
    },
    heroSearchBar: {
        maxWidth: 580,
        height: 62,
        paddingLeft: 22,
        paddingRight: 8,
        backgroundColor: '#FFFFFF',
        borderRadius: 32,
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 18,
        ...theme.shadows.elevated,
        ...Platform.select({ web: { cursor: 'pointer' } as object, default: {} }),
    },
    heroSearchPlaceholder: {
        flex: 1,
        marginHorizontal: 12,
        fontSize: 16,
        color: theme.colors.text.secondary,
        fontFamily: theme.typography.fontFamily.sans,
    },
    heroFilterIcon: {
        height: 46,
        minWidth: 46,
        paddingHorizontal: 16,
        backgroundColor: theme.colors.primary,
        borderRadius: 23,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
    },
    heroFilterText: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 13.5,
        fontWeight: '700',
        color: '#FFFFFF',
    },
    heroShortcutsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
    },
    heroShortcutCard: {
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: 42,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: 'rgba(251, 249, 244, 0.34)',
        backgroundColor: 'rgba(9, 30, 36, 0.48)',
        paddingHorizontal: 15,
        gap: 7,
        ...Platform.select({ web: { cursor: 'pointer' } as object, default: {} }),
    },
    heroShortcutIconWrap: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    heroShortcutText: {
        color: '#FBF9F4',
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 13,
        fontWeight: '600',
    },

    // ── Trust Ribbon ──
    trustRibbon: {
        width: '100%',
        backgroundColor: theme.colors.surfaceLight,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
    },
    trustBar: {
        width: '100%',
        maxWidth: theme.layout.maxContentWidth,
        alignSelf: 'center',
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 14,
        gap: 14,
    },
    trustItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
    },
    trustDivider: {
        width: 3,
        height: 3,
        borderRadius: 1.5,
        backgroundColor: theme.colors.border,
    },
    trustText: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 12.5,
        color: theme.colors.text.secondary,
        fontWeight: '600',
    },

    // ── Editorial Body ──
    editorialBody: {
        width: '100%',
        maxWidth: theme.layout.maxContentWidth,
        alignSelf: 'center',
        paddingTop: 38,
    },

    // ── Concierge Quiz Banner ──
    quizCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: theme.colors.sage,
        marginHorizontal: 20,
        borderRadius: 22,
        padding: 20,
        marginBottom: 44,
        borderWidth: 1,
        borderColor: 'rgba(11, 110, 102, 0.16)',
        gap: 14,
        ...Platform.select({ web: { cursor: 'pointer' } as object, default: {} }),
    },
    quizCardWide: {
        paddingVertical: 24,
        paddingHorizontal: 28,
        gap: 20,
    },
    quizIconContainer: {
        width: 50,
        height: 50,
        borderRadius: 16,
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: 'rgba(11, 110, 102, 0.12)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    quizContent: {
        flex: 1,
        minWidth: 0,
    },
    quizEyebrow: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 10,
        fontWeight: '700',
        letterSpacing: 1.6,
        color: theme.colors.primary,
        marginBottom: 3,
    },
    quizTitle: {
        fontFamily: theme.typography.fontFamily.display,
        fontSize: 24,
        lineHeight: 28,
        color: theme.colors.secondary,
        marginBottom: 4,
    },
    quizSubtitle: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 13.5,
        lineHeight: 19,
        color: theme.colors.text.secondary,
    },
    quizCtaPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        backgroundColor: theme.colors.secondary,
        paddingHorizontal: 16,
        paddingVertical: 11,
        borderRadius: theme.borderRadius.full,
    },
    quizCtaText: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 13,
        fontWeight: '700',
        color: '#FFFFFF',
    },

    // ── Shared Section Styles (used by Destinations) ──
    section: {
        marginBottom: 44,
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-end',
        paddingHorizontal: 20,
        marginBottom: 16,
        gap: 12,
    },
    destEyebrow: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 10.5,
        fontWeight: '700',
        letterSpacing: 1.8,
        color: theme.colors.primary,
        marginBottom: 5,
    },
    sectionTitle: {
        fontFamily: theme.typography.fontFamily.display,
        fontSize: 34,
        lineHeight: 38,
        color: theme.colors.secondary,
        letterSpacing: -0.6,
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

    // ── States ──
    homeStateContainer: {
        marginHorizontal: 20,
        minHeight: 140,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
    },
    homeStateTitle: {
        marginTop: 10,
        fontFamily: theme.typography.fontFamily.display,
        fontSize: 20,
        color: theme.colors.text.primary,
        textAlign: 'center',
    },
    homeStateText: {
        marginTop: 6,
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 13.5,
        color: theme.colors.text.secondary,
        textAlign: 'center',
        maxWidth: 340,
        lineHeight: 19,
    },
    homeStateButton: {
        marginTop: 16,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        backgroundColor: theme.colors.primary,
        borderRadius: theme.borderRadius.full,
        paddingHorizontal: 18,
        paddingVertical: 10,
    },
    homeStateButtonText: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 13.5,
        fontWeight: '700',
        color: '#FFFFFF',
    },

    // ── Destinations Gallery ──
    destinationsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        paddingHorizontal: 20,
        gap: 14,
    },
    destinationCard: {
        flexGrow: 1,
        borderRadius: 20,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: 'rgba(15, 45, 54, 0.12)',
        ...theme.shadows.medium,
        ...Platform.select({ web: { cursor: 'pointer' } as object, default: {} }),
    },
    destinationNameContainer: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        paddingVertical: 16,
        paddingHorizontal: 14,
        alignItems: 'flex-start',
    },
    destinationName: {
        fontFamily: theme.typography.fontFamily.display,
        color: '#FFFFFF',
        fontSize: 22,
        lineHeight: 25,
        letterSpacing: -0.2,
    },
    destinationCountPill: {
        marginTop: 6,
        paddingHorizontal: 9,
        paddingVertical: 3,
        borderRadius: 999,
        backgroundColor: 'rgba(9, 30, 36, 0.55)',
        borderWidth: 1,
        borderColor: 'rgba(251, 249, 244, 0.24)',
    },
    destinationCount: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 11,
        color: '#FBF9F4',
        fontWeight: '600',
    },

    // ── Colophon ──
    colophon: {
        alignItems: 'center',
        paddingHorizontal: 24,
        paddingTop: 18,
        paddingBottom: 12,
    },
    colophonRule: {
        width: 44,
        height: 1,
        backgroundColor: theme.colors.border,
        marginBottom: 14,
    },
    footerText: {
        textAlign: 'center',
        color: theme.colors.text.tertiary,
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 12.5,
        lineHeight: 18,
    },
});
