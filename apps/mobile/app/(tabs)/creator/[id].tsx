import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { safeBack } from '../../../src/utils/navigation';
import { sanitizeReturnPath } from '../../../src/utils/creatorProfile';
import { LinearGradient } from 'expo-linear-gradient';
import { theme } from '../../../src/theme/theme';
import { getCreatorById, CreatorDetail } from '../../../src/services/api';
import { VerifiedBadge } from '../../../src/components/creator/VerifiedBadge';
import { CreatorAvatar } from '../../../src/components/common/CreatorAvatar';
import { ErrorState } from '../../../src/components/common/ErrorState';
import { Skeleton } from '../../../src/components/common/Skeleton';
import { ItineraryCard } from '../../../src/components/cards/ItineraryCard';
import { notify } from '../../../src/utils/notify';
import { haptics } from '../../../src/services/haptics';
import { useIsDesktop } from '../../../src/hooks/useIsDesktop';
import { PageContainer } from '../../../src/components/layout/PageContainer';
import { DASHBOARD_MAX_WIDTH, getItineraryGridColumns } from '../../../src/layout/breakpoints';

type LoadErrorKind = 'not_found' | 'network';

function formatAverageRating(value: number | null | undefined): string {
    if (value === null || value === undefined) return 'Novo';
    return value.toFixed(1);
}

export default function CreatorDetailScreen() {
    const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
    const router = useRouter();
    // `from` (opcional) diz de qual tela o usuário veio — ver comentário em
    // utils/creatorProfile: dentro do navegador de Tabs a ida pro perfil não
    // empilha histórico, então `router.back()` cairia na Home. Com `from`, o
    // voltar tem destino explícito (ex.: os detalhes do roteiro de origem).
    const returnPath = sanitizeReturnPath(Array.isArray(from) ? from[0] : from);
    const goBack = useCallback(() => {
        if (returnPath) router.replace(returnPath as any);
        else safeBack(router, '/(tabs)');
    }, [returnPath, router]);
    const insets = useSafeAreaInsets();
    const { width } = useWindowDimensions();
    const isDesktop = useIsDesktop();
    const gridColumns = getItineraryGridColumns(width);
    const gridGap = 16;
    const gridCardWidth = isDesktop
        ? Math.max(1, (Math.min(width, DASHBOARD_MAX_WIDTH) - 88 - gridGap * (gridColumns - 1)) / gridColumns)
        : undefined;
    const [creator, setCreator] = useState<CreatorDetail | null>(null);
    const [loadError, setLoadError] = useState<LoadErrorKind | null>(null);
    const [isFollowing, setIsFollowing] = useState(false);

    const scrollRef = useRef<ScrollView>(null);
    const itinerariesY = useRef(0);
    const scrollToItineraries = useCallback(() => {
        scrollRef.current?.scrollTo({ y: Math.max(0, itinerariesY.current - 12), animated: true });
    }, []);

    const loadCreator = useCallback(() => {
        setLoadError(null);
        getCreatorById(id as string)
            .then((data) => {
                if (data) setCreator(data);
                else setLoadError('not_found');
            })
            .catch(() => setLoadError('network'));
    }, [id]);

    useEffect(() => { loadCreator(); }, [loadCreator]);

    // Destinos vêm dos roteiros publicados/ativos — nunca de Creator.destinations
    // (campo manual que o roteirista não consegue editar hoje).
    const publishedDestinations = Array.from(
        new Set((creator?.itineraries ?? []).map((it) => it.destination).filter(Boolean)),
    );
    const showResponseTime = !!creator?.stats.responseTime;

    const toggleFollow = () => {
        haptics.success();
        const next = !isFollowing;
        setIsFollowing(next);
        if (next && creator) {
            notify({
                title: 'Following!',
                message: `You're now following ${creator.name}.`,
                variant: 'success',
            });
        }
    };

    // Header/Hero — mesma identidade visual do perfil interno: capa real
    // (se o roteirista tiver cadastrado) + avatar centralizado. Sem capa,
    // cai no gradient institucional (nunca uma capa genérica/aleatória).
    // Renderizado dentro do ScrollView principal para que capa/avatar/nome
    // rolem junto com o resto do conteúdo — só o botão de voltar é fixo.
    const renderHeader = () => (
        <View style={styles.header}>
            {creator?.coverUrl ? (
                <>
                    <Image source={{ uri: creator.coverUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                    <LinearGradient
                        colors={['rgba(15,32,67,0.35)', 'rgba(15,32,67,0.65)']}
                        style={StyleSheet.absoluteFill}
                    />
                </>
            ) : (
                <LinearGradient colors={theme.colors.gradients.institutional as any} style={StyleSheet.absoluteFill} />
            )}

            {creator ? (
                <View style={[styles.heroContent, isDesktop && styles.heroContentDesktop]}>
                    <CreatorAvatar creator={creator} name={creator.name} size={isDesktop ? 64 : 80} style={styles.avatar} />
                    <View style={[styles.nameRow, isDesktop && styles.nameRowDesktop]}>
                        <Text style={styles.name} numberOfLines={2}>{creator.name}</Text>
                        {/* Reputação REAL calculada (mesma fórmula/config do card
                            "Recommended creators") — nunca o VerificationLevel
                            técnico sozinho, pra não mostrar nível divergente entre
                            telas. Fallback pro badge antigo só se o backend ainda
                            não tiver enviado `reputation` (deploy defasado). */}
                        {creator.reputation ? (
                            <View
                                style={styles.reputationPill}
                                accessibilityRole="text"
                                accessibilityLabel={`Reputation level: ${creator.reputation.label}`}
                            >
                                <Text style={{ fontSize: 13 }} accessibilityElementsHidden importantForAccessibility="no">
                                    {creator.reputation.icon}
                                </Text>
                                <Text style={styles.reputationPillText} numberOfLines={1}>
                                    {creator.reputation.label}
                                </Text>
                            </View>
                        ) : (
                            <VerifiedBadge level={creator.verificationLevel} size="medium" />
                        )}
                    </View>
                    <View style={styles.sinceBadge}>
                        <Text style={styles.sinceText}>Member since {creator.memberSince}</Text>
                    </View>
                    {isDesktop && (
                        <View style={styles.heroStatsDesktop}>
                            <View style={styles.stat}>
                                <Text style={[styles.statValue, styles.statValueOnHero]}>{creator.stats.itinerariesCount}</Text>
                                <Text style={[styles.statLabel, styles.statLabelOnHero]}>Published itineraries</Text>
                            </View>
                            <View style={styles.stat}>
                                <Text style={[styles.statValue, styles.statValueOnHero]}>{creator.stats.totalSales}</Text>
                                <Text style={[styles.statLabel, styles.statLabelOnHero]}>Sales</Text>
                            </View>
                            <View style={styles.stat}>
                                <Text style={[styles.statValue, styles.statValueOnHero]}>{formatAverageRating(creator.stats.averageRating)}</Text>
                                <Text style={[styles.statLabel, styles.statLabelOnHero]}>Rating</Text>
                            </View>
                            {showResponseTime && (
                                <View style={styles.stat}>
                                    <Text style={[styles.statValue, styles.statValueOnHero]}>{creator.stats.responseTime}</Text>
                                    <Text style={[styles.statLabel, styles.statLabelOnHero]}>Response</Text>
                                </View>
                            )}
                        </View>
                    )}
                </View>
            ) : (
                <View style={styles.heroContent}>
                    <Skeleton width={80} height={80} borderRadius={40} style={styles.avatar} />
                    <Skeleton width={160} height={22} style={{ marginBottom: 10 }} />
                    <Skeleton width={130} height={24} borderRadius={20} />
                </View>
            )}
        </View>
    );

    return (
        <View style={styles.container}>
            {/* Único controle de navegação fixo — capa/avatar/nome rolam
                normalmente, então o botão precisa do próprio contraste
                (fundo translúcido) para continuar legível em qualquer ponto. */}
            <TouchableOpacity
                style={[styles.backButtonFixed, { top: insets.top + 10 }]}
                onPress={goBack}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
                <Text style={styles.backIconFixed}>‹</Text>
            </TouchableOpacity>

            {loadError && (
                <View style={[styles.errorWrap, { paddingTop: insets.top + 72 }]}>
                    <ErrorState
                        title={loadError === 'not_found' ? 'Profile not found' : 'Something went wrong'}
                        message={loadError === 'not_found'
                            ? 'Creator profile not found.'
                            : 'We couldn\'t load the profile. Check your connection and try again.'}
                        onRetry={loadCreator}
                    />
                </View>
            )}

            {!creator && !loadError && (
                <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
                    {renderHeader()}
                    <View style={styles.statsContainer}>
                        <Skeleton width={70} height={40} />
                        <Skeleton width={70} height={40} />
                        <Skeleton width={70} height={40} />
                        <Skeleton width={70} height={40} />
                    </View>
                    <View style={styles.section}>
                        <Skeleton width="60%" height={20} style={{ marginBottom: 12 }} />
                        <Skeleton height={140} borderRadius={16} />
                    </View>
                </ScrollView>
            )}

            {creator && !loadError && (
                <ScrollView ref={scrollRef} style={styles.scrollView} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
                    {renderHeader()}

                    <PageContainer>
                    {/* CTAs — "Ver roteiros" é a ação principal, "Seguir" é secundário */}
                    <View style={[styles.actionButtons, isDesktop && { paddingHorizontal: 0 }]}>
                        <TouchableOpacity style={styles.primaryButton} onPress={() => { haptics.light(); scrollToItineraries(); }}>
                            <Text style={styles.primaryButtonText}>View itineraries</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.secondaryButton, isFollowing && styles.secondaryButtonActive]}
                            onPress={toggleFollow}
                        >
                            <Text style={[styles.secondaryButtonText, isFollowing && styles.secondaryButtonTextActive]}>
                                {isFollowing ? 'Following' : 'Follow'}
                            </Text>
                        </TouchableOpacity>
                    </View>

                    {/* Stats */}
                    {!isDesktop && (
                    <View style={styles.statsContainer}>
                        <View style={styles.stat}>
                            <Text style={styles.statValue}>{creator.stats.itinerariesCount}</Text>
                            <Text style={styles.statLabel}>Published itineraries</Text>
                        </View>
                        <View style={styles.statDivider} />
                        <View style={styles.stat}>
                            <Text style={styles.statValue}>{creator.stats.totalSales}</Text>
                            <Text style={styles.statLabel}>Sales</Text>
                        </View>
                        <View style={styles.statDivider} />
                        <View style={styles.stat}>
                            <Text style={styles.statValue}>{formatAverageRating(creator.stats.averageRating)}</Text>
                            <Text style={styles.statLabel}>Rating</Text>
                        </View>
                        {showResponseTime && (
                            <>
                                <View style={styles.statDivider} />
                                <View style={styles.stat}>
                                    <Text style={styles.statValue}>{creator.stats.responseTime}</Text>
                                    <Text style={styles.statLabel}>Response</Text>
                                </View>
                            </>
                        )}
                    </View>
                    )}

                    {/* Destinos — derivados dos roteiros publicados, nunca de campo manual */}
                    {publishedDestinations.length > 0 && (
                        <View style={styles.section}>
                            <Text style={styles.sectionTitle}>Destinations with published itineraries</Text>
                            <View style={styles.chipsRow}>
                                {publishedDestinations.map((d) => (
                                    <View key={d} style={styles.chip}><Text style={styles.chipText}>{d}</Text></View>
                                ))}
                            </View>
                        </View>
                    )}

                    {/* Roteiros disponíveis */}
                    <View
                        style={styles.section}
                        onLayout={(e) => { itinerariesY.current = e.nativeEvent.layout.y; }}
                    >
                        <Text style={styles.sectionTitle}>Available itineraries</Text>
                        {creator.itineraries.length > 0 ? (
                            <View style={isDesktop ? { flexDirection: 'row', flexWrap: 'wrap', gap: gridGap } : { gap: 16 }}>
                                {creator.itineraries.map((it) => (
                                    <View key={it.id} style={isDesktop ? { width: gridCardWidth } : undefined}>
                                    <ItineraryCard
                                        itinerary={{ ...it, creator: { id: creator.id, name: creator.name, avatar: creator.avatar } }}
                                        width={gridCardWidth}
                                        onPress={() => router.push(`/(tabs)/itinerary/${it.id}` as any)}
                                    />
                                    </View>
                                ))}
                            </View>
                        ) : (
                            <Text style={styles.emptyItineraries}>This creator doesn't have any itineraries available yet.</Text>
                        )}
                    </View>

                    <View style={{ height: 40 }} />
                    </PageContainer>
                </ScrollView>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: theme.colors.background,
    },
    header: {
        paddingTop: 60,
        paddingBottom: 28,
        paddingHorizontal: 20,
        alignItems: 'center',
        borderBottomLeftRadius: 28,
        borderBottomRightRadius: 28,
        overflow: 'hidden',
        // Altura mínima garantida quando a capa é imagem (sem altura
        // intrínseca por padding interno) — mesmo valor do perfil interno.
        minHeight: 260,
    },
    backButtonFixed: {
        position: 'absolute',
        left: 16,
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(15,32,67,0.55)',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 10,
    },
    backIconFixed: {
        fontSize: 26,
        lineHeight: 28,
        color: theme.colors.text.inverse,
        marginLeft: -2,
    },
    heroContent: {
        alignItems: 'center',
        width: '100%',
        marginTop: 24,
    },
    heroContentDesktop: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-start',
        gap: 16,
        maxWidth: 1160,
        alignSelf: 'center',
        paddingHorizontal: 24,
        flexWrap: 'wrap',
    },
    nameRowDesktop: {
        justifyContent: 'flex-start',
        marginBottom: 0,
        paddingHorizontal: 0,
    },
    heroStatsDesktop: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 20,
        marginLeft: 'auto',
        flexWrap: 'wrap',
    },
    statValueOnHero: {
        color: theme.colors.text.inverse,
    },
    statLabelOnHero: {
        color: 'rgba(255,255,255,0.85)',
    },
    avatar: {
        borderWidth: 3,
        borderColor: 'rgba(255,255,255,0.5)',
        marginBottom: 12,
    },
    nameRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        marginBottom: 10,
        flexWrap: 'wrap',
        paddingHorizontal: 12,
    },
    name: {
        fontSize: 22,
        fontWeight: '700',
        color: theme.colors.text.inverse,
        textAlign: 'center',
    },
    reputationPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        backgroundColor: 'rgba(255,255,255,0.18)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.3)',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 20,
    },
    reputationPillText: {
        fontSize: 12,
        fontWeight: '700',
        color: theme.colors.text.inverse,
    },
    sinceBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.15)',
        paddingHorizontal: 14,
        paddingVertical: 6,
        borderRadius: 20,
    },
    sinceText: {
        fontSize: 12,
        color: 'rgba(255,255,255,0.85)',
        fontWeight: '600',
    },
    errorWrap: {
        flex: 1,
        padding: 20,
    },
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        paddingBottom: 24,
    },
    actionButtons: {
        flexDirection: 'row',
        gap: 12,
        paddingHorizontal: 20,
        marginTop: 20,
        marginBottom: 20,
    },
    primaryButton: {
        flex: 1,
        backgroundColor: theme.colors.primary,
        paddingVertical: 16,
        borderRadius: theme.borderRadius.full,
        alignItems: 'center',
        ...theme.shadows.button,
    },
    primaryButtonText: {
        fontSize: 16,
        fontWeight: '700',
        color: theme.colors.text.inverse,
    },
    secondaryButton: {
        flex: 1,
        backgroundColor: theme.colors.surface,
        paddingVertical: 16,
        borderRadius: theme.borderRadius.full,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    secondaryButtonActive: {
        borderColor: theme.colors.primary,
    },
    secondaryButtonText: {
        fontSize: 16,
        fontWeight: '600',
        color: theme.colors.text.primary,
    },
    secondaryButtonTextActive: {
        color: theme.colors.primary,
    },
    statsContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        backgroundColor: theme.colors.surface,
        marginHorizontal: 20,
        padding: 20,
        borderRadius: 16,
        marginBottom: 24,
        ...theme.shadows.small,
    },
    stat: {
        flex: 1,
        alignItems: 'center',
    },
    statValue: {
        fontSize: 18,
        fontWeight: '700',
        color: theme.colors.text.primary,
        marginBottom: 4,
    },
    statLabel: {
        fontSize: 12,
        color: theme.colors.text.secondary,
    },
    statDivider: {
        width: 1,
        height: 30,
        backgroundColor: theme.colors.border,
    },
    section: {
        paddingHorizontal: 20,
        marginBottom: 24,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: theme.colors.text.primary,
        marginBottom: 12,
    },
    chipsRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    chip: {
        backgroundColor: theme.colors.primary + '15',
        borderRadius: theme.borderRadius.full,
        paddingHorizontal: 14,
        paddingVertical: 8,
    },
    chipText: {
        fontSize: 13,
        fontWeight: '600',
        color: theme.colors.primary,
    },
    emptyItineraries: {
        fontSize: 14,
        color: theme.colors.text.tertiary,
        fontStyle: 'italic',
    },
});
