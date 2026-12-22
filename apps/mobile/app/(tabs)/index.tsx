import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StatusBar, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';

import { useSearch } from '../../src/hooks/useSearch';
import { analytics } from '../../src/services/analytics';
import { isPublicItinerary } from '../../src/utils/searchUtils';
import {
    selectContinueSearch, selectFeatured, selectHeroSlides, selectNew, selectUnforgettable, withoutRepeats,
} from '../../src/utils/homeSections';
import { ErrorState } from '../../src/components/common/ErrorState';
import { SearchModal } from '../../src/components/search/SearchModal';
import DecisionAssistant from '../../src/components/home/DecisionAssistant';
import { isFirstVisit, markWelcomeSeen } from '../../src/features/welcome/firstVisit';
import { DestinationImageCarousel } from '../../src/components/home/DestinationImageCarousel';
import { HomeHero } from '../../src/components/home/HomeHero';
import { HomeItinerarySection } from '../../src/components/home/HomeItinerarySection';
import {
    Blank, Box, Btn, C, H3, Head, Ic, LinkRow, Loading, P, Small, Story, styles, T, TrustLine, useV6,
} from '../../src/components/v6';

/** Uma linha da grade no computador, duas no celular. */
const SECTION_SIZE = 4;

// ─── MAIN HOME SCREEN ───────────────────────────────────────
/** Primeira visita no navegador passa antes pela página de boas-vindas. */
export default function HomeRoute() {
    const firstVisit = isFirstVisit();
    useEffect(() => {
        // Chegou à Home sem precisar da página (link direto, sessão salva):
        // não mostrar depois, no meio do uso.
        if (!firstVisit) markWelcomeSeen();
    }, [firstVisit]);
    return firstVisit ? <Redirect href="/welcome" /> : <HomeScreen />;
}

function HomeScreen() {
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
    const publicItineraries = useMemo(
        () => allItineraries.filter(isPublicItinerary),
        [allItineraries],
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
        }> = Object.create(null);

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
            .slice(0, 6)
            .map(([key, data]) => ({
                id: key.replace(/\s+/g, '-'),
                name: data.label,
                images: data.images.slice(0, 5),
                count: data.count,
            }));
    }, [publicItineraries]);

    const newItineraries = useMemo(() => selectNew(publicItineraries, SECTION_SIZE), [publicItineraries]);
    const heroSlides = useMemo(() => selectHeroSlides(publicItineraries), [publicItineraries]);

    // As outras seções só trazem o que ainda não apareceu acima: com poucos
    // roteiros publicados, a mesma viagem se repetia quatro vezes na página.
    const [featuredItineraries, continueSearchItems, unforgettableItems] = useMemo(
        () => withoutRepeats(newItineraries, [
            selectFeatured(publicItineraries, Infinity),
            selectContinueSearch(publicItineraries, searchIntent, Infinity),
            selectUnforgettable(publicItineraries, Infinity),
        ], SECTION_SIZE),
        [newItineraries, publicItineraries, searchIntent],
    );

    const [searchModalVisible, setSearchModalVisible] = useState(false);
    const [decisionAssistantVisible, setDecisionAssistantVisible] = useState(false);

    useEffect(() => {
        analytics.homeViewed();
    }, []);

    /**
     * Abre o roteiro registrando de qual carrossel da Home veio. Um único
     * handler por card — o ItineraryCard usa o mesmo `onPress` no card e no
     * CTA, então não há evento duplicado.
     */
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

        // Registra a intenção quando o atalho carrega sinal real (categoria,
        // estilo ou destino). Ordenações puras ("popular"/"newest") não contam.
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

    const search = (destination: string) => {
        if (!destination) return goToItineraries();
        goToItineraries({ destination });
    };

    const { pad, mobile } = useV6();
    const sections = [
        { title: 'Featured itineraries', items: featuredItineraries, origin: 'featured', params: {} },
        { title: 'Continue your search', items: continueSearchItems, origin: 'continue_search', params: {} },
        { title: 'Unforgettable experiences', items: unforgettableItems, origin: 'unforgettable', params: { sort: 'score' } },
    ];

    return (
        <View style={styles.page}>
            <StatusBar barStyle="light-content" />
            <ScrollView style={styles.fill} bounces={false} keyboardShouldPersistTaps="handled">
                <HomeHero
                    slides={heroSlides}
                    onSearch={search}
                    onFilters={() => setSearchModalVisible(true)}
                    onShortcut={goToItineraries}
                    onItinerary={(itinerary) => openItinerary(itinerary.id, 'hero')}
                />

                <View style={{ paddingTop: mobile ? 26 : 38, paddingHorizontal: pad, paddingBottom: 30 }}>
                    <HomeItinerarySection
                        title="New itineraries"
                        itineraries={newItineraries}
                        onSeeAll={() => goToItineraries({ sort: 'newest' })}
                        onOpenItinerary={(id) => openItinerary(id, 'new')}
                        fallback={loading
                            ? <Loading label="Loading itineraries…" />
                            : error
                                ? <ErrorState compact message={error} onRetry={reload} />
                                : <Blank icon="Compass" title="No itineraries yet" text="New trips will appear here soon." />}
                    />

                    <TouchableOpacity style={home.guide} onPress={() => setDecisionAssistantVisible(true)} accessibilityRole="button">
                        <Ic name="Compass" size={34} color={C.green} />
                        <View style={styles.fill}>
                            <T style={{ fontSize: 18 }}>Not sure where to go?</T>
                            <Small>Find the right itinerary in three steps</Small>
                        </View>
                        <Ic name="ArrowRight" />
                    </TouchableOpacity>
                    <TrustLine />

                    {!loading && sections.map(({ title, items, origin, params }) => items.length > 0 && (
                        <View key={origin} style={{ marginTop: 45 }}>
                            <HomeItinerarySection
                                title={title}
                                itineraries={items}
                                onSeeAll={() => goToItineraries(params as Record<string, string>)}
                                onOpenItinerary={(id) => openItinerary(id, origin)}
                            />
                        </View>
                    ))}
                </View>

                <View style={{ paddingTop: mobile ? 19 : 25, paddingHorizontal: pad, paddingBottom: 80 }}>
                    {!loading && popularDestinations.length > 0 && (
                        <View style={{ marginBottom: 42 }}>
                            <H3 first>Trending destinations</H3>
                            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 20 }}>
                                {popularDestinations.map(dest => (
                                    <TouchableOpacity key={dest.id} accessibilityRole="button"
                                        style={{ width: mobile ? '48%' : popularDestinations.length > 4 ? '32%' : '24%' }}
                                        onPress={() => goToItineraries({ destination: dest.name })}>
                                        <View style={{ aspectRatio: 1.65, borderRadius: 16, overflow: 'hidden', backgroundColor: C.soft }}>
                                            <DestinationImageCarousel images={dest.images} />
                                        </View>
                                        <T style={{ marginTop: 10, fontSize: 17 }}>{dest.name}</T>
                                        <Small>{dest.count} {dest.count === 1 ? 'itinerary' : 'itineraries'}</Small>
                                    </TouchableOpacity>
                                ))}
                            </View>
                            <LinkRow title="See all destinations" onPress={() => goToItineraries()} />
                        </View>
                    )}
                    <H3 first>Why is VAMO different?</H3>
                    <View style={{ flexDirection: mobile ? 'column' : 'row', gap: 14, marginBottom: 42 }}>
                        {([
                            ['Check', 'No fluff', 'Everything you need in one place'],
                            ['BadgeCheck', 'No surprises', 'Real final price, no hidden fees'],
                            ['ShieldCheck', 'Secure checkout', 'Payments processed by Stripe'],
                        ] as const).map(([icon, title, description]) => (
                            <View key={title} style={!mobile && styles.fill}>
                                <Box>
                                    <Ic name={icon} color={C.green} size={24} />
                                    <T style={{ marginVertical: 9, fontSize: 18 }}>{title}</T>
                                    <Small>{description}</Small>
                                </Box>
                            </View>
                        ))}
                    </View>
                    <Story image={require('../../assets/editorial/22.webp')} imageFirst>
                        <Head eyebrow="For creators" title="Tell your travel story" />
                        <P>Build a guide from your own photos, stops and travel notes.</P>
                        <Btn label="Explore the creator program" onPress={() => router.push('/become-creator')} />
                    </Story>
                    <LinkRow title="Make the trip yours" onPress={() => router.push('/how-it-works')} />
                    <LinkRow title="Travel, told firsthand." onPress={() => router.push('/about-vamo')} />
                    <LinkRow title="Help center" onPress={() => router.push('/help')} />
                    <LinkRow title="Legal" onPress={() => router.push('/legal/terms')} />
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

const home = StyleSheet.create({
    guide: {
        flexDirection: 'row', alignItems: 'center', gap: 14, width: '100%', paddingVertical: 22, marginBottom: 25,
        borderTopWidth: 1, borderBottomWidth: 1, borderColor: '#d1dcd6',
    },
});
