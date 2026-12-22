import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { RecommendedCreatorsSection } from '../../src/components/creator/RecommendedCreatorsSection';
import { CREATOR_REPUTATION_LEVELS } from '../../src/gamification';
import { SearchModal } from '../../src/components/search/SearchModal';
import { useSearch } from '../../src/hooks/useSearch';
import { SellItinerariesCard } from '../../src/components/home/SellItinerariesCard';
import { parseQuizAnswers, sortByQuiz } from '../../src/utils/quizMatch';
import { ItineraryGrid } from '../../src/components/cards/ItineraryCard';
import { Blank, C, H3, Ic, ListHead, Loading, Page, SANS, Small, TrustLine, useV6, type V6Icon } from '../../src/components/v6';
import { CATEGORIES } from '../../src/constants/categories';
import { DEFAULT_DURATION_PRESET, getDurationRange } from '../../src/constants/durationPresets';
import { isPublicItinerary } from '../../src/utils/searchUtils';

// Critérios de ORDENAÇÃO (não filtro). Cada opção apenas reorganiza a
// lista — nunca esconde resultados. "relevance" é o estado padrão.
const SORT_OPTIONS: { key: string; label: string }[] = [
    { key: 'relevance', label: 'Most relevant' },
    { key: 'popular',   label: 'Most popular' },
    { key: 'sales',     label: 'Best sellers' },
    { key: 'rating',    label: 'Top rated' },
    { key: 'newest',    label: 'What\'s new' },
    { key: 'price_asc', label: 'Lowest price' },
    { key: 'price_desc',label: 'Highest price' },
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

/** Ícone de linha de cada nível de reputação, na ordem de CREATOR_REPUTATION_LEVELS. */
const LEVEL_ICONS: V6Icon[] = ['UserRound', 'ShieldCheck', 'Star', 'Compass', 'BadgeCheck'];

export default function ItinerariesScreen() {
    const router = useRouter();
    const {
        sort: sortParam,
        category: categoryParam,
        intent: intentParam,
        destination: destinationParam,
        quiz: quizParam,
        run: quizRun,
    } = useLocalSearchParams<{
        sort?: string;
        category?: string;
        intent?: string;
        destination?: string;
        quiz?: string;
        /** Muda a cada quiz terminado, mesmo com respostas iguais às anteriores. */
        run?: string;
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

    const quizAnswers = useMemo(() => parseQuizAnswers(quizParam), [quizParam]);
    const showingQuiz = quizAnswers.length > 0 && activeSort === DEFAULT_SORT && !hasActiveFilters;

    const itinerariesToShow = useMemo(() => {
        const base = hasActiveFilters ? filteredItineraries : allItineraries;
        const sorted = sortItineraries(base.filter(isPublicItinerary), activeSort);
        // Respostas do quiz valem enquanto a pessoa não escolher outra ordenação.
        return activeSort === DEFAULT_SORT ? sortByQuiz(sorted, quizAnswers) : sorted;
    }, [activeSort, hasActiveFilters, filteredItineraries, allItineraries, quizAnswers]);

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

    // Cada quiz começa do zero: filtros de uma busca anterior esconderiam roteiros.
    useEffect(() => {
        if (quizParam) handleClearAllFilters();
    }, [quizParam, quizRun]);

    const activeCategoryLabel = useMemo(() => {
        if (selectedCategories.length === 0) return undefined;
        const labels = selectedCategories
            .map(category => CATEGORIES.find(cat => cat.id === category)?.label)
            .filter(Boolean);
        if (labels.length <= 2) return labels.join(' or ');
        return `${labels.slice(0, 2).join(' or ')} +${labels.length - 2}`;
    }, [selectedCategories]);

    // Título reflete apenas filtros reais, nunca a ordenação.
    const title = showingQuiz
        ? 'Your best matches'
        : filters.destination
        ? `Results for “${filters.destination}”`
        : activeCategoryLabel
        ? `${activeCategoryLabel} itineraries`
        : hasActiveFilters
        ? 'Itineraries found'
        : 'All itineraries';

    const { pad } = useV6();

    return (
        <View style={styles.container}>
            <Page
                crumb={false}
                overlay={(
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
                )}
            >
                <ListHead
                    title={title}
                    action={hasActiveFilters ? 'Clear filters' : 'Back to search'}
                    icon={hasActiveFilters ? 'X' : 'ArrowLeft'}
                    iconFirst
                    onPress={hasActiveFilters ? handleClearAllFilters : () => router.push('/')}
                />

                {/* Ordenação só reorganiza; "Filters" abre a busca com destino, duração e categorias. */}
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={{ marginHorizontal: -pad, marginBottom: 22 }}
                    contentContainerStyle={{ gap: 7, paddingHorizontal: pad }}
                >
                    <Pill label="Filters" icon onPress={() => setSearchModalVisible(true)} />
                    {SORT_OPTIONS.map((option) => (
                        <Pill
                            key={option.key}
                            label={option.label}
                            selected={activeSort === option.key}
                            onPress={() => setActiveSort(option.key)}
                        />
                    ))}
                </ScrollView>

                {loading ? (
                    <Loading label="Loading itineraries..." />
                ) : error ? (
                    <Blank icon="Search" title="Couldn't load itineraries" text={error} action="Try again" onPress={reload} />
                ) : itinerariesToShow.length === 0 ? (
                    <Blank
                        icon="Search"
                        title="No trips found"
                        text={hasActiveFilters ? 'Try another destination or change the filters.' : 'New itineraries will be published here soon.'}
                        action={hasActiveFilters ? 'Clear filters' : undefined}
                        onPress={handleClearAllFilters}
                    />
                ) : (
                    <ItineraryGrid itineraries={itinerariesToShow} onOpen={(id) => router.push(`/itinerary/${id}`)} />
                )}

                <View style={{ marginTop: 34, marginHorizontal: -16 }}>
                    <RecommendedCreatorsSection
                        destination={filters.destination || undefined}
                        categories={selectedCategories.length ? selectedCategories : undefined}
                        hasResults={itinerariesToShow.length > 0}
                        hasActiveFilters={hasActiveFilters}
                        onOpenCreator={(creatorId) => router.push(`/creator/${creatorId}`)}
                        onOpenItinerary={(itineraryId) => router.push(`/itinerary/${itineraryId}`)}
                    />
                </View>

                {/* Níveis de reputação: textos vêm de CREATOR_REPUTATION_LEVELS (fonte única). */}
                <H3>Creator Reputation</H3>
                <Small>What each level on an itinerary and creator profile means.</Small>
                <View style={{ marginTop: 10 }}>
                    {CREATOR_REPUTATION_LEVELS.map((level, index) => (
                        <View key={level.level} style={styles.level} accessibilityRole="text">
                            <Ic name={LEVEL_ICONS[index] ?? 'BadgeCheck'} color={C.green} />
                            <View style={{ flex: 1 }}>
                                <Text style={styles.levelName}>
                                    {index + 1}. {level.label}{level.manualOnly ? ' · VAMO Selection' : ''}
                                </Text>
                                <Text style={styles.levelText}>{level.description}</Text>
                                <Text style={[styles.levelText, { color: C.muted }]}>{level.criteriaSummary}</Text>
                            </View>
                        </View>
                    ))}
                </View>

                <View style={{ marginTop: 34, marginBottom: 34 }}>
                    <SellItinerariesCard />
                </View>
                <TrustLine />
            </Page>
        </View>
    );
}

function Pill({ label, selected, icon, onPress }: { label: string; selected?: boolean; icon?: boolean; onPress: () => void }) {
    return (
        <TouchableOpacity
            style={[styles.pill, selected && { backgroundColor: C.chosen, borderColor: C.green }]}
            onPress={onPress}
            accessibilityRole="button"
            accessibilityState={{ selected: !!selected }}
        >
            {icon && <Ic name="SlidersHorizontal" size={16} />}
            <Text style={styles.pillText}>{label}</Text>
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: C.paper },
    pill: {
        flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 40, paddingHorizontal: 14,
        borderRadius: 32, borderWidth: 1, borderColor: C.line, backgroundColor: '#fff',
    },
    pillText: { fontFamily: SANS, fontSize: 13, color: C.ink },
    level: { flexDirection: 'row', gap: 14, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: C.line },
    levelName: { fontFamily: SANS, fontSize: 14, fontWeight: '600', color: C.ink },
    levelText: { fontFamily: SANS, fontSize: 13, lineHeight: 20, color: C.body, marginTop: 2 },
});
