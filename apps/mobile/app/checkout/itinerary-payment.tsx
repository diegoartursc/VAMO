import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    SafeAreaView,
    Pressable,
    ActivityIndicator,
    Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { safeBack } from '../../src/utils/navigation';
import { Ionicons } from '@expo/vector-icons';
import { getItineraryById, createCheckoutSession } from '../../src/services/api';
import { theme } from '../../src/theme/theme';
import { ScreenHeader } from '../../src/components/common/ScreenHeader';
import { useDesktop } from '../../src/hooks/useDesktop';
import { useAuth } from '../../src/contexts/AuthContext';
import { useCart } from '../../src/hooks/useCart';
import { formatMoney } from '@vamo/shared/itinerary';
import { features } from '../../src/config/features';
import { openStripePageInApp, stripeReturnTarget } from '../../src/utils/nativeAppReturn';


const getParam = (value: string | string[] | undefined): string => {
    if (Array.isArray(value)) return value[0] || '';
    return value || '';
};

const formatPrice = (value: number, currency?: string | null) => (
    value > 0 ? formatMoney(value, currency || undefined) : 'Free'
);

const hasValidContactData = ({
    fullName,
    email,
    countryCode,
    phone,
}: {
    fullName: string;
    email: string;
    countryCode: string;
    phone: string;
}) => (
    fullName.trim().split(/\s+/).length >= 2
    && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim().toLowerCase())
    && countryCode.replace(/\D/g, '').length >= 1
    && phone.replace(/\D/g, '').length >= 8
);

export default function ItineraryPaymentScreen() {
    const router = useRouter();
    const { isDesktop, content, page } = useDesktop('detail');
    const { accessToken, isAuthenticated, isLoading: authLoading } = useAuth();
    const { removeFromCart } = useCart();
    const params = useLocalSearchParams();
    const itineraryId = getParam(params.itineraryId as string | string[] | undefined);
    const receivedPrice = getParam(params.price as string | string[] | undefined);
    const fullName = getParam(params.fullName as string | string[] | undefined);
    const email = getParam(params.email as string | string[] | undefined);
    const countryCode = getParam(params.countryCode as string | string[] | undefined);
    const phone = getParam(params.phone as string | string[] | undefined);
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
                    ...(fullName ? { fullName } : {}),
                    ...(email ? { email } : {}),
                    ...(countryCode ? { countryCode } : {}),
                    ...(phone ? { phone } : {}),
                    ...(source ? { source } : {}),
                },
            });
        }
    }, [authLoading, isAuthenticated, itineraryId, receivedPrice, fullName, email, countryCode, phone, source, router]);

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
                setLoadError('We couldn\'t load the payment.');
            } finally {
                if (mounted) setLoading(false);
            }
        };

        loadItinerary();
        return () => { mounted = false; };
    }, [itineraryId]);

    const [summaryExpanded, setSummaryExpanded] = useState(true);

    const [processing, setProcessing] = useState(false);
    const [paymentError, setPaymentError] = useState<string | null>(null);
    const routePrice = Number(receivedPrice);
    const itineraryPrice = Number(itinerary?.price);
    const paymentAmount = Number.isFinite(itineraryPrice) && itineraryPrice >= 0
        ? itineraryPrice
        : Number.isFinite(routePrice) && routePrice >= 0
        ? routePrice
        : 0;
    const destinationLabel = [itinerary?.destination, itinerary?.country].filter(Boolean).join(', ') || 'Destination to be confirmed';
    const duration = Number(itinerary?.duration) || 0;
    const rating = Number(itinerary?.rating) || 0;
    const reviewCount = Number(itinerary?.reviewCount) || 0;
    const hasContactData = hasValidContactData({ fullName, email, countryCode, phone });

    const handleConfirmPayment = async () => {
        if (processing) return;
        if (!itineraryId || !itinerary) {
            setPaymentError('We couldn\'t identify the itinerary for this purchase.');
            return;
        }
        if (!hasContactData) {
            setPaymentError('Review your contact details before confirming payment.');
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
                router.replace({
                    pathname: `/itinerary/${itineraryId}` as any,
                    params: { showSuccess: 'true' },
                });
                return;
            }

            if (!result.url) {
                throw new Error('We couldn\'t start the payment. Please try again.');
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
            }
        } catch (err: any) {
            const msg = err?.message || 'We couldn\'t complete the purchase right now. Please try again.';
            console.warn('[checkout] erro:', msg);
            setPaymentError(msg);
            setProcessing(false);
        }
    };

    if (authLoading || loading) {
        return (
            <View style={styles.stateContainer}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
                <Text style={styles.stateTitle}>Loading payment...</Text>
                <Text style={styles.stateText}>Fetching the itinerary and preparing your purchase summary.</Text>
            </View>
        );
    }

    if (!itinerary) {
        return (
            <View style={styles.stateContainer}>
                <Ionicons name="alert-circle-outline" size={42} color={theme.colors.text.tertiary} />
                <Text style={styles.stateTitle}>{loadError || 'Payment unavailable'}</Text>
                <Text style={styles.stateText}>
                    We can't continue without a valid itinerary.
                </Text>
                <TouchableOpacity style={styles.stateButton} onPress={() => router.replace('/(tabs)/itineraries' as any)}>
                    <Text style={styles.stateButtonText}>Explore itineraries</Text>
                </TouchableOpacity>
            </View>
        );
    }

    return (
        <SafeAreaView style={[styles.container, page]}>
            {/* Header */}
            {isDesktop ? (
                <ScreenHeader title="Payment" fallback="/(tabs)/cart" size="detail" />
            ) : (
                <View style={styles.header}>
                    <TouchableOpacity onPress={() => safeBack(router, '/(tabs)/cart')} style={styles.backButton}>
                        <Ionicons name="chevron-back" size={24} color={theme.colors.text.primary} />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>Payment</Text>
                    <View style={{ width: 40 }} />
                </View>
            )}

            <View style={[styles.bodyMobile, content, isDesktop && styles.columnsDesktop]}>
            <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
                {/* Progress Bar */}
                <View style={styles.progressContainer}>
                    <View style={styles.progressStep}>
                        <View style={[styles.stepCircle, styles.stepCircleCompleted]}>
                            <Ionicons name="checkmark" size={16} color={theme.colors.primary} />
                        </View>
                        <Text style={[styles.stepLabel, styles.stepLabelCompleted]}>Contact</Text>
                    </View>
                    <View style={[styles.progressConnector, styles.progressConnectorActive]} />
                    <View style={styles.progressStep}>
                        <View style={[styles.stepCircle, styles.stepCircleActive]}>
                            <Text style={styles.stepNumber}>2</Text>
                        </View>
                        <Text style={[styles.stepLabel, styles.stepLabelActive]}>Payment</Text>
                    </View>
                </View>

                {/* Pagamento — sem seletor local: o meio efetivo é escolhido
                    no Checkout hospedado da Stripe. Um seletor aqui seria
                    cosmético e ainda mandava metadata enganosa (o estado
                    inicial era 'pix', que nem é oferecido na Austrália). */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Secure payment</Text>

                    <View style={styles.securityBadge}>
                        <Ionicons name="lock-closed" size={16} color={theme.colors.primary} />
                        <Text style={styles.securityText}>
                            You'll be redirected to Stripe to complete your payment.
                        </Text>
                    </View>
                </View>

                {/* Review Details */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Review the details</Text>

                    {/* Contact Info */}
                    <View style={styles.reviewCard}>
                        <View style={styles.reviewCardHeader}>
                            <View>
                                <Text style={styles.reviewText}>{fullName}</Text>
                                <Text style={styles.reviewSubtext}>{email}</Text>
                                <Text style={styles.reviewSubtext}>{countryCode} {phone}</Text>
                            </View>
                            <TouchableOpacity onPress={() => safeBack(router, '/(tabs)/cart')}>
                                <Text style={styles.editButton}>✏️ Edit</Text>
                            </TouchableOpacity>
                        </View>
                    </View>

                    {/* Purchase Summary */}
                    <Pressable
                        style={styles.reviewCard}
                        onPress={() => setSummaryExpanded(!summaryExpanded)}
                    >
                        <View style={styles.reviewCardHeader}>
                            <View>
                                <Text style={styles.reviewTitle}>Purchase summary</Text>
                                <Text style={styles.reviewSubtext}>1 digital itinerary</Text>
                            </View>
                            <Ionicons
                                name={summaryExpanded ? 'chevron-up' : 'chevron-down'}
                                size={20}
                                color={theme.colors.text.tertiary}
                            />
                        </View>

                        {summaryExpanded && (
                            <View style={styles.summaryExpandedContent}>
                                <Text style={styles.itineraryTitle}>{itinerary.title}</Text>
                                <View style={styles.rating}>
                                    <Ionicons name="star" size={14} color="#F59E0B" />
                                    <Text style={styles.ratingText}>{rating.toFixed(1)} ({reviewCount})</Text>
                                </View>

                                <View style={styles.detailsGrid}>
                                    <View style={styles.detailRow}>
                                        <Ionicons name="location" size={16} color={theme.colors.text.secondary} />
                                        <Text style={styles.detailText}>
                                            {destinationLabel}
                                        </Text>
                                    </View>
                                    <View style={styles.detailRow}>
                                        <Ionicons name="calendar" size={16} color={theme.colors.text.secondary} />
                                        <Text style={styles.detailText}>
                                            {duration > 0 ? `${duration} days of travel` : 'Duration to be confirmed'}
                                        </Text>
                                    </View>
                                    <View style={styles.detailRow}>
                                        <Ionicons name="checkmark-circle" size={16} color={theme.colors.success} />
                                        <Text style={[styles.detailText, { color: theme.colors.success }]}>
                                            Unlocked in My Itineraries after confirmation
                                        </Text>
                                    </View>
                                </View>

                                <Text style={styles.totalInSummary}>
                                    {formatPrice(paymentAmount, itinerary?.currency)}
                                </Text>
                            </View>
                        )}
                    </Pressable>
                </View>

                {/* Reforço discreto: experiência interativa pós-compra */}
                {features.interactivePurchasedRouteEnabled && (
                    <View style={styles.postPurchaseHint}>
                        <Ionicons name="map-outline" size={18} color={theme.colors.primary} />
                        <Text style={styles.postPurchaseHintText}>
                            After purchase, the itinerary is available in My Itineraries with your
                            trip center: documents, checklist and a personalized version.
                        </Text>
                    </View>
                )}

                <View style={{ height: isDesktop ? 48 : 220 }} />
            </ScrollView>

            {/* Footer */}
            <View style={[styles.footer, isDesktop && styles.footerDesktop]}>
                <View style={styles.totalSection}>
                    <Text style={styles.totalLabel}>Total</Text>
                    <Text style={styles.totalPrice}>{formatPrice(paymentAmount, itinerary?.currency)}</Text>
                    <Text style={styles.taxIncluded}>All taxes and fees included</Text>
                </View>

                {!hasContactData && (
                    <View style={styles.errorBox}>
                        <Ionicons name="alert-circle" size={16} color={theme.colors.error} />
                        <Text style={styles.errorBoxText}>
                            Contact details are incomplete. Go back to review them before paying.
                        </Text>
                    </View>
                )}

                <Text style={styles.terms}>
                    By continuing, you agree to the{' '}
                    <Text style={styles.link} onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc: 'terms' } })}>Terms of Use</Text>{' '}
                    and{' '}
                    <Text style={styles.link} onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc: 'refunds' } })}>Refund Policy</Text>.
                </Text>

                {paymentError && (
                    <View style={styles.errorBox}>
                        <Ionicons name="alert-circle" size={16} color={theme.colors.error} />
                        <Text style={styles.errorBoxText}>{paymentError}</Text>
                    </View>
                )}

                <TouchableOpacity
                    style={[styles.confirmButton, processing && { opacity: 0.6 }]}
                    onPress={handleConfirmPayment}
                    disabled={processing}
                    activeOpacity={0.85}
                >
                    {processing ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                            <ActivityIndicator color="#fff" />
                            <Text style={styles.confirmButtonText}>Processing...</Text>
                        </View>
                    ) : (
                        <Text style={styles.confirmButtonText}>
                            {paymentAmount > 0 ? `Pay ${formatPrice(paymentAmount, itinerary?.currency)}` : 'Claim for free'}
                        </Text>
                    )}
                </TouchableOpacity>
            </View>
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    bodyMobile: { flex: 1 },
    columnsDesktop: { flexDirection: 'row', alignItems: 'flex-start' },
    footerDesktop: {
        width: 380, marginTop: 24, marginRight: 16, position: 'relative',
        borderWidth: 1, borderColor: theme.colors.border, borderRadius: 16, paddingBottom: 16,
    },
    container: {
        flex: 1,
        backgroundColor: theme.colors.background,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
    },
    backButton: { width: 40 },
    headerTitle: {
        fontFamily: 'VamoDisplay', fontSize: 22,
        fontWeight: '400',
        color: theme.colors.text.primary,
    },
    scrollView: { flex: 1 },
    progressContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 24,
        paddingHorizontal: 60,
    },
    progressStep: { alignItems: 'center' },
    stepCircle: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: theme.colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 8,
        borderWidth: 2,
        borderColor: theme.colors.border,
    },
    stepCircleCompleted: {
        backgroundColor: theme.colors.background,
        borderColor: theme.colors.primary,
    },
    stepCircleActive: {
        backgroundColor: theme.colors.primary,
        borderColor: theme.colors.primary,
    },
    stepNumber: { color: '#fff', fontSize: 14, fontWeight: '600' },
    stepLabel: { fontSize: 13, color: theme.colors.text.secondary },
    stepLabelCompleted: { color: theme.colors.primary, fontWeight: '500' },
    stepLabelActive: { color: theme.colors.text.primary, fontWeight: '600' },
    progressConnector: {
        flex: 1,
        height: 2,
        backgroundColor: theme.colors.border,
        marginHorizontal: 12,
        marginBottom: 28,
    },
    progressConnectorActive: { backgroundColor: theme.colors.primary },
    section: {
        paddingHorizontal: 16,
        marginBottom: 24,
    },
    sectionTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: theme.colors.text.primary,
        marginBottom: 16,
    },
    securityBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginBottom: 16,
    },
    securityText: { color: theme.colors.primary, fontSize: 14 },
    reviewCard: {
        backgroundColor: theme.colors.surface,
        borderRadius: 12,
        padding: 16,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    reviewCardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
    },
    reviewTitle: { fontSize: 16, fontWeight: '600', color: theme.colors.text.primary },
    reviewText: { fontSize: 15, color: theme.colors.text.primary, fontWeight: '500' },
    reviewSubtext: { fontSize: 14, color: theme.colors.text.secondary, marginTop: 4 },
    editButton: { fontSize: 14, color: theme.colors.primary },
    postPurchaseHint: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 10,
        backgroundColor: 'rgba(0,110,101, 0.08)',
        borderRadius: 12,
        padding: 14,
        marginTop: 16,
        borderLeftWidth: 3,
        borderLeftColor: theme.colors.primary,
    },
    postPurchaseHintText: {
        flex: 1,
        fontSize: 12.5,
        color: theme.colors.text.primary,
        lineHeight: 17,
    },
    summaryExpandedContent: { marginTop: 16, gap: 12 },
    itineraryTitle: { fontSize: 16, fontWeight: '600', color: theme.colors.text.primary },
    rating: { flexDirection: 'row', gap: 8, alignItems: 'center' },
    ratingText: { fontSize: 13, color: theme.colors.text.secondary, fontWeight: '600' },
    detailsGrid: { gap: 8 },
    detailRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    detailText: { fontSize: 14, color: theme.colors.text.secondary },
    totalInSummary: { fontSize: 18, fontWeight: '700', color: theme.colors.text.primary, marginTop: 8 },
    footer: {
        paddingHorizontal: 16,
        paddingTop: 16,
        paddingBottom: 24,
        backgroundColor: theme.colors.surface,
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
    },
    totalSection: { marginBottom: 12 },
    totalLabel: { fontSize: 14, color: theme.colors.text.secondary },
    totalPrice: { fontSize: 26, fontWeight: '700', color: theme.colors.text.primary, marginTop: 4 },
    taxIncluded: { fontSize: 13, color: theme.colors.primary, marginTop: 4 },
    terms: { fontSize: 12, color: theme.colors.text.secondary, lineHeight: 16, marginBottom: 16 },
    link: { color: theme.colors.primary },
    confirmButton: {
        backgroundColor: theme.colors.primary,
        paddingVertical: 16,
        borderRadius: 10,
    },
    confirmButtonText: {
        color: '#fff',
        fontSize: 17,
        fontWeight: '700',
        textAlign: 'center',
    },
    errorText: { color: theme.colors.text.primary, fontSize: 16, textAlign: 'center', marginTop: 40 },
    stateContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 28,
        backgroundColor: theme.colors.background,
    },
    stateTitle: {
        marginTop: 14,
        fontSize: 18,
        fontWeight: '800',
        color: theme.colors.text.primary,
        textAlign: 'center',
    },
    stateText: {
        marginTop: 8,
        fontSize: 14,
        lineHeight: 20,
        color: theme.colors.text.secondary,
        textAlign: 'center',
    },
    stateButton: {
        marginTop: 22,
        minHeight: 44,
        paddingHorizontal: 18,
        borderRadius: 999,
        backgroundColor: theme.colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
    },
    stateButtonText: {
        fontSize: 14,
        fontWeight: '800',
        color: '#fff',
    },
    errorBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        padding: 10,
        marginBottom: 10,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: theme.colors.error + '55',
        backgroundColor: theme.colors.error + '10',
    },
    errorBoxText: { flex: 1, fontSize: 12, color: theme.colors.error, lineHeight: 16 },
});
