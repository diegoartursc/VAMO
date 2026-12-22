import React, { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { Checkout, Summary } from '../../src/components/v6/Checkout';
import { Loading, Box, Split, Btn, LinkRow, P, H3, T, Small, Blank, Field } from '../../src/components/v6';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { getCheckoutSessionStatus } from '../../src/services/api';
import { useAuth } from '../../src/contexts/AuthContext';
import { useCart } from '../../src/hooks/useCart';
import { nativeReturnUrlFromWeb } from '../../src/utils/nativeAppReturn';
import { ReturnToAppScreen } from '../../src/components/common/ReturnToAppScreen';

const getParam = (value: string | string[] | undefined): string => {
    if (Array.isArray(value)) return value[0] || '';
    return value || '';
};

// O Stripe pode redirecionar de volta uma fração de segundo antes do
// pagamento constar como "paid" — tentamos algumas vezes antes de desistir.
const MAX_ATTEMPTS = 5;
const RETRY_DELAY_MS = 1500;

type ConfirmState = 'checking' | 'canceled' | 'pending' | 'error';

export default function ItineraryConfirmScreen() {
    // Compra começou no app Android/iOS: o site só devolve a pessoa para o app,
    // que confirma o pagamento com a própria sessão (ver utils/nativeAppReturn).
    const [appUrl] = useState(nativeReturnUrlFromWeb);
    if (appUrl) return <ReturnToAppScreen appUrl={appUrl} />;
    return <ItineraryConfirmContent />;
}

function ItineraryConfirmContent() {
    const router = useRouter();
    const { accessToken, isAuthenticated, isLoading: authLoading } = useAuth();
    const { removeFromCart } = useCart();
    const params = useLocalSearchParams();
    const sessionId = getParam(params.session_id as string | string[] | undefined);
    const itineraryId = getParam(params.itineraryId as string | string[] | undefined);
    const source = getParam(params.source as string | string[] | undefined);
    const canceled = getParam(params.canceled as string | string[] | undefined) === 'true';

    const [state, setState] = useState<ConfirmState>(canceled ? 'canceled' : 'checking');
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [attemptNo, recheck] = useState(0);
    const closed = params.closed === 'true' && attemptNo === 0;
    // removeFromCart é recriada a cada render do CartProvider — se entrasse
    // nas deps do efeito de polling, o cleanup cancelaria o loop após a
    // primeira tentativa. Ref mantém a versão atual sem reexecutar o efeito.
    const removeFromCartRef = useRef(removeFromCart);
    removeFromCartRef.current = removeFromCart;

    useEffect(() => {
        if (authLoading || canceled) return;
        if (!isAuthenticated) {
            router.replace({
                pathname: '/login' as any,
                params: {
                    next: '/checkout/itinerary-confirm',
                    ...(sessionId ? { session_id: sessionId } : {}),
                    ...(itineraryId ? { itineraryId } : {}),
                    ...(source ? { source } : {}),
                },
            });
        }
    }, [authLoading, isAuthenticated, canceled, sessionId, itineraryId, source, router]);

    useEffect(() => {
        if (canceled || authLoading || !isAuthenticated || closed || !sessionId) return;
        setState('checking');
        let mounted = true;

        const confirmPayment = async () => {
            for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
                try {
                    const result = await getCheckoutSessionStatus(sessionId, accessToken);
                    if (!mounted) return;

                    if (result.status === 'paid') {
                        if (source === 'cart' && result.itineraryId) {
                            await removeFromCartRef.current(result.itineraryId);
                        }
                        if (mounted) router.replace(('/purchased-itinerary/' + (result.itineraryId || itineraryId)) as any);
                        return;
                    }
                } catch (err: any) {
                    if (!mounted) return;
                    if (attempt === MAX_ATTEMPTS) {
                        setErrorMessage(err?.message || "We couldn't confirm the payment.");
                        setState('error');
                        return;
                    }
                }
                await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
                if (!mounted) return;
            }
            if (mounted) setState('pending');
        };

        confirmPayment();
        return () => {
            mounted = false;
        };
        // Só primitivas estáveis: funções (removeFromCart/router) entram via
        // ref/closure para o cleanup não matar o polling no meio.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [canceled, authLoading, isAuthenticated, sessionId, accessToken, source, itineraryId, attemptNo, closed]);

    const retryCheckout = () => {
        if (itineraryId) {
            router.replace({
                pathname: '/checkout/itinerary-contact' as any,
                params: { itineraryId, ...(source ? { source } : {}) },
            });
        } else {
            router.replace('/(tabs)/cart' as any);
        }
    };

    const backToItinerary = () => {
        if (itineraryId) {
            router.replace(`/itinerary/${itineraryId}` as any);
        } else {
            router.replace('/(tabs)/itineraries' as any);
        }
    };

    const missing = !sessionId;
    const checking = !canceled && !closed && !missing && state === 'checking';
    return (
        <Checkout step={2}>
            {checking ? (
                <Loading label="Confirming payment..." />
            ) : (
                <Box>
                    <H3 first>
                        {canceled
                            ? 'Payment canceled'
                            : missing || closed
                              ? 'Payment not confirmed'
                              : state === 'error'
                                ? "Couldn't confirm"
                                : 'Payment processing'}
                    </H3>
                    <P>
                        {canceled
                            ? 'You canceled checkout.'
                            : missing
                              ? 'The payment link is incomplete. Check My itineraries before trying again.'
                              : closed
                                ? 'Checkout closed without a confirmation. Check the payment status before paying again.'
                                : errorMessage ||
                                  'Stripe has not confirmed this purchase yet. Your itinerary will appear in My itineraries once confirmed.'}
                    </P>
                    {canceled || missing ? (
                        <Btn label="Try again" onPress={retryCheckout} />
                    ) : (
                        <Btn
                            label="Check again"
                            onPress={() => {
                                setState('checking');
                                setErrorMessage(null);
                                recheck((n) => n + 1);
                            }}
                        />
                    )}
                    <LinkRow title="My itineraries" onPress={() => router.replace('/my-trips')} />
                    <LinkRow title="Back to itinerary" onPress={backToItinerary} />
                </Box>
            )}
        </Checkout>
    );
}
