import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    Platform,
    RefreshControl,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { safeBack } from '../../../utils/navigation';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../../theme/theme';
import { DESKTOP_BAND_COLORS, desktopStyles, useDesktop } from '../../../hooks/useDesktop';
import { Icon } from '../../../components/common/Icons';
import { haptics } from '../../../services/haptics';
import { getCreatorEarnings, getCreatorPayoutStatus, createCreatorOnboardingLink } from '../../../services/api';
import { useAuth } from '../../../contexts/AuthContext';
import { notify } from '../../../utils/notify';
import { openExternalUrl } from '../../../utils/externalLinks';
import { openStripePageInApp, stripeReturnTarget } from '../../../utils/nativeAppReturn';
import { EarningsBalanceCard } from './components/EarningsBalanceCard';
import { EarningsMetricCard } from './components/EarningsMetricCard';
import { PayoutSetupCard } from './components/PayoutSetupCard';
import { PayoutWaitingBanner } from './components/PayoutWaitingBanner';
import { PayoutExplanationCard } from './components/PayoutExplanationCard';
import { EarningsTransactionItem } from './components/EarningsTransactionItem';
import { EarningsEmptyState } from './components/EarningsEmptyState';
import type {
    CreatorEarningTransaction,
    CreatorEarningsSummary,
    PayoutAccountStatus,
} from './types';
import { formatBaseCurrency, formatShortDate } from './utils';

type LoadState = 'idle' | 'loading' | 'ready' | 'error';

export default function EarningsScreen() {
    const router = useRouter();
    const { accessToken } = useAuth();

    const [state, setState] = useState<LoadState>('loading');
    const [summary, setSummary] = useState<CreatorEarningsSummary | null>(null);
    const [transactions, setTransactions] = useState<CreatorEarningTransaction[]>([]);
    const [refreshing, setRefreshing] = useState(false);
    // Status REAL da conta Stripe Connect (sobrepõe o do summary, que é fallback).
    const [payoutStatus, setPayoutStatus] = useState<PayoutAccountStatus | null>(null);
    const [payoutBusy, setPayoutBusy] = useState(false);

    const loadEarnings = useCallback(async () => {
        try {
            const data = await getCreatorEarnings(accessToken);
            setSummary(data.summary);
            setTransactions(data.transactions);
            setState('ready');
        } catch {
            setState('error');
        }
    }, [accessToken]);

    // Status de recebimento — busca em paralelo, falha silenciosa (não quebra a tela).
    const loadPayoutStatus = useCallback(async () => {
        try {
            const s = await getCreatorPayoutStatus(accessToken);
            setPayoutStatus(s.status);
        } catch {
            /* mantém fallback do summary */
        }
    }, [accessToken]);

    useEffect(() => {
        loadEarnings();
        loadPayoutStatus();
    }, [loadEarnings, loadPayoutStatus]);

    // Ao voltar do onboarding hospedado da Stripe (return_url → /creator-earnings),
    // a tela reganha foco: re-checa o status para refletir "verificado/pendente".
    useFocusEffect(
        useCallback(() => { loadPayoutStatus(); }, [loadPayoutStatus]),
    );

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        haptics.light();
        await Promise.all([loadEarnings(), loadPayoutStatus()]);
        setRefreshing(false);
    }, [loadEarnings, loadPayoutStatus]);

    const onRetry = useCallback(() => {
        setState('loading');
        loadEarnings();
        loadPayoutStatus();
    }, [loadEarnings, loadPayoutStatus]);

    // Inicia (ou continua) o onboarding de recebimentos: pega o link hospedado
    // da Stripe no backend e abre. No retorno, useFocusEffect atualiza o status.
    const startPayoutSetup = useCallback(async () => {
        if (payoutBusy) return;
        setPayoutBusy(true);
        haptics.medium();
        try {
            const { url } = await createCreatorOnboardingLink(accessToken, stripeReturnTarget);
            if (stripeReturnTarget === 'app') {
                // App nativo: a Stripe abre numa aba presa ao app; ao fechar, atualiza o status.
                await openStripePageInApp(url, 'creator-earnings');
                loadPayoutStatus();
            } else {
                await openExternalUrl(url, { fallbackMessage: 'We couldn\'t open payout setup right now.' });
            }
        } catch (e: any) {
            haptics.error?.();
            notify({
                title: 'Payout setup',
                message: e?.message || 'We couldn\'t start right now. Please try again in a moment.',
                variant: 'error',
            });
        } finally {
            setPayoutBusy(false);
        }
    }, [accessToken, payoutBusy, loadPayoutStatus]);

    const onPayoutSetup = startPayoutSetup;
    const onManagePayouts = startPayoutSetup;

    const sortedTransactions = useMemo(
        () =>
            [...transactions].sort(
                (a, b) => new Date(b.saleDate).getTime() - new Date(a.saleDate).getTime(),
            ),
        [transactions],
    );

    const isLoading = state === 'loading' && !summary;
    const { content, page } = useDesktop('detail');

    return (
        <View style={[styles.container, page]}>
            <StatusBar barStyle="light-content" />
            <Header onBack={() => safeBack(router, '/(tabs)/profile')} />

            {state === 'error' ? (
                <ErrorState onRetry={onRetry} />
            ) : isLoading ? (
                <LoadingState />
            ) : (
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={[styles.scrollContent, content]}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={onRefresh}
                            tintColor={theme.colors.primary}
                            colors={[theme.colors.primary]}
                        />
                    }
                >
                    {/* 0. Dinheiro esperando cadastro de recebimento */}
                    <View style={styles.heroWrap}>
                        <PayoutWaitingBanner onSetup={onPayoutSetup} />
                    </View>

                    {/* 1. Hero balance */}
                    {summary && (
                        <View style={styles.heroWrap}>
                            <EarningsBalanceCard
                                availableBalance={summary.availableBalance}
                                onManagePayouts={onManagePayouts}
                            />
                        </View>
                    )}

                    {/* 2. Secondary metrics */}
                    {summary && (
                        <View style={styles.metricsRow}>
                            <EarningsMetricCard
                                icon="clock"
                                iconColor="#A16207"
                                iconBg="#F59E0B1F"
                                label="Pending balance"
                                value={formatBaseCurrency(summary.pendingBalance)}
                                subtext="Your 80% of recent sales. Released 7 days after each purchase (refund window)."
                            />
                            <EarningsMetricCard
                                icon="calendar"
                                iconColor={theme.colors.info}
                                iconBg={theme.colors.info + '14'}
                                label="Next release"
                                value={formatShortDate(summary.nextPayoutDate)}
                                subtext="When your next pending earnings become available."
                            />
                        </View>
                    )}

                    {summary && (
                        <View style={[styles.metricsRow, { marginTop: 12 }]}>
                            <EarningsMetricCard
                                icon="trophy"
                                iconColor="#15803D"
                                iconBg="#22C55E1F"
                                label="Total earned"
                                value={formatBaseCurrency(summary.totalEarned)}
                                subtext="Your 80% of every sale since joining VAMO, after refunds."
                            />
                            <EarningsMetricCard
                                icon="briefcase"
                                iconColor={theme.colors.primary}
                                label="Sales"
                                value={String(transactions.length)}
                                subtext={transactions.length === 1 ? '1 recorded sale.' : `${transactions.length} recorded sales.`}
                            />
                        </View>
                    )}

                    {/* 3. Payout setup */}
                    {summary && (
                        <View style={styles.section}>
                            <PayoutSetupCard
                                status={payoutStatus ?? summary.payoutAccountStatus}
                                onPress={onPayoutSetup}
                            />
                        </View>
                    )}

                    {/* 4. Recent sales */}
                    <View style={styles.section}>
                        <View style={styles.sectionHeader}>
                            <Text style={styles.sectionTitle}>Recent sales</Text>
                            {transactions.length > 0 && (
                                <Text style={styles.sectionMeta}>
                                    {transactions.length} total
                                </Text>
                            )}
                        </View>

                        <View style={styles.salesCard}>
                            {sortedTransactions.length === 0 ? (
                                <EarningsEmptyState
                                    onViewItineraries={() => {
                                        haptics.light();
                                        router.push('/created-itineraries');
                                    }}
                                />
                            ) : (
                                sortedTransactions.map((tx, idx) => (
                                    <EarningsTransactionItem
                                        key={tx.id}
                                        transaction={tx}
                                        isLast={idx === sortedTransactions.length - 1}
                                    />
                                ))
                            )}
                        </View>
                    </View>

                    {/* 5. How payouts work */}
                    <View style={styles.section}>
                        <PayoutExplanationCard />
                    </View>

                    <View style={{ height: 32 }} />
                </ScrollView>
            )}
        </View>
    );
}

function Header({ onBack }: { onBack: () => void }) {
    const { isDesktop, content } = useDesktop('detail');
    return (
        <LinearGradient
            colors={isDesktop ? DESKTOP_BAND_COLORS : ['#102e37', '#1b4d54']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.header, isDesktop && desktopStyles.band, isDesktop && { paddingHorizontal: 0 }]}
        >
            <View style={[content, isDesktop && { paddingHorizontal: 20 }]}>
            <View style={styles.headerTopRow}>
                <TouchableOpacity
                    onPress={onBack}
                    style={styles.backButton}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel="Go back"
                    hitSlop={8}
                >
                    <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
                </TouchableOpacity>
                <View style={styles.poweredByBadge}>
                    <Icon name="shield-check" size={11} color="#adf3de" />
                    <Text style={styles.poweredByText}>Powered by Stripe</Text>
                </View>
            </View>

            <Text style={[styles.headerTitle, isDesktop && desktopStyles.titleOnBand]}>My Earnings</Text>
            <Text style={styles.headerSubtitle}>
                Track your itinerary sales, pending balance and upcoming payouts.
            </Text>
            </View>
        </LinearGradient>
    );
}

function LoadingState() {
    return (
        <View style={styles.centerFill}>
            <ActivityIndicator color={theme.colors.primary} />
            <Text style={styles.loadingText}>Loading your earnings…</Text>
        </View>
    );
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
    return (
        <View style={styles.centerFill}>
            <View style={styles.errorIcon}>
                <Icon name="info" size={26} color={theme.colors.error} />
            </View>
            <Text style={styles.errorTitle}>We couldn’t load your earnings right now.</Text>
            <Text style={styles.errorText}>Please check your connection and try again.</Text>
            <TouchableOpacity
                style={styles.retryCta}
                onPress={onRetry}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel="Try again"
            >
                <Text style={styles.retryCtaText}>Try again</Text>
            </TouchableOpacity>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: theme.colors.surfaceLight,
    },
    header: {
        paddingTop: Platform.OS === 'ios' ? 56 : 36,
        paddingBottom: 24,
        paddingHorizontal: 20,
        borderBottomLeftRadius: 24,
        borderBottomRightRadius: 24,
    },
    headerTopRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 14,
    },
    backButton: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: 'rgba(255,255,255,0.12)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    poweredByBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 999,
        backgroundColor: 'rgba(173,243,222,0.12)',
        borderWidth: 1,
        borderColor: 'rgba(173,243,222,0.35)',
    },
    poweredByText: {
        fontSize: 10.5,
        fontWeight: '700',
        color: '#adf3de',
        letterSpacing: 0.4,
    },
    headerTitle: {
        fontFamily: 'VamoDisplay', fontSize: 30,
        fontWeight: '400',
        color: '#FFFFFF',
        letterSpacing: -0.5,
    },
    headerSubtitle: {
        fontSize: 13.5,
        color: 'rgba(255,255,255,0.75)',
        lineHeight: 19,
        marginTop: 6,
    },

    scrollContent: {
        paddingTop: 16,
        paddingBottom: 24,
    },
    heroWrap: {
        paddingHorizontal: 20,
    },
    metricsRow: {
        flexDirection: 'row',
        gap: 12,
        paddingHorizontal: 20,
        marginTop: 16,
    },
    section: {
        marginTop: 22,
        paddingHorizontal: 20,
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'baseline',
        justifyContent: 'space-between',
        marginBottom: 10,
        paddingHorizontal: 4,
    },
    sectionTitle: {
        fontSize: 14,
        fontWeight: '700',
        color: theme.colors.text.tertiary,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    sectionMeta: {
        fontSize: 12,
        fontWeight: '600',
        color: theme.colors.text.tertiary,
    },
    salesCard: {
        backgroundColor: theme.colors.surface,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.borderLight,
        overflow: 'hidden',
        ...theme.shadows.small,
    },

    centerFill: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 32,
        gap: 12,
    },
    loadingText: {
        fontSize: 13,
        color: theme.colors.text.secondary,
    },
    errorIcon: {
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: theme.colors.error + '14',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 4,
    },
    errorTitle: {
        fontSize: 16,
        fontWeight: '800',
        color: theme.colors.text.primary,
        textAlign: 'center',
    },
    errorText: {
        fontSize: 13,
        color: theme.colors.text.secondary,
        textAlign: 'center',
    },
    retryCta: {
        marginTop: 6,
        backgroundColor: theme.colors.primary,
        paddingHorizontal: 22,
        paddingVertical: 12,
        borderRadius: 999,
        ...theme.shadows.button,
    },
    retryCtaText: {
        color: '#FFFFFF',
        fontSize: 13,
        fontWeight: '700',
    },
});
