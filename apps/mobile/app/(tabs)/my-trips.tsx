import React, { useCallback, useEffect, useState } from 'react';
import { Image, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { BASE_CURRENCY, formatMoney } from '@vamo/shared/itinerary';
import { getMyTrips } from '../../src/services/api';
import { useAuth } from '../../src/contexts/AuthContext';
import { loadJournal } from '../../src/utils/tripJournal';
import { Blank, Box, Btn, C, DISPLAY, H3, Head, Ic, LinkRow, Loading, P, Page, Small, Split, T, useV6 } from '../../src/components/v6';

const PLACEHOLDER_IMAGE =
    'https://images.unsplash.com/photo-1488646953014-85cb44e25828?q=80&w=900&auto=format&fit=crop';

interface PurchasedItineraryItem {
    id: string;
    title: string;
    destination: string;
    country: string;
    image: string;
    purchaseDate: string;
    creatorName: string;
    creatorAvatar: string;
    price: number;
    currency: string;
    duration?: number;
}

function formatDate(dateString: string): string {
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return 'Date unavailable';
    return date.toLocaleDateString('en-US', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
}

function normalizePurchasedItineraries(value: unknown): PurchasedItineraryItem[] {
    if (!Array.isArray(value)) return [];

    const seen = new Set<string>();
    return value.flatMap((item: any) => {
        const id = typeof item?.id === 'string' ? item.id.trim() : '';
        if (!id || seen.has(id)) return [];
        seen.add(id);

        return [{
            id,
            title: item?.title || 'Digital itinerary',
            destination: item?.destination || 'Destination to be confirmed',
            country: item?.country || '',
            image: typeof item?.image === 'string' && item.image.trim() ? item.image : PLACEHOLDER_IMAGE,
            purchaseDate: item?.purchaseDate || new Date().toISOString(),
            creatorName: item?.creatorName || 'VAMO Creator',
            creatorAvatar: item?.creatorAvatar || '',
            price: Number.isFinite(Number(item?.price)) ? Number(item.price) : 0,
            currency: item?.currency || BASE_CURRENCY,
            duration: Number.isFinite(Number(item?.duration)) ? Number(item.duration) : undefined,
        }];
    });
}

/** .volume: um roteiro da estante. */
function Volume({ trip, travelerId }: { trip: PurchasedItineraryItem; travelerId?: string | null }) {
    const router = useRouter();
    const { mobile } = useV6();
    const [imageFailed, setImageFailed] = useState(false);
    const [resume, setResume] = useState('Open itinerary');

    useEffect(() => {
        if (!travelerId) return;
        loadJournal(travelerId, trip.id).then((journal) => {
            if (journal) setResume(`Resume · Day ${journal.day + 1}`);
        });
    }, [travelerId, trip.id]);

    const days = trip.duration && trip.duration > 0 ? `${trip.duration} ${trip.duration === 1 ? 'day' : 'days'}` : null;
    return (
        <TouchableOpacity
            style={styles.volume}
            onPress={() => router.push(`/purchased-itinerary/${trip.id}`)}
            accessibilityRole="link"
            accessibilityLabel={`Open ${trip.title}`}
        >
            <Image
                source={{ uri: imageFailed ? PLACEHOLDER_IMAGE : trip.image }}
                style={[styles.cover, { height: mobile ? 118 : 142 }]}
                onError={() => setImageFailed(true)}
            />
            <View style={{ flex: 1, minWidth: 0 }}>
                <Small>{[trip.country, days].filter(Boolean).join(' · ')}</Small>
                <Text style={[styles.place, { fontSize: mobile ? 28 : 34 }]}>{trip.destination}</Text>
                <T style={{ fontSize: 14, color: C.green }}>{resume}</T>
                <Small>{trip.title}</Small>
                <Small>
                    By {trip.creatorName} · {formatDate(trip.purchaseDate)} · {trip.price > 0 ? formatMoney(trip.price, trip.currency) : 'Free'}
                </Small>
            </View>
            <Ic name="ArrowRight" />
        </TouchableOpacity>
    );
}

export default function MyTripsScreen() {
    const router = useRouter();
    const { user, accessToken, isAuthenticated, isLoading: authLoading } = useAuth();
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [itineraries, setItineraries] = useState<PurchasedItineraryItem[]>([]);

    const loadPurchasedItineraries = useCallback((isRefresh = false) => {
        if (authLoading) return;
        if (!isAuthenticated) {
            setItineraries([]);
            setLoadError(null);
            setLoading(false);
            setRefreshing(false);
            return;
        }
        let mounted = true;
        if (!isRefresh) setLoading(true);
        setLoadError(null);
        getMyTrips(accessToken)
            .then((result) => {
                if (mounted) {
                    setItineraries(normalizePurchasedItineraries(result.purchasedItineraries));
                    setLoading(false);
                    setRefreshing(false);
                }
            })
            .catch((error) => {
                if (!mounted) return;
                console.warn('Error loading purchased itineraries:', error);
                setItineraries([]);
                setLoadError('Your purchases couldn\'t be loaded. Check your connection and try again.');
                setLoading(false);
                setRefreshing(false);
            });
        return () => { mounted = false; };
    }, [accessToken, isAuthenticated, authLoading]);

    useEffect(() => {
        const cleanup = loadPurchasedItineraries(false);
        return cleanup;
    }, [loadPurchasedItineraries]);

    const onRefresh = useCallback(() => {
        setRefreshing(true);
        loadPurchasedItineraries(true);
    }, [loadPurchasedItineraries]);

    const showLoading = authLoading || loading;

    return (
        <Page
            fallback="/"
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.green} />}
        >
            <Head title="My itineraries" eyebrow="Your library" />
            {showLoading ? (
                <Loading label="Loading your itineraries..." />
            ) : !isAuthenticated ? (
                <Box>
                    <H3 first>Your itineraries are waiting</H3>
                    <P>Sign in to see every itinerary you've purchased and access the full content.</P>
                    <Btn label="Sign in" onPress={() => router.push('/login')} />
                    <LinkRow title="Create a free account" onPress={() => router.push('/register')} last />
                </Box>
            ) : loadError ? (
                <Blank icon="BookOpen" title="Couldn't load" text={loadError} action="Try again" onPress={() => loadPurchasedItineraries(false)} />
            ) : (
                <Split
                    left={itineraries.length > 0
                        ? itineraries.map((trip) => <Volume key={trip.id} trip={trip} travelerId={user?.travelerId} />)
                        : (
                            <Box>
                                <H3 first>Plan your first trip</H3>
                                <P>Your purchases will appear here.</P>
                                <Btn label="Find a guide" onPress={() => router.push('/itineraries')} />
                            </Box>
                        )}
                    right={(
                        <Box>
                            <LinkRow title="My reviews" onPress={() => router.push('/my-reviews')} />
                            <LinkRow title="My questions" onPress={() => router.push('/my-questions')} last />
                        </Box>
                    )}
                />
            )}
        </Page>
    );
}

const styles = StyleSheet.create({
    volume: {
        flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14,
        borderBottomWidth: 1, borderBottomColor: C.line,
    },
    cover: { width: '29%', borderRadius: 12, backgroundColor: '#ceddd7' },
    place: { fontFamily: DISPLAY, color: C.ink, marginVertical: 4 },
});
