import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    Dimensions,
    Platform,
    StatusBar,
    SafeAreaView,
    ActivityIndicator,
} from 'react-native';
import { useFonts } from 'expo-font';
import { useWindowDimensions, Image } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { DesktopNav, showNotificationsInfo } from '../../src/components/desktop/DesktopNav';
import { LinearGradient } from 'expo-linear-gradient';

import { theme } from '../../src/theme/theme';
import { useSearch } from '../../src/hooks/useSearch';
import { analytics } from '../../src/services/analytics';

// Components
import { Icon } from '../../src/components/common/Icons';
import { ErrorState } from '../../src/components/common/ErrorState';
import VamoLogo from '../../src/components/common/VamoLogo';
import { SearchModal } from '../../src/components/search/SearchModal';
import DecisionAssistant from '../../src/components/home/DecisionAssistant';
import { DestinationImageCarousel } from '../../src/components/home/DestinationImageCarousel';
import { hover, hoverZoom } from '../../src/utils/hover';
import { SellItinerariesCard } from '../../src/components/home/SellItinerariesCard';
import WhyDifferent from '../../src/components/common/WhyDifferent';
import { HomeItinerarySection } from '../../src/components/home/HomeItinerarySection';
import { selectContinueSearch, selectFeatured, selectHeroSlides, selectNew, selectUnforgettable, type HeroSlide } from '../../src/utils/homeSections';
import { desktopStyles } from '../../src/hooks/useDesktop';
import { CoverCarousel, type CoverCarouselControl } from '../../src/components/common/CoverCarousel';
import { isFirstVisit, markWelcomeSeen } from '../../src/features/welcome/firstVisit';


const { width } = Dimensions.get('window');

const isPublicItinerary = (itinerary: any) => {
    const status = String(itinerary?.status ?? itinerary?.approvalStatus ?? 'active').toLowerCase();
    return ['active', 'ativo', 'approved', 'aprovado', 'published', 'publicado'].includes(status);
};

// ─── HERO SECTION COMPONENT ──────────────────────────────
/** Foto usada enquanto não há roteiros com fotos (ou se elas não carregarem). */


const HeroHeader = ({
    slides,
    onSearchPress,
    onShortcutPress,
    onItineraryPress,
}: {
    /** Fotos dos roteiros em destaque/mais vendidos, já intercaladas (selectHeroSlides). */
    slides: HeroSlide[];
    onItineraryPress: (itinerary: any) => void;
    onSearchPress: () => void;
    onShortcutPress: (params?: Record<string, string>) => void;
}) => {
    const images = useMemo(() => slides.map(({ url }) => url), [slides]);
    const carousel = useRef<CoverCarouselControl | null>(null);
    const [activeUrl, setActiveUrl] = useState<string | null>(null);
    const current = slides.find(({ url }) => url === activeUrl)?.itinerary;
    const place = current && [current.destination, current.country].filter(Boolean).join(', ');
    const { width: viewport } = useWindowDimensions();
    const wide = viewport >= 920;
    const size = Math.min(100, viewport * (wide ? .065 : .117), wide ? 100 : 64);
    const shortcuts: Array<{ label: string; icon: 'star' | 'utensils' | 'backpack' | 'heart'; params: Record<string, string> }> = [
        { label: 'Most popular', icon: 'star' as const, params: { sort: 'popular' } },
        { label: 'Food & Drink', icon: 'utensils' as const, params: { category: 'gastronomia' } },
        { label: 'Backpacking', icon: 'backpack' as const, params: { category: 'mochilao', intent: 'mochilao' } },
        { label: 'Romantic', icon: 'heart' as const, params: { category: 'romantico' } },
    ];

    return (
        <View style={styles.heroContainer}>
            {/* Fundo animado: mesmo crossfade + Ken Burns das capas dos roteiros. Só visual. */}
            <View style={StyleSheet.absoluteFillObject} pointerEvents="none">
                <Image source={require('../../assets/editorial/0.webp')} style={[StyleSheet.absoluteFillObject, {width:'100%',height:'100%'}]} resizeMode="cover" />
                {images.length > 0 && <CoverCarousel
                    images={images}
                    fillParent
                    showCounter={false}
                    showDots={false}
                    controlRef={carousel}
                    onActiveImageChange={setActiveUrl}
                />}
            </View>
            <LinearGradient
                colors={['rgba(6,31,45,.92)', 'rgba(6,34,45,.67)', 'rgba(6,34,45,.25)']}
                start={{x:0,y:0}} end={{x:1,y:wide ? 0 : 1}}
                style={StyleSheet.absoluteFillObject}
            />

            <SafeAreaView style={styles.heroSafeArea}>
                {/* Brand Logo & Actions */}
                <View style={styles.heroTopRow}>
                    <VamoLogo size={120} style={styles.brandLogo} />
                    {wide && <DesktopNav onSearchPress={onSearchPress} />}
                    <View style={{ flexDirection: 'row', gap: 12 }}>
                        <TouchableOpacity style={styles.iconButton} onPress={showNotificationsInfo} accessibilityLabel="Notifications">
                            <Icon name="bell" size={24} color="#FFF" />
                        </TouchableOpacity>
                    </View>
                </View>

                <View style={styles.heroContent}>
                    <Text accessibilityRole="header" style={[styles.heroTitle,{fontSize:size,lineHeight:Math.ceil(size*1.04),letterSpacing:-size*.035}]}>
                        Where will your{'\n'}next <Text style={{fontFamily:Platform.OS==='android'?'serif':'Georgia',fontStyle:'italic',fontSize:size*.88,color:'#adf3de'}}>adventure</Text> be?
                    </Text>
                    <Text style={styles.heroTagline}>Itineraries from people who've lived it.</Text>
                    {/* Search Bar - Glassmorphism */}
                    <TouchableOpacity style={styles.heroSearchBar} activeOpacity={0.9} onPress={onSearchPress}>
                        <Icon name="search" size={20} color="#224745" />
                        <Text style={styles.heroSearchPlaceholder}>Where do you want to go?</Text>
                        <View style={styles.heroFilterIcon}>
                            <Icon name="filter" size={18} color="#fff" />
                        </View>
                    </TouchableOpacity>

                    {/* Explore Shortcuts 2x2 Grid — marketplace style */}
                    <View style={styles.heroShortcutsGrid}>
                        {shortcuts.map((shortcut) => (
                            <TouchableOpacity
                                key={shortcut.label}
                                {...hover('chip')}
                                style={styles.heroShortcutCard}
                                onPress={() => onShortcutPress(shortcut.params)}
                                activeOpacity={0.85}
                            >
                                <View style={styles.heroShortcutIconWrap}>
                                    <Icon name={shortcut.icon} size={16} color="#fff" strokeWidth={2} />
                                </View>
                                <Text style={styles.heroShortcutText} numberOfLines={2}>{shortcut.label}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>

                    {/* Roteiro da foto no ar: o nome abre a página, as setas trocam. */}
                    {!!place && (
                        <View style={[styles.heroPlaceRow, wide && styles.heroPlaceRowWide]}>
                            <TouchableOpacity
                                style={styles.heroPlace}
                                onPress={() => onItineraryPress(current)}
                                accessibilityRole="link"
                                accessibilityLabel={`Open itinerary: ${place}`}
                            >
                                <Icon name="location" size={16} color="#fff" />
                                <Text style={styles.heroPlaceText} numberOfLines={1}>{place}</Text>
                            </TouchableOpacity>
                            {images.length > 1 && ([-1, 1] as const).map((delta) => (
                                <TouchableOpacity
                                    key={delta}
                                    {...hover('chip')}
                                    style={styles.heroArrow}
                                    onPress={() => carousel.current?.step(delta)}
                                    accessibilityRole="button"
                                    accessibilityLabel={delta < 0 ? 'Previous itinerary' : 'Next itinerary'}
                                >
                                    <Icon name={delta < 0 ? 'chevron-left' : 'chevron-right'} size={18} color="#fff" />
                                </TouchableOpacity>
                            ))}
                        </View>
                    )}
                </View>
            </SafeAreaView>
        </View>
    );
};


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
    const { width: viewport } = useWindowDimensions();
    useFonts({
        VamoDisplay: require('../../assets/editorial/display.ttf'),
        VamoSans: require('../../assets/editorial/sans.ttf'),
    });
    const publicItineraries = useMemo(
        () => allItineraries.filter(isPublicItinerary),
        [allItineraries],
    );

    // Roteiros recém-publicados (seção "New Itineraries") — ordenados por
    // approvedAt DESC (com fallback a createdAt) via selectNew.
    const newItineraries = useMemo(() => selectNew(publicItineraries, 5), [publicItineraries]);

    // "Featured Itineraries" — mais bem avaliados E validados pela comunidade.
    // Critério: reviewCount >= 1 e rating >= 4.5 (sem isso é "Novo"), ordenados
    // por um ranking de CONFIANÇA (nota ponderada por volume de reviews + vendas
    // reais + qualidade — não rating puro). Lógica central em selectFeatured.
    const featuredItineraries = useMemo(() => selectFeatured(publicItineraries, 5), [publicItineraries]);
    // Fundo da capa: fotos de destaques e mais vendidos, intercaladas entre roteiros.
    const heroSlides = useMemo(() => selectHeroSlides(publicItineraries), [publicItineraries]);

    // "Continue your search": só ganha itens quando há histórico real de intenção
    // e existem roteiros relacionados a ele. Sem isso, devolve [] e a seção some.
    const continueSearchItems = useMemo(
        () => selectContinueSearch(publicItineraries, searchIntent),
        [publicItineraries, searchIntent],
    );

    // "Unforgettable experiences": roteiros que atingem o score mínimo de
    // apelo experiencial (fotos, destaques, categorias fortes, avaliação...).
    const unforgettableItems = useMemo(
        () => selectUnforgettable(publicItineraries),
        [publicItineraries],
    );

    // Derive "Destinos em Alta" agrupando por PAÍS — agrupar por cidade
    // gerava cards isolados (Playa del Carmen, cidade 1) com pouca densidade.
    // Países iguais com escrita diferente (brasil/Brasil/BRASIL) são fundidos
    // pelo normalizeKey; mantemos o label original do roteiro mais recente.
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
            .slice(0, 6)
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

    return (
        <View style={styles.container}>
            <StatusBar barStyle="light-content" />
            <ScrollView
                style={styles.scrollView}
                showsVerticalScrollIndicator={false}
                bounces={false}
                contentContainerStyle={{ paddingBottom: 40 }}
            >
                {/* 1. Institutional Header */}
                <HeroHeader
                    slides={heroSlides}
                    onItineraryPress={(itinerary) => router.push(`/itinerary/${itinerary.id}`)}
                    onSearchPress={() => setSearchModalVisible(true)}
                    onShortcutPress={goToItineraries}
                />

                <View style={styles.editorialBody}>
                {/* 5. Novos Roteiros — oculta se não houver roteiros */}
                {!loading && (
                    <HomeItinerarySection
                        title="New Itineraries"
                        subtitle="Freshly published plans from local experts."
                        itineraries={newItineraries}
                        seeAllLabel="Explore"
                        onSeeAll={() => goToItineraries({ sort: 'newest' })}
                        onOpenItinerary={(id) => openItinerary(id, 'new')}
                    />
                )}

                {/* 2. Trust Indicators (Below Header) */}
                <View style={styles.trustBar}>
                    <View style={styles.trustItem}>
                        <Icon name="verified" size={14} color={theme.colors.text.secondary} />
                        <Text style={styles.trustText}>Verified Itineraries</Text>
                    </View>
                    <View style={styles.trustItem}>
                        <Icon name="shield-check" size={14} color={theme.colors.text.secondary} />
                        <Text style={styles.trustText}>Secure Checkout</Text>
                    </View>
                </View>

                {/* 3. Decision Assistant (Quiz) */}
                <TouchableOpacity
                    style={styles.quizCard}
                    onPress={() => setDecisionAssistantVisible(true)}
                    activeOpacity={0.9}
                >
                    <View style={styles.quizIconContainer}>
                        <Icon name="compass" size={24} color={theme.colors.primary} />
                    </View>
                    <View style={styles.quizContent}>
                        <Text style={styles.quizTitle}>Not sure where to go?</Text>
                        <Text style={styles.quizSubtitle}>Answer 3 questions and see your best matches first</Text>
                    </View>
                    <Icon name="chevron-right" size={20} color={theme.colors.text.tertiary} />
                </TouchableOpacity>

                {/* 4. Roteiros em Destaque */}
                <HomeItinerarySection
                    title="Featured Itineraries"
                    subtitle="Day-by-day plans written by people who made the trip."
                    itineraries={featuredItineraries}
                    onSeeAll={() => goToItineraries()}
                    onOpenItinerary={(id) => openItinerary(id, 'featured')}
                    fallback={newItineraries.length ? null :
                        loading ? (
                            <HomeLoading />
                        ) : error ? (
                            <ErrorState compact message={error} onRetry={reload} />
                        ) : (
                            <HomeEmptyState onPress={() => goToItineraries()} />
                        )
                    }
                />

                {/* 6a. Continue sua busca — só com histórico real + roteiros relacionados */}
                {!loading && (
                    <HomeItinerarySection
                        title="Continue your search"
                        subtitle="Itineraries you might like."
                        itineraries={continueSearchItems}
                        onSeeAll={() => goToItineraries()}
                        onOpenItinerary={(id) => openItinerary(id, 'continue_search')}
                    />
                )}

                {/* 6b. Experiencias inesqueciveis — só com roteiros que batem o score */}
                {!loading && (
                    <HomeItinerarySection
                        title="Unforgettable experiences"
                        subtitle="Experiences you'll never forget."
                        itineraries={unforgettableItems}
                        onSeeAll={() => goToItineraries({ sort: 'score' })}
                        onOpenItinerary={(id) => openItinerary(id, 'unforgettable')}
                    />
                )}

                {/* 7. Popular Destinations (Grid) — oculta se não houver destinos */}
                {!loading && popularDestinations.length > 0 && (
                    <View style={styles.section}>
                        <View style={styles.sectionHeader}>
                            <Text style={[styles.sectionTitle, { paddingLeft: 0 }, viewport >= 920 && desktopStyles.sectionTitle]}>Trending Destinations</Text>
                            <TouchableOpacity onPress={() => goToItineraries()}>
                                <Text style={styles.seeAllText}>See all</Text>
                            </TouchableOpacity>
                        </View>
                        <View style={styles.destinationsGrid}>
                            {popularDestinations.map((dest) => (
                                <TouchableOpacity
                                    key={dest.id}
                                    {...hover('card')}
                                    // Em % do espaço real: medir pela janela ignora a barra de rolagem e joga o último card para baixo.
                                    style={[styles.destinationCard, viewport >= 920 ? { flexBasis: popularDestinations.length > 4 ? '30%' : '22%', maxWidth: popularDestinations.length > 4 ? '33%' : '25%', height: 200 } : { flexBasis: '45%', maxWidth: '50%' }]}
                                    onPress={() => goToItineraries({ destination: dest.name })}
                                    activeOpacity={0.9}
                                >
                                    <View {...hoverZoom()} style={StyleSheet.absoluteFill}>
                                        <DestinationImageCarousel images={dest.images} />
                                    </View>
                                    <LinearGradient
                                        colors={['transparent', 'rgba(0,0,0,0.55)']}
                                        style={StyleSheet.absoluteFillObject}
                                    />
                                    <View style={styles.destinationNameContainer}>
                                        <Text style={styles.destinationName}>{dest.name}</Text>
                                        <Text style={styles.destinationCount}>{dest.count} {dest.count === 1 ? 'itinerary' : 'itineraries'}</Text>
                                    </View>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </View>
                )}

                {/* 7. Convite para virar roteirista */}
                <View style={{ marginTop: 20 }}>
                    <SellItinerariesCard />
                </View>

                {/* 8. Institutional Footer/Why Different */}
                <WhyDifferent />
                <Text style={styles.footerText}>Detailed plans from experts who've been there.</Text>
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


// POPULAR_DESTINATIONS removed — now derived dynamically from allItineraries in useMemo above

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
            <Text style={styles.homeStateText}>Itineraries will appear here once they receive real reviews from the community.</Text>
            <TouchableOpacity style={styles.homeStateButton} onPress={onPress} activeOpacity={0.85}>
                <Text style={styles.homeStateButtonText}>Explore itineraries</Text>
                <Icon name="chevron-right" size={16} color="#FFF" />
            </TouchableOpacity>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#fbfaf6',
    },
    scrollView: {
        flex: 1,
    },

    // Header Styles
    headerContainer: {
        overflow: 'hidden',
        borderBottomLeftRadius: 32,
        borderBottomRightRadius: 32,
        backgroundColor: theme.colors.secondary,
        paddingBottom: 24,
        ...theme.shadows.medium,
    },
    headerBackground: {
        position: 'absolute',
        top: 0, left: 0, right: 0, bottom: 0,
    },
    orbitalLine1: {
        position: 'absolute',
        width: width * 1.5,
        height: width * 1.5,
        borderRadius: width,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
        top: -width * 0.8,
        left: -width * 0.2,
    },
    orbitalLine2: {
        position: 'absolute',
        width: width * 1.2,
        height: width * 1.2,
        borderRadius: width,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.08)',
        top: -width * 0.5,
        right: -width * 0.4,
    },
    headerContent: {
        paddingHorizontal: 24,
        paddingTop: Platform.OS === 'android' ? 40 : 10,
    },
    headerTopRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 24,
    },
    brandText: {
        fontSize: 24,
        fontWeight: theme.typography.weights.heavy,
        color: '#FFFFFF',
        letterSpacing: -1,
    },
    brandSubText: {
        fontSize: 10,
        color: 'rgba(255,255,255,0.6)',
        letterSpacing: 2,
        textTransform: 'uppercase',
    },
    iconButton: {
        width: 40, height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(255,255,255,0.1)',
        alignItems: 'center',
        justifyContent: 'center',
    },


    // Trust Bar
    trustBar: {
        flexDirection: 'row',
        justifyContent: 'center',
        gap: 24,
        marginTop: 16,
        marginBottom: 24,
    },
    trustItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    trustText: {
        fontSize: 12,
        color: theme.colors.text.tertiary,
        fontWeight: '500',
    },

    // Quiz Card
    quizCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#e6f0eb',
        marginHorizontal: 20,
        borderRadius: 16,
        padding: 16,
        marginBottom: 32,
        borderWidth: 1,
        borderColor: theme.colors.borderLight,
    },
    quizIconContainer: {
        width: 40, height: 40,
        borderRadius: 10,
        backgroundColor: '#FFFFFF',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
    },
    quizContent: {
        flex: 1,
    },
    quizTitle: {
        fontSize: 15,
        fontWeight: '700',
        color: theme.colors.text.primary,
        marginBottom: 2,
    },
    quizSubtitle: {
        fontSize: 13,
        color: theme.colors.text.secondary,
    },

    // Sections
    section: {
        marginBottom: 40,
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-end',
        paddingHorizontal: 20,
        marginBottom: 8,
    },
    sectionTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: theme.colors.text.primary,
        letterSpacing: -0.5,
    },
    seeAllText: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.primary,
    },
    homeStateContainer: {
        marginHorizontal: 20,
        minHeight: 120,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.borderLight,
        backgroundColor: theme.colors.surfaceLight,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 18,
    },
    homeStateTitle: {
        marginTop: 10,
        fontSize: 15,
        fontWeight: '700',
        color: theme.colors.text.primary,
        textAlign: 'center',
    },
    homeStateText: {
        marginTop: 8,
        fontSize: 13,
        color: theme.colors.text.secondary,
        textAlign: 'center',
    },
    homeStateButton: {
        marginTop: 14,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        backgroundColor: theme.colors.primary,
        borderRadius: 10,
        paddingHorizontal: 14,
        paddingVertical: 9,
    },
    homeStateButtonText: {
        fontSize: 13,
        fontWeight: '700',
        color: '#FFFFFF',
    },

    // Premium Card
    card: {
        backgroundColor: '#FFFFFF',
        borderRadius: 16,
        marginHorizontal: 20,
        marginBottom: 24,
        ...theme.shadows.medium,
        borderWidth: 1,
        borderColor: theme.colors.borderLight,
    },

    // Hero Styles
    editorialBody: {width:'100%',maxWidth:1410,alignSelf:'center',paddingTop:32},
    footerText: {textAlign:'center',color:'#486366',fontFamily:'VamoSans',margin:20},
    heroContainer: {width:'100%',backgroundColor:'#11323b'},
    heroSafeArea: {width:'100%',maxWidth:1410,alignSelf:'center'},
    heroTopRow: {flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginHorizontal:20,
        paddingTop:Platform.OS==='android'?32:0,minHeight:80,borderBottomWidth:1,borderBottomColor:'#ffffff45'},
    brandLogo:{width:119,height:39},
    heroContent:{paddingHorizontal:20,paddingVertical:44},
    heroTitle:{fontFamily:'VamoDisplay',color:'#fff'},
    heroTagline:{fontFamily:'VamoSans',fontSize:17,color:'#f2f6f4',marginTop:16,marginBottom:26},
    heroSearchBar:{maxWidth:552,height:60,paddingLeft:20,paddingRight:8,backgroundColor:'#fff',borderRadius:32,
        flexDirection:'row',alignItems:'center',marginBottom:16},
    heroSearchPlaceholder:{flex:1,marginHorizontal:10,fontSize:16,color:'#43595d',fontFamily:'VamoSans'},
    heroFilterIcon:{height:44,width:44,backgroundColor:'#006e65',borderRadius:22,alignItems:'center',justifyContent:'center'},
    heroShortcutsGrid:{flexDirection:'row',flexWrap:'wrap',gap:9},
    heroShortcutCard:{flexDirection:'row',alignItems:'center',minHeight:42,borderRadius:24,borderWidth:1,
        borderColor:'#ffffff80',backgroundColor:'#08232c55',paddingHorizontal:14,gap:6},
    heroShortcutIconWrap:{alignItems:'center',justifyContent:'center'},
    heroPlaceRow:{flexDirection:'row',alignItems:'center',gap:10,marginTop:24},
    heroPlaceRowWide:{position:'absolute',right:20,bottom:44,maxWidth:'38%',marginTop:0},
    heroPlace:{flexDirection:'row',alignItems:'center',gap:7,minHeight:44,flexGrow:1,flexShrink:1,marginRight:10},
    heroPlaceText:{color:'#fff',fontFamily:'VamoSans',fontSize:14,flexShrink:1,textShadowColor:'#000',textShadowOffset:{width:0,height:1},textShadowRadius:5},
    heroArrow:{width:44,height:44,borderRadius:22,borderWidth:1,borderColor:'#ffffff77',backgroundColor:'#08232c55',alignItems:'center',justifyContent:'center'},
    heroShortcutText:{color:'#fff',fontFamily:'VamoSans',fontSize:13},
    cardImageContainer: {
        borderTopLeftRadius: 16,
        borderTopRightRadius: 16,
        overflow: 'hidden',
    },
    cardBadges: {
        position: 'absolute',
        top: 12, left: 12,
        flexDirection: 'row',
    },
    verifiedBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: theme.colors.primary,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 4,
        gap: 4,
    },
    verifiedText: {
        fontSize: 10,
        fontWeight: '700',
        color: '#FFFFFF',
        textTransform: 'uppercase',
    },
    favoriteButton: {
        position: 'absolute',
        top: 12, right: 12,
        width: 36, height: 36,
        borderRadius: 18,
        backgroundColor: '#FFFFFF',
        alignItems: 'center',
        justifyContent: 'center',
        ...theme.shadows.small,
    },
    cardContent: {
        padding: 16,
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 8,
    },
    cardTitle: {
        flex: 1,
        fontSize: 18,
        fontWeight: '700',
        color: theme.colors.text.primary,
        marginRight: 8,
        lineHeight: 24,
    },
    ratingContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: theme.colors.surfaceLight,
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4,
        gap: 4,
    },
    ratingText: {
        fontSize: 12,
        fontWeight: '700',
        color: theme.colors.text.primary,
    },
    reviewCount: {
        fontSize: 12,
        color: theme.colors.text.tertiary,
    },
    locationRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 16,
    },
    locationText: {
        fontSize: 13,
        color: theme.colors.text.secondary,
        marginLeft: 4,
    },
    dotSeparator: {
        marginHorizontal: 6,
        color: theme.colors.text.disabled,
    },
    durationText: {
        fontSize: 13,
        color: theme.colors.text.secondary,
    },
    featuresRow: {
        flexDirection: 'row',
        gap: 12,
        marginBottom: 20,
    },
    featureItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: theme.colors.surfaceLight,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6,
    },
    featureText: {
        fontSize: 12,
        color: theme.colors.text.secondary,
        fontWeight: '500',
    },
    cardFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderTopWidth: 1,
        borderTopColor: theme.colors.borderLight,
        paddingTop: 16,
    },
    priceLabel: {
        fontSize: 12,
        color: theme.colors.text.tertiary,
        marginBottom: 2,
    },
    priceValue: {
        fontSize: 20,
        fontWeight: '800',
        color: theme.colors.text.primary,
    },
    bookButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: theme.colors.primary,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 10,
        gap: 6,
        ...theme.shadows.button,
    },
    bookButtonText: {
        fontSize: 13,
        fontWeight: '700',
        color: '#FFFFFF',
    },

    // Itinerary Card
    itineraryCard: {
        width: 200,
        backgroundColor: '#FFFFFF',
        borderRadius: 12,
        ...theme.shadows.small,
        borderWidth: 1,
        borderColor: theme.colors.borderLight,
        overflow: 'hidden',
    },
    itineraryImage: {
        width: '100%',
        height: 120,
    },
    itineraryContent: {
        padding: 12,
    },
    itineraryTitle: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.text.primary,
        marginBottom: 4,
    },
    itineraryCreator: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        marginBottom: 8,
    },
    creatorName: {
        fontSize: 11,
        color: theme.colors.text.tertiary,
    },
    itineraryPrice: {
        fontSize: 14,
        fontWeight: '700',
        color: theme.colors.text.primary,
    },

    // Destinations
    destinationsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        paddingHorizontal: 20,
        gap: 12,
    },
    destinationCard: {
        flexGrow: 1,
        height: 140,
        borderRadius: 16,
        overflow: 'hidden',
        ...theme.shadows.small,
    },
    destinationImage: {
        width: '100%',
        height: '100%',
    },
    destinationNameContainer: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        paddingVertical: 14,
        paddingHorizontal: 12,
        alignItems: 'center',
    },
    destinationName: {
        color: '#FFFFFF',
        fontSize: 15,
        fontWeight: '800',
        textAlign: 'center',
    },
    destinationCount: {
        fontSize: 11,
        color: 'rgba(255,255,255,0.8)',
        fontWeight: '500',
        marginTop: 2,
    }
});
