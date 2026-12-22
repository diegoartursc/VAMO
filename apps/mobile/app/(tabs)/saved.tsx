/**
 * VAMO Mobile — Aba "Favoritos"
 * Busca os roteiros favoritados na API real pelo ID salvo em AsyncStorage.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useFavorites } from '../../src/hooks/useFavorites';
import { ApiError, getItineraryByIdStrict } from '../../src/services/api';
import { ItineraryGrid } from '../../src/components/cards/ItineraryCard';
import { Blank, C, ListHead, Loading, Page, TrustLine } from '../../src/components/v6';

// ─── Tipo mínimo que usamos para exibir o card ─────────────
interface FavItem {
    id: string;
    title: string;
    destination: string;
    country: string;
    price: number;
    currency?: string;
    duration: number;
    rating: number;
    reviewCount: number;
    images: string[];
    creator?: { name: string; avatar?: string | null };
}

type FavoriteFetchResult =
    | { status: 'available'; item: FavItem }
    | { status: 'unavailable' };

// ─── Busca um roteiro pelo id ───────────────────────────────
async function fetchItinerary(id: string): Promise<FavoriteFetchResult> {
    try {
        const data = await getItineraryByIdStrict(id);
        return { status: 'available', item: { ...data, rating: data.rating ?? 0 } };
    } catch (error) {
        // 404 = roteiro removido/despublicado (estado esperado do card);
        // rede/5xx continuam estourando para o loadError da tela.
        if (error instanceof ApiError && error.status === 404) return { status: 'unavailable' };
        throw error;
    }
}

// ─── Main screen ───────────────────────────────────────────
export default function SavedScreen() {
    const router = useRouter();
    const { favorites, removeFavorite, isLoading: favsLoading } = useFavorites();

    const [items, setItems] = useState<FavItem[]>([]);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    // Carrega dados reais dos roteiros favoritados. IDs que voltarem 404
    // (roteiro pausado/arquivado/removido) são removidos silenciosamente do
    // favorito — local + backend — sem erro, sem banner, sem contagem
    // residual. Falha de rede/5xx (Promise.all rejeitando) NUNCA apaga
    // favoritos — só mostra o loadError de tentar novamente.
    const loadItems = useCallback(async (isRefresh = false) => {
        if (!isRefresh) setLoading(true);
        setLoadError(null);
        if (favorites.length === 0) {
            setItems([]);
            setLoading(false);
            setRefreshing(false);
            return;
        }
        try {
            const results = await Promise.all(
                favorites.map(async (id) => ({ id, result: await fetchItinerary(id) })),
            );
            const loadedItems = results
                .filter((r): r is { id: string; result: { status: 'available'; item: FavItem } } => r.result.status === 'available')
                .map((r) => r.result.item);
            const staleIds = results
                .filter((r) => r.result.status === 'unavailable')
                .map((r) => r.id);

            setItems(loadedItems);
            staleIds.forEach((id) => { removeFavorite(id).catch(() => {}); });
        } catch {
            setItems([]);
            setLoadError('We couldn\'t load your favorites right now.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [favorites, removeFavorite]);

    // Re-busca sempre que favorites mudar (add/remove) ou na montagem
    useEffect(() => {
        if (!favsLoading) loadItems();
    }, [favorites, favsLoading]);

    const onRefresh = useCallback(() => {
        setRefreshing(true);
        loadItems(true);
    }, [loadItems]);

    const explore = () => router.push('/itineraries');

    return (
        <Page
            crumb={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.green} />}
        >
            <ListHead title="Favorites" action="Explore all" onPress={explore} />
            {loading ? (
                <Loading label="Loading favorites..." />
            ) : loadError ? (
                <Blank icon="Heart" title="Couldn't load favorites" text={loadError} action="Try again" onPress={() => loadItems()} />
            ) : items.length === 0 ? (
                <Blank
                    icon="Heart"
                    title="Keep your favorite trips here"
                    text="Tap the heart on any guide to save it."
                    action="Explore all trips"
                    onPress={explore}
                />
            ) : (
                <ItineraryGrid itineraries={items} onOpen={(id) => router.push(`/itinerary/${id}`)} />
            )}
            <View style={{ marginTop: 24 }}><TrustLine /></View>
        </Page>
    );
}
