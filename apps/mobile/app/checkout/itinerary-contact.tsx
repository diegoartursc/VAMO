import React, { useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import { Checkout, Summary } from '../../src/components/v6/Checkout';
import { Loading, Box, Split, Btn, LinkRow, P, H3, T, Small, Blank, Field } from '../../src/components/v6';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { getItineraryById } from '../../src/services/api';
import { useAuth } from '../../src/contexts/AuthContext';
import { formatMoney } from '@vamo/shared/itinerary';

export default function ItineraryContactScreen() {
    const router = useRouter();
    const { user, isAuthenticated, isLoading: authLoading } = useAuth();

    const params = useLocalSearchParams<{ itineraryId: string; price: string; source?: string }>();
    const itineraryId = Array.isArray(params.itineraryId) ? params.itineraryId[0] : params.itineraryId;
    const receivedPrice = Array.isArray(params.price) ? params.price[0] : params.price;
    const source = Array.isArray(params.source) ? params.source[0] : params.source;

    // ─── Auth gate: usuário precisa estar logado para comprar ──────
    useEffect(() => {
        if (authLoading) return;
        if (!isAuthenticated) {
            router.replace({
                pathname: '/login' as any,
                params: {
                    next: '/checkout/itinerary-contact',
                    ...(itineraryId ? { itineraryId } : {}),
                    ...(receivedPrice ? { price: receivedPrice } : {}),
                    ...(source === 'cart' ? { source } : {}),
                },
            });
        }
    }, [authLoading, isAuthenticated, itineraryId, receivedPrice, router, source]);

    // ─── Carregamento do roteiro ───────────────────────────────────
    const [itinerary, setItinerary] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);

    useEffect(() => {
        let mounted = true;
        const load = async () => {
            if (!itineraryId) {
                setLoadError('Invalid itinerary.');
                setLoading(false);
                return;
            }
            setLoading(true);
            setLoadError(null);
            try {
                const data = await getItineraryById(itineraryId);
                if (!mounted) return;
                if (!data) {
                    setItinerary(null);
                    setLoadError('Itinerary not found or unavailable.');
                    return;
                }
                setItinerary(data);
            } catch (error) {
                console.error('Error loading checkout itinerary:', error);
                if (!mounted) return;
                setItinerary(null);
                setLoadError("We couldn't load the purchase summary.");
            } finally {
                if (mounted) setLoading(false);
            }
        };
        load();
        return () => {
            mounted = false;
        };
    }, [itineraryId]);

    const itineraryPrice = Number(itinerary?.price);
    const routePrice = Number(receivedPrice);
    const checkoutPrice =
        Number.isFinite(itineraryPrice) && itineraryPrice >= 0
            ? itineraryPrice
            : Number.isFinite(routePrice) && routePrice >= 0
              ? routePrice
              : 0;

    const formattedPrice = checkoutPrice > 0 ? formatMoney(checkoutPrice, itinerary?.currency || undefined) : 'Free';

    return (
        <Checkout step={0}>
            {authLoading || loading || !isAuthenticated ? (
                <Loading label="Loading itinerary…" />
            ) : loadError || !itinerary ? (
                <Blank
                    icon="BookOpen"
                    title="Itinerary unavailable"
                    text={loadError || 'Invalid itinerary.'}
                    action="Browse itineraries"
                    onPress={() => router.replace('/itineraries')}
                />
            ) : (
                <Split
                    left={
                        <Box>
                            <Field label="Full name" value={user?.name || ''} editable={false} />
                            <Field label="Email" value={user?.email || ''} editable={false} />
                            {!!user?.phone && <Field label="Phone" value={user.phone} editable={false} />}
                            <P>Your itinerary will be saved to this account. Checkout uses your account email.</P>
                            <LinkRow title="Account details" onPress={() => router.push('/account/personal-data')} />
                            <Btn
                                label="Continue"
                                onPress={() =>
                                    router.push({
                                        pathname: '/checkout/itinerary-payment',
                                        params: { itineraryId, ...(source ? { source } : {}) },
                                    })
                                }
                            />
                        </Box>
                    }
                    right={<Summary trip={itinerary} total={formattedPrice} />}
                />
            )}
        </Checkout>
    );
}
