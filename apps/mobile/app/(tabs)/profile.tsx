import React, { useState, useEffect, useRef } from 'react';
import { ActivityIndicator, Image, Platform, Share, StyleSheet, TouchableOpacity, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useRouter, useFocusEffect, type Href } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { formatMoney } from '@vamo/shared/itinerary';
import { PUBLIC_WEB_URL, STORE_URLS } from '../../src/config/links';
import { haptics } from '../../src/services/haptics';
import { useAuth } from '../../src/contexts/AuthContext';
import { useFavorites } from '../../src/hooks/useFavorites';
import { useCart } from '../../src/hooks/useCart';
import {
    getMyTrips,
    getMyReviews,
    getTravelerPassportStats,
    updateMyAvatar,
    updateMyCover,
    type TravelerPassportStats,
} from '../../src/services/api';
import { openExternalUrl as openSafeExternalUrl } from '../../src/utils/externalLinks';
import { confirm } from '../../src/utils/confirm';
import { notify } from '../../src/utils/notify';
import { calculateTravelerProgress } from '../../src/gamification';
import {
    Actions, Box, Btn, C, Feature, Fold, H3, Head, Ic, LinkRow, Metrics, P, Page, Small, Split, T,
} from '../../src/components/v6';

const API_BASE = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3333/api';
// Chaves namespeadas por travelerId — sem isso, dois usuários no mesmo
// dispositivo herdavam preferências do anterior (mesma armadilha do
// carrinho/favoritos). As constantes abaixo são as chaves globais legacy que
// apagamos uma vez por mount via legacyWipe (defesa-em-profundidade).
//
// NOTA: o antigo "modo de perfil" (Viajante/Roteirista) foi removido — o Perfil
// é área única do usuário e a entrada de roteirista virou um card. As chaves
// `@vamo_profile_view_mode[:id]` não controlam mais a UI; só limpamos o legado.
const LEGACY_VIEW_MODE_KEY = '@vamo_profile_view_mode';

// ─── Creator dashboard stats (resumo) ─────────────────────────
interface CreatorItinerarySummary {
    id: string;
    title: string;
    destination?: string;
    country?: string;
    status: string;
    sales: number;
    revenue: number;
    rating?: number | null;
    duration?: number;
    price?: number;
    qualityScore?: number;
    featured?: boolean;
    updatedAt?: string;
}
interface CreatorStatsSummary {
    totalItineraries: number;
    activeItineraries: number;
    publishedItineraries: number;
    pendingReview: number;
    draftItineraries: number;
    rejectedItineraries: number;
    totalSales: number;
    totalRevenue: number;
    totalEarnings: number;
    averageRating: number;
    averageQualityScore: number | null;
    itineraries: CreatorItinerarySummary[];
}

export default function ProfileScreen() {
    const router = useRouter();
    const { user, accessToken, isAuthenticated, isLoading, logout, updateUser } = useAuth();
    const { favorites, isLoading: favoritesLoading } = useFavorites();
    const { cartCount } = useCart();

    // ─── Stats do criador (só p/ detectar roteirista + micro-resumo do card) ──
    const [creatorStats, setCreatorStats] = useState<CreatorStatsSummary | null>(null);
    const [statsLoaded, setStatsLoaded] = useState(false);
    const [loggingOut, setLoggingOut] = useState(false);

    // ─── Detecção de roteirista ───────────────────────────────────
    // Fontes (em ordem de prioridade):
    // 1. user.creatorId vindo do JWT/login (rápido, mas pode estar ausente em backends antigos)
    // 2. roteiros criados pelo usuário consultados em /dashboard/stats (fonte de verdade,
    //    resolvida a partir do travelerId do JWT no backend)
    // A UI considera o usuário roteirista se QUALQUER uma das fontes confirmar.
    const isCreator = !!user?.creatorId || (creatorStats?.totalItineraries ?? 0) > 0;

    // Migration one-shot: limpa chave global legacy (modo de perfil) que podia
    // vazar entre usuários. O modo de perfil não existe mais.
    const legacyWiped = useRef(false);
    useEffect(() => {
        if (legacyWiped.current) return;
        legacyWiped.current = true;
        AsyncStorage.removeItem(LEGACY_VIEW_MODE_KEY).catch(() => {});
    }, []);

    // ─── Buscar stats do criador (sempre, para detectar roteirista) ───
    // O backend resolve o creatorId a partir do travelerId do JWT,
    // então funciona mesmo se o login não retornar `creator` (compat).
    const fetchCreatorStats = React.useCallback(async () => {
        if (!accessToken) {
            setCreatorStats(null);
            setStatsLoaded(true);
            return;
        }
        try {
            const res = await fetch(`${API_BASE}/itineraries/dashboard/stats`, {
                headers: { Authorization: `Bearer ${accessToken}` },
            });
            if (!res.ok) { setCreatorStats(null); setStatsLoaded(true); return; }
            const data = await res.json();
            // Backwards-compat: campos novos vieram a partir do hotfix do
            // dashboard. Faz fallback para os antigos quando ausentes.
            const itineraries = (data.itineraries || []) as CreatorItinerarySummary[];
            const pendingReview = data.pendingReview ?? itineraries.filter(it => it.status === 'pending_review').length;
            const publishedItineraries = data.publishedItineraries ?? itineraries.filter(it => it.status === 'active' || it.status === 'approved').length;
            const draftItineraries = data.draftItineraries ?? itineraries.filter(it => it.status === 'draft').length;
            const rejectedItineraries = data.rejectedItineraries ?? itineraries.filter(it => it.status === 'rejected').length;
            // Qualidade média conta apenas roteiros ativos/aprovados.
            // Fallback (backend antigo): aplica o mesmo filtro localmente.
            const activeForAvg = itineraries.filter(it => it.status === 'active' || it.status === 'approved');
            const avgQuality: number | null = data.averageQualityScore !== undefined
                ? data.averageQualityScore
                : (activeForAvg.length > 0
                    ? Math.round(activeForAvg.reduce((s, it) => s + (it.qualityScore ?? 0), 0) / activeForAvg.length)
                    : null);
            setCreatorStats({
                totalItineraries: data.totalItineraries ?? itineraries.length,
                activeItineraries: data.activeItineraries ?? 0,
                publishedItineraries,
                pendingReview,
                draftItineraries,
                rejectedItineraries,
                totalSales: data.totalSales ?? 0,
                totalRevenue: data.totalRevenue ?? 0,
                totalEarnings: data.totalEarnings ?? 0,
                averageRating: data.averageRating ?? 0,
                averageQualityScore: avgQuality,
                itineraries,
            });
            setStatsLoaded(true);
            console.log('[profile] creator stats:', {
                travelerId: user?.travelerId,
                totalItineraries: data.totalItineraries,
            });
        } catch {
            setCreatorStats(null);
            setStatsLoaded(true);
        }
    }, [accessToken, user?.travelerId]);

    // Buscar quando accessToken/user mudar (login/logout/troca de conta)
    useEffect(() => {
        setStatsLoaded(false);
        fetchCreatorStats();
    }, [fetchCreatorStats]);

    // Refazer a busca toda vez que a tela ganha foco
    // (volta da criação de roteiro, troca de aba, etc.)
    useFocusEffect(
        React.useCallback(() => {
            fetchCreatorStats();
        }, [fetchCreatorStats])
    );

    const [purchasedCount, setPurchasedCount] = useState<number | null>(null);
    const [reviewsGivenCount, setReviewsGivenCount] = useState<number>(0);
    const [reviewsWithPhotoCount, setReviewsWithPhotoCount] = useState<number>(0);
    const [passportStats, setPassportStats] = useState<TravelerPassportStats | null>(null);
    const [avatarUploading, setAvatarUploading] = useState(false);
    const [coverUploading, setCoverUploading] = useState(false);
    /** Bumps a cada upload pra forçar reload da Image (evita cache da URL anterior). */
    const [imageCacheBust, setImageCacheBust] = useState(0);

    // Reusa o fetch dos contadores do viajante. Roda em login/logout E sempre
    // que a tela ganha foco — assim o "Meus Roteiros" e "Reviews" do header
    // ficam fresh logo depois que o usuário compra/avalia em outra aba.
    const fetchTravelerStats = React.useCallback(() => {
        if (!accessToken || !isAuthenticated) {
            setPurchasedCount(null);
            setReviewsGivenCount(0);
            setReviewsWithPhotoCount(0);
            setPassportStats(null);
            return;
        }
        getMyTrips(accessToken)
            .then((result) => setPurchasedCount(result.purchasedItineraries.length))
            .catch(() => setPurchasedCount(null));
        getMyReviews(accessToken)
            .then(({ reviews }) => {
                const list = Array.isArray(reviews) ? reviews : [];
                setReviewsGivenCount(list.length);
                setReviewsWithPhotoCount(list.filter(review => Array.isArray(review.photos) && review.photos.length > 0).length);
            })
            .catch(() => {
                setReviewsGivenCount(0);
                setReviewsWithPhotoCount(0);
            });
        getTravelerPassportStats(accessToken)
            .then((stats) => setPassportStats(stats))
            .catch(() => setPassportStats(null));
    }, [accessToken, isAuthenticated]);

    useEffect(() => { fetchTravelerStats(); }, [fetchTravelerStats]);
    useFocusEffect(React.useCallback(() => { fetchTravelerStats(); }, [fetchTravelerStats]));

    // Debug: logar usuário atual
    useEffect(() => {
        console.log('[profile] isAuthenticated:', isAuthenticated, '| userId:', user?.travelerId, '| email:', user?.email);
    }, [isAuthenticated, user]);

    const openExternalUrl = async (url: string, fallbackMessage = 'We couldn\'t open this link right now.') => {
        await openSafeExternalUrl(url, { fallbackMessage });
    };

    const storeUrl = STORE_URLS[Platform.OS === 'ios' ? 'ios' : 'android'];
    const handleRateApp = () => {
        haptics.success();
        if (!storeUrl) return;
        openExternalUrl(storeUrl, 'The app store isn\'t available right now.');
    };

    const handleShareApp = async () => {
        haptics.light();
        try {
            await Share.share({
                title: 'VAMO',
                message: `Check out VAMO: a marketplace of digital travel itineraries created by experienced travelers. ${PUBLIC_WEB_URL}`,
            });
        } catch {
            notify({ title: 'Share', message: 'We couldn\'t open sharing right now.', variant: 'error' });
        }
    };

    /**
     * IMPORTANTE — bug histórico: a versão anterior usava `Alert.alert(...)`
     * que é NO-OP no Expo Web. Como o app roda majoritariamente no navegador
     * em dev/preview, o usuário tocava "Sign out" e nada acontecia: o Alert
     * não abria, `logout()` nunca disparava, sessão permanecia.
     * Fix: usar o helper `confirm()` do projeto, que delega pra Alert.alert
     * no nativo e pra window.confirm no web.
     */
    const handleLogout = async () => {
        if (loggingOut) return; // evita duplo clique
        haptics.warning();
        const ok = await confirm({
            title: 'Sign out?',
            message: 'You\'ll need to sign in again to access your itineraries and purchases.',
            confirmText: 'Sign out',
            cancelText: 'Cancel',
            action: 'logout',
        });
        if (!ok) return;

        setLoggingOut(true);
        try {
            haptics.success();
            await logout();
            // Navega pra tela de login (auth) — fora do grupo (tabs).
            // `replace` evita que o usuário volte com gesto "back".
            router.replace('/login');
        } catch (e: any) {
            console.error('[profile] logout failed', e);
            haptics.error();
            notify({
                title: 'Couldn\'t sign out',
                message: e?.message || 'Please try again in a moment.',
                variant: 'error',
            });
        } finally {
            setLoggingOut(false);
        }
    };

    /**
     * Abre o seletor de imagem e envia para o backend (avatar ou cover).
     * Compressão/crop ficam por conta do próprio expo-image-picker (aspect
     * + quality). O backend reaplica limites e valida o file-signature.
     */
    const pickAndUpload = async (kind: 'avatar' | 'cover') => {
        if (!accessToken) {
            notify({ title: 'Session expired', message: 'Sign in again to change your photos.', variant: 'warning' });
            return;
        }
        const busy = kind === 'avatar' ? avatarUploading : coverUploading;
        if (busy) return;

        // Permissão de galeria (só importa no nativo — web sempre devolve granted).
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
            notify({
                title: 'Permission needed',
                message: 'We need access to your photo library to choose a photo.',
                variant: 'warning',
            });
            return;
        }

        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            // 1:1 (quadrado) para o avatar, 3:1 (banner) para a capa.
            aspect: kind === 'avatar' ? [1, 1] : [3, 1],
            // 0.85 dá um equilíbrio razoável entre qualidade e tamanho.
            quality: 0.85,
        });
        if (result.canceled || !result.assets?.[0]?.uri) return;
        const uri = result.assets[0].uri;

        const setBusy = kind === 'avatar' ? setAvatarUploading : setCoverUploading;
        setBusy(true);
        try {
            const upload = kind === 'avatar' ? updateMyAvatar : updateMyCover;
            const data = await upload(uri, accessToken);
            updateUser(kind === 'avatar'
                ? { avatar: data.traveler.avatar }
                : { coverUrl: data.traveler.coverUrl });
            setImageCacheBust((b) => b + 1);
            haptics.success();
            notify({
                title: kind === 'avatar' ? 'Profile photo updated' : 'Cover photo updated',
                message: kind === 'avatar' ? 'Your new photo is now showing on your Profile.' : 'Your new cover is now showing on your Profile.',
                variant: 'success',
            });
        } catch (err: any) {
            haptics.error?.();
            notify({
                title: 'Couldn\'t update the image',
                message: typeof err?.message === 'string' ? err.message : 'Please try again in a moment.',
                variant: 'error',
            });
        } finally {
            setBusy(false);
        }
    };

    // Passaporte VAMO — todas as contagens são do PRÓPRIO usuário logado.
    const profileCompleted = passportStats?.profileCompleted ?? !!(user?.name && user?.email && user?.avatar);
    const savedCount = passportStats?.savedCount ?? favorites.length;
    // Maior qualityScore entre os roteiros publicados (active/approved) do criador.
    const maxPublishedQuality = (creatorStats?.itineraries ?? [])
        .filter(it => it.status === 'active' || it.status === 'approved')
        .reduce((max, it) => Math.max(max, Number(it.qualityScore) || 0), 0);
    const travelerProgress = calculateTravelerProgress({
        profileCompleted,
        savedCount,
        cartCount,
        questionsCount: passportStats?.questionsCount ?? 0,
        sharedCount: passportStats?.sharedCount ?? 0,
        reviewsCount: passportStats?.reviewsCount ?? reviewsGivenCount,
        reviewsWithPhotoCount: passportStats?.reviewsWithPhotoCount ?? reviewsWithPhotoCount,
        purchasesCount: passportStats?.purchasesCount ?? purchasedCount ?? 0,
        customizedPurchasedItinerariesCount: passportStats?.customizedPurchasedItinerariesCount ?? 0,
        // Lado criador: usa o agregado do Passaporte quando disponível.
        publishedItinerariesCount: passportStats?.publishedItinerariesCount ?? creatorStats?.publishedItineraries ?? 0,
        approvedItinerariesCount: passportStats?.approvedItinerariesCount ?? creatorStats?.publishedItineraries ?? 0,
        ownItinerarySharesCount: passportStats?.ownItinerarySharesCount ?? 0,
        creatorSalesCount: passportStats?.creatorSalesCount ?? creatorStats?.totalSales ?? 0,
        featuredItinerariesCount: passportStats?.featuredItinerariesCount ?? 0,
        maxPublishedItineraryQualityScore: passportStats?.maxPublishedItineraryQualityScore ?? maxPublishedQuality,
    });

    // Sem login.
    if (!isLoading && !isAuthenticated) {
        return (
            <Page fallback="/">
                <Head title="Profile" eyebrow="Your account" />
                <Box>
                    <H3 first>Welcome to VAMO</H3>
                    <P>Sign in to access your profile, saved itineraries, cart and trips.</P>
                    <Btn label="Sign in" onPress={() => router.push('/login')} />
                    <LinkRow title="Create a free account" onPress={() => router.push('/register')} last />
                </Box>
                <Box>
                    <H3 first>About</H3>
                    <LinkRow title="How it works" onPress={() => router.push('/how-it-works')} />
                    <LinkRow title="About VAMO" onPress={() => router.push('/about-vamo')} />
                    <LinkRow title="Help center" onPress={() => router.push('/help')} last />
                </Box>
            </Page>
        );
    }

    const go = (href: Href) => { haptics.light(); router.push(href); };
    const firstLocked = travelerProgress.missions.findIndex((m) => m.locked);
    const cover = user?.coverUrl ? `${user.coverUrl}?t=${imageCacheBust}` : require('../../assets/editorial/18.webp');

    return (
        <Page fallback="/">
            <Feature image={cover} title={user?.name || 'User'} eyebrow="Traveler · VAMO account">
                <View style={styles.identity}>
                    <TouchableOpacity
                        style={styles.avatar}
                        onPress={() => { haptics.light(); pickAndUpload('avatar'); }}
                        disabled={avatarUploading}
                        accessibilityRole="button"
                        accessibilityLabel="Change profile photo"
                    >
                        {avatarUploading ? <ActivityIndicator size="small" color="#fff" />
                            : user?.avatar ? <Image source={{ uri: `${user.avatar}?t=${imageCacheBust}` }} style={styles.avatarImage} />
                            : <Ic name="UserRound" color="#fff" />}
                    </TouchableOpacity>
                    <T style={styles.email}>{user?.email || ''}</T>
                </View>
                <Actions style={{ marginBottom: 0 }}>
                    <Btn light label="Edit profile" onPress={() => go('/account/personal-data')} />
                    <Btn
                        light
                        label={isCreator ? 'Creator studio' : 'Become a creator'}
                        onPress={() => go(isCreator ? '/created-itineraries' : '/become-creator')}
                    />
                    <Btn
                        light
                        loading={coverUploading}
                        label={user?.coverUrl ? 'Change cover' : 'Add cover'}
                        onPress={() => { haptics.light(); pickAndUpload('cover'); }}
                    />
                </Actions>
            </Feature>
            <Split
                left={(
                    <>
                        <Box>
                            <H3 first>Your travels</H3>
                            <LinkRow title="My itineraries" right={purchasedCount === null ? undefined : String(purchasedCount)} onPress={() => go('/my-trips')} />
                            <LinkRow title="Favorites" right={favoritesLoading ? undefined : String(favorites.length)} onPress={() => go('/saved')} />
                            <LinkRow title="My questions" onPress={() => go('/my-questions')} />
                            <LinkRow title="My reviews" onPress={() => go('/my-reviews')} last />
                        </Box>
                        <Box>
                            <H3 first>Creator studio</H3>
                            <P>
                                {isCreator
                                    ? 'Manage your itineraries, sales, reviews and performance in one place.'
                                    : 'Create itineraries, share your experience and track your results in one place.'}
                            </P>
                            {isCreator && !!creatorStats && creatorStats.totalItineraries > 0 && (
                                <Metrics items={[
                                    [creatorStats.totalItineraries, creatorStats.totalItineraries === 1 ? 'Itinerary' : 'Itineraries'],
                                    [creatorStats.totalSales, creatorStats.totalSales === 1 ? 'Sale' : 'Sales'],
                                    [formatMoney(creatorStats.totalEarnings), 'Earned'],
                                ]} />
                            )}
                            <Actions style={{ marginBottom: 0 }}>
                                {isCreator && <Btn label="Open the studio" onPress={() => go('/created-itineraries')} />}
                                <Btn
                                    soft={isCreator}
                                    label={isCreator ? 'New itinerary' : 'Become a creator'}
                                    onPress={() => go(isCreator ? '/new-itinerary' : '/become-creator')}
                                />
                            </Actions>
                        </Box>
                        <Box>
                            <H3 first>VAMO Passport</H3>
                            <P>Complete missions, earn stamps and level up your journey as a traveler.</P>
                            <T style={{ fontWeight: '600' }}>
                                {travelerProgress.levelConfig.label}
                            </T>
                            <Small>{travelerProgress.subtitle}</Small>
                            <View style={styles.track}>
                                <View style={[styles.fill, { width: `${Math.round(travelerProgress.progressPct * 100)}%` }]} />
                            </View>
                            <Small>
                                {travelerProgress.nextLevelConfig
                                    ? `Next stamp: ${travelerProgress.nextLevelConfig.label} · ${travelerProgress.xp}/${travelerProgress.nextLevelConfig.minXp} XP`
                                    : `Max level reached · ${travelerProgress.xp} XP`}
                                {` · ${travelerProgress.completedMissions}/${travelerProgress.totalCurrentLevelMissions} missions`}
                            </Small>
                            <Fold title="Missions">
                                {travelerProgress.missions.map((mission, index) => {
                                    const done = mission.completed && !mission.locked;
                                    return (
                                        <View key={mission.key} style={[styles.mission, mission.locked && { opacity: 0.55 }]}>
                                            <Ic name={done ? 'Check' : 'LockKeyhole'} size={18} color={C.green} />
                                            <View style={{ flex: 1 }}>
                                                {index === firstLocked && <Small>Next level</Small>}
                                                <T>{mission.label}</T>
                                                {!!mission.hint && !done && <Small>{mission.hint}</Small>}
                                            </View>
                                            <Small>
                                                {typeof mission.target === 'number' && !done ? `${mission.progress ?? 0}/${mission.target} · ` : ''}
                                                +{mission.xp} XP
                                            </Small>
                                        </View>
                                    );
                                })}
                            </Fold>
                        </Box>
                    </>
                )}
                right={(
                    <Box>
                        <H3 first>Account</H3>
                        <LinkRow title="Personal details" onPress={() => go('/account/personal-data')} />
                        <LinkRow title="Notifications" onPress={() => go('/account/notifications')} />
                        <LinkRow title="Security" onPress={() => go('/account/security')} />
                        <LinkRow title="How it works" onPress={() => go('/how-it-works')} />
                        <LinkRow title="About VAMO" onPress={() => go('/about-vamo')} />
                        <LinkRow title="Help center" onPress={() => go('/help')} />
                        <LinkRow title="Terms of Use" onPress={() => go({ pathname: '/legal/[doc]', params: { doc: 'terms' } })} />
                        <LinkRow title="Privacy Policy" onPress={() => go({ pathname: '/legal/[doc]', params: { doc: 'privacy' } })} />
                        <LinkRow title="Refund Policy" onPress={() => go({ pathname: '/legal/[doc]', params: { doc: 'refunds' } })} />
                        <LinkRow title="Share with friends" onPress={handleShareApp} />
                        {!!storeUrl && <LinkRow title="Rate the app" onPress={handleRateApp} />}
                        {/* Exclusão real, com senha, na tela de segurança. */}
                        <LinkRow title="Delete account" onPress={() => go('/account/security')} />
                        <LinkRow title={loggingOut ? 'Signing out…' : 'Sign out'} onPress={() => { void handleLogout(); }} last />
                    </Box>
                )}
            />
            <Small>VAMO v1.0.0</Small>
        </Page>
    );
}

const styles = StyleSheet.create({
    identity: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    avatar: {
        width: 48, height: 48, borderRadius: 24, overflow: 'hidden', alignItems: 'center', justifyContent: 'center',
        backgroundColor: 'rgba(16,46,55,0.55)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.6)',
    },
    avatarImage: { width: '100%', height: '100%' },
    email: { color: '#fff', flex: 1 },
    track: { height: 6, borderRadius: 3, backgroundColor: '#d8e6e1', overflow: 'hidden', marginVertical: 12 },
    fill: { height: '100%', backgroundColor: C.green },
    mission: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
});
