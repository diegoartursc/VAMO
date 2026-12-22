import React, { useState, useEffect } from 'react';
import { Platform, Text } from 'react-native';
import { Checkout, Summary } from '../../src/components/v6/Checkout';
import { Loading, Box, Split, Btn, LinkRow, P, H3, T, Small, Blank, Field } from '../../src/components/v6';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { getItineraryById, createCheckoutSession } from '../../src/services/api';
import { useAuth } from '../../src/contexts/AuthContext';
import { useCart } from '../../src/hooks/useCart';
import { formatMoney } from '@vamo/shared/itinerary';
import { openStripePageInApp, stripeReturnTarget } from '../../src/utils/nativeAppReturn';

const getParam = (value: string | string[] | undefined): string => {
    if (Array.isArray(value)) return value[0] || '';
    return value || '';
};

const formatPrice = (value: number, currency?: string | null) => (value > 0 ? formatMoney(value, currency || undefined) : 'Free');

export default function ItineraryPaymentScreen() {
    const router = useRouter();
    const { user, accessToken, isAuthenticated, isLoading: authLoading } = useAuth();
    const { removeFromCart } = useCart();
    const params = useLocalSearchParams();
    const itineraryId = getParam(params.itineraryId as string | string[] | undefined);
    const receivedPrice = getParam(params.price as string | string[] | undefined);
    const source = getParam(params.source as string | string[] | undefined);

    const [itinerary, setItinerary] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);

    useEffect(() => {
        if (authLoading) return;
        if (!isAuthenticated) {
            router.replace({
                pathname: '/login' as any,
                params: {
                    next: '/checkout/itinerary-payment',
                    ...(itineraryId ? { itineraryId } : {}),
                    ...(receivedPrice ? { price: receivedPrice } : {}),
                    ...(source ? { source } : {}),
                },
            });
        }
    }, [authLoading, isAuthenticated, itineraryId, receivedPrice, source, router]);

    useEffect(() => {
        let mounted = true;

        const loadItinerary = async () => {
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
                console.error('Error loading payment itinerary:', error);
                if (!mounted) return;
                setItinerary(null);
                setLoadError("We couldn't load the payment.");
            } finally {
                if (mounted) setLoading(false);
            }
        };

        loadItinerary();
        return () => {
            mounted = false;
        };
    }, [itineraryId]);

    const [processing, setProcessing] = useState(false);
    const [paymentError, setPaymentError] = useState<string | null>(null);
    const routePrice = Number(receivedPrice);
    const itineraryPrice = Number(itinerary?.price);
    const paymentAmount =
        Number.isFinite(itineraryPrice) && itineraryPrice >= 0
            ? itineraryPrice
            : Number.isFinite(routePrice) && routePrice >= 0
              ? routePrice
              : 0;
    const handleConfirmPayment = async () => {
        if (processing) return;
        if (!itineraryId || !itinerary) {
            setPaymentError("We couldn't identify the itinerary for this purchase.");
            return;
        }
        setProcessing(true);
        setPaymentError(null);
        try {
            console.log('[checkout] criando sessão Stripe', { itineraryId });
            // Sem meio de pagamento local: quem apresenta e decide os meios
            // (cartão e wallets elegíveis) é o Checkout hospedado da Stripe.
            const result = await createCheckoutSession(itineraryId, { source, returnTo: stripeReturnTarget }, accessToken);

            // Grátis ou já comprado: backend liberou direto, sem cobrança.
            if (result.alreadyPurchased || result.freePurchase) {
                if (source === 'cart') {
                    await removeFromCart(itineraryId);
                }
                router.replace(('/purchased-itinerary/' + itineraryId) as any);
                return;
            }

            if (!result.url) {
                throw new Error("We couldn't start the payment. Please try again.");
            }

            // Redireciona para o checkout hospedado do Stripe. Ao concluir,
            // o Stripe volta para /checkout/itinerary-confirm, que confirma o
            // pagamento no backend e libera o roteiro.
            console.log('[checkout] redirecionando para Stripe', result.sessionId);
            if (Platform.OS === 'web') {
                window.location.assign(result.url);
                // Mantém o spinner ativo enquanto o navegador troca de página.
                return;
            }
            // App nativo: a Stripe abre numa aba presa ao app e volta por
            // vamo://checkout/itinerary-confirm (ver utils/nativeAppReturn).
            const returned = await openStripePageInApp(result.url, 'checkout/itinerary-confirm');
            setProcessing(false);
            if (returned) {
                const query = returned.split('?')[1] || '';
                const params = Object.fromEntries(new URLSearchParams(query).entries());
                router.replace({ pathname: '/checkout/itinerary-confirm' as any, params });
            } else {
                router.replace({
                    pathname: '/checkout/itinerary-confirm',
                    params: { itineraryId, source, session_id: result.sessionId, closed: 'true' },
                });
            }
        } catch (err: any) {
            const msg = err?.message || "We couldn't complete the purchase right now. Please try again.";
            console.warn('[checkout] erro:', msg);
            setPaymentError(msg);
            setProcessing(false);
        }
    };

    return (
        <Checkout step={1}>
            {authLoading || loading || !isAuthenticated ? (
                <Loading label="Loading payment…" />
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
                            <H3 first>{paymentAmount > 0 ? 'Secure payment' : 'Review the details'}</H3>
                            {paymentAmount > 0 && <P>You'll be redirected to Stripe to complete your payment.</P>}
                            <LinkRow title={user?.name} sub={user?.email} right="Contact" onPress={() => router.back()} />
                            <Small>
                                By continuing, you agree to the <T onPress={() => router.push('/legal/terms')}>Terms of Use</T> and{' '}
                                <T onPress={() => router.push('/legal/refunds')}>Refund Policy</T>.
                            </Small>
                            {!!paymentError && <Text accessibilityRole="alert">{paymentError}</Text>}
                            <Btn
                                disabled={processing}
                                label={
                                    processing
                                        ? 'Processing...'
                                        : paymentAmount > 0
                                          ? `Pay ${formatPrice(paymentAmount, itinerary?.currency)}`
                                          : 'Claim for free'
                                }
                                onPress={handleConfirmPayment}
                            />
                        </Box>
                    }
                    right={<Summary trip={itinerary} total={formatPrice(paymentAmount, itinerary?.currency)} />}
                />
            )}
        </Checkout>
    );
}
