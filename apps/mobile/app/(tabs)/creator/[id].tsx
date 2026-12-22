import React, { useState, useEffect, useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { formatMoney } from '@vamo/shared/itinerary';
import { safeBack } from '../../../src/utils/navigation';
import { sanitizeReturnPath } from '../../../src/utils/creatorProfile';
import { getCoverImages } from '../../../src/utils/itineraryMedia';
import { getCreatorById, CreatorDetail } from '../../../src/services/api';
import { VERIFICATION_CONFIGS } from '../../../src/types/creator';
import { CreatorAvatar } from '../../../src/components/common/CreatorAvatar';
import { notify } from '../../../src/utils/notify';
import { haptics } from '../../../src/services/haptics';
import { Actions, Blank, Btn, Feature, H3, LinkRow, Loading, Metrics, P, Page, Small, T } from '../../../src/components/v6';

type LoadErrorKind = 'not_found' | 'network';

function formatAverageRating(value: number | null | undefined): string {
    if (value === null || value === undefined) return 'New';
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
    const [creator, setCreator] = useState<CreatorDetail | null>(null);
    const [loadError, setLoadError] = useState<LoadErrorKind | null>(null);
    const [isFollowing, setIsFollowing] = useState(false);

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

    const cover = creator?.coverUrl || (creator?.itineraries ?? []).map((it) => getCoverImages(it)[0]).find(Boolean) || null;

    return (
        <Page onBack={goBack} section="Explore">
            {loadError ? (
                <Blank
                    icon="UserRound"
                    title={loadError === 'not_found' ? 'Profile not found' : 'Something went wrong'}
                    text={loadError === 'not_found'
                        ? 'Creator profile not found.'
                        : 'We couldn\'t load the profile. Check your connection and try again.'}
                    action="Try again"
                    onPress={loadCreator}
                />
            ) : !creator ? (
                <Loading label="Loading profile..." />
            ) : (
                <>
                    <Feature image={cover} title={creator.name} eyebrow="Itinerary creator">
                        {/* Reputação REAL calculada (mesma fórmula do card "Recommended creators").
                            Sem `reputation` no payload, cai no selo de verificação. */}
                        <View style={styles.identity}>
                            <CreatorAvatar creator={creator} name={creator.name} size={44} />
                            <T style={styles.onPhoto}>
                                {creator.reputation
                                    ? creator.reputation.label
                                    : VERIFICATION_CONFIGS[creator.verificationLevel as keyof typeof VERIFICATION_CONFIGS]?.label}
                                {'\n'}Member since {creator.memberSince}
                            </T>
                        </View>
                        <Actions style={{ marginBottom: 0 }}>
                            <Btn light label={isFollowing ? 'Following' : 'Follow'} onPress={toggleFollow} />
                        </Actions>
                    </Feature>
                    <Metrics items={[
                        [creator.stats.itinerariesCount, creator.stats.itinerariesCount === 1 ? 'Trip' : 'Trips'],
                        [creator.stats.totalSales, 'Sales'],
                        [formatAverageRating(creator.stats.averageRating), 'Rating'],
                        ...(showResponseTime ? [[creator.stats.responseTime, 'Response'] as [string, string]] : []),
                    ]} />
                    <H3>Trips by {creator.name}</H3>
                    {publishedDestinations.length > 0 && <Small>{publishedDestinations.join(' · ')}</Small>}
                    {creator.itineraries.length > 0 ? creator.itineraries.map((it) => (
                        <LinkRow
                            key={it.id}
                            image={getCoverImages(it)[0] ?? ''}
                            title={it.destination || it.title}
                            sub={[Number(it.duration) > 0 && `${it.duration} ${Number(it.duration) === 1 ? 'day' : 'days'}`, it.country].filter(Boolean).join(' · ')}
                            right={Number(it.price) > 0 ? formatMoney(Number(it.price), (it as any).currency) : 'Free'}
                            onPress={() => router.push(`/itinerary/${it.id}`)}
                        />
                    )) : <P>This creator doesn't have any itineraries available yet.</P>}
                </>
            )}
        </Page>
    );
}

const styles = StyleSheet.create({
    identity: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    onPhoto: { color: '#fff', fontSize: 14, lineHeight: 21, flex: 1 },
});
