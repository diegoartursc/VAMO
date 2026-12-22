import {
    Page,
    Head,
    H3,
    Box,
    Btn,
    LinkRow,
    Fold,
    Blank,
    P,
    Small,
    Loading,
    Field,
    Actions,
    Ic,
    C,
    Perk,
    Split,
} from '../src/components/v6';
import React, { useCallback, useEffect, useState } from 'react';
import { View, Image, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { getMyReviews, getMyTrips, type PurchasedTripSummary } from '../src/services/api';
import { useAuth } from '../src/contexts/AuthContext';

type MyReview = Awaited<ReturnType<typeof getMyReviews>>['reviews'][number];

export default function MyReviewsScreen() {
    const router = useRouter();

    const { accessToken, isLoading } = useAuth();
    const [owned, setOwned] = useState<PurchasedTripSummary[]>([]);
    const [reviews, setReviews] = useState<MyReview[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);

    const load = useCallback(() => {
        if (!accessToken) return;
        setLoading(true);
        setLoadError(null);
        getMyReviews(accessToken)
            .then((data) => setReviews(data.reviews))
            .catch((err: unknown) => {
                setReviews([]);
                setLoadError(err instanceof Error ? err.message : "We couldn't load your reviews.");
            })
            .finally(() => setLoading(false));
    }, [accessToken]);

    useEffect(() => {
        let active = true;
        setOwned([]);
        if (accessToken) getMyTrips(accessToken)
            .then(data => { if (active) setOwned(data.purchasedItineraries); })
            .catch(() => {});
        return () => { active = false; };
    }, [accessToken]);

    useEffect(() => {
        load();
    }, [load]);

    return (
        <Page fallback="/profile">
            <Head
                title="My reviews"
                eyebrow={reviews.length + ' published ' + (reviews.length === 1 ? 'review' : 'reviews')}
            />
            {isLoading ? (
                <Loading label="Loading your reviews…" />
            ) : !accessToken ? (
                <Blank
                    icon="LockKeyhole"
                    title="Sign in"
                    text="View your published reviews."
                    action="Sign in"
                    onPress={() => router.push({ pathname: '/login', params: { next: '/my-reviews' } })}
                />
            ) : loading ? (
                <Loading label="Loading your reviews…" />
            ) : loadError ? (
                <Blank icon="Star" title="Reviews unavailable" text={loadError} action="Try again" onPress={load} />
            ) : (
                <Box>
                    {!reviews.length && <P>Review a guide from your library.</P>}
                    {reviews.map((r) => (
                        <View key={r.id} style={{ marginBottom: 22 }}>
                            {r.itinerary && (
                                <LinkRow
                                    title={r.itinerary.title}
                                    image={r.itinerary.image}
                                    sub={[r.itinerary.destination, r.itinerary.country].filter(Boolean).join(', ')}
                                    onPress={() => router.push(('/itinerary/' + r.itinerary!.id) as any)}
                                />
                            )}
                            <Actions>
                                {[1, 2, 3, 4, 5].map((n) => (
                                    <Ic key={n} name="Star" color={C.green} fill={n <= r.rating ? C.green : 'none'} />
                                ))}
                                <Small>{r.date}</Small>
                            </Actions>
                            <P>{r.comment}</P>
                            {!!r.photos?.length && (
                                <ScrollView horizontal>
                                    {r.photos.map((uri, i) => (
                                        <Image
                                            key={i}
                                            source={{ uri }}
                                            style={{ width: 112, height: 98, marginRight: 8, borderRadius: 10 }}
                                        />
                                    ))}
                                </ScrollView>
                            )}
                            {r.itinerary && (
                                <Btn
                                    soft
                                    label="Edit review"
                                    onPress={() =>
                                        router.push({
                                            pathname: '/write-review',
                                            params: { itineraryId: r.itinerary!.id },
                                        })
                                    }
                                />
                            )}
                        </View>
                    ))}
                    {owned.filter(trip => !reviews.some(r => r.itinerary?.id === trip.id)).map(trip => (
                        <LinkRow key={trip.id} title={trip.title} image={trip.image}
                            sub={trip.duration + ' days · ' + trip.country} right="Write review"
                            onPress={() => router.push({ pathname: '/write-review', params: { itineraryId: trip.id } })} />
                    ))}
                    <Btn label="My itineraries" onPress={() => router.push('/my-trips')} />
                </Box>
            )}
        </Page>
    );
}
