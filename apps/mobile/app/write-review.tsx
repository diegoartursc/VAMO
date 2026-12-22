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
import React, { useEffect, useRef, useState } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    TextInput,
    Image,
    Platform,
    StatusBar,
    Animated,
    ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { safeBack } from '../src/utils/navigation';
import { theme } from '../src/theme/theme';
import { Icon } from '../src/components/common/Icons';
import { ErrorState } from '../src/components/common/ErrorState';
import { Ionicons } from '@expo/vector-icons';
import { haptics } from '../src/services/haptics';
import { getItineraryById, getReviews, submitItineraryReview, updateItineraryReview } from '../src/services/api';
import { useAuth } from '../src/contexts/AuthContext';
import * as ImagePicker from 'expo-image-picker';
import { notify } from '../src/utils/notify';
import { uploadFile } from '../src/utils/uploadFile';
import { validateUploadFile } from '../src/utils/uploadContexts';
import { getCoverImages } from '../src/utils/itineraryMedia';

const STAR_LABELS = ['', 'Terrible', 'Poor', 'Good', 'Very good', 'Excellent'];

export default function WriteReviewScreen() {
    const params = useLocalSearchParams<{ itineraryId: string }>();
    const itineraryId = Array.isArray(params.itineraryId) ? params.itineraryId[0] : params.itineraryId;
    const router = useRouter();
    const { user, accessToken, isAuthenticated, isLoading: authLoading } = useAuth();

    const [itinerary, setItinerary] = useState<any | null>(null);
    const [loadingItinerary, setLoadingItinerary] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [reloadKey, setReloadKey] = useState(0);
    const [existingReview, setExistingReview] = useState<any | null>(null);

    const [rating, setRating] = useState(0);
    const [text, setText] = useState('');
    const [photos, setPhotos] = useState<string[]>([]);
    const [submitting, setSubmitting] = useState(false);
    const starScales = useRef([1, 2, 3, 4, 5].map(() => new Animated.Value(1))).current;

    // Gate de autenticação: sem usuário logado, sem avaliação.
    useEffect(() => {
        if (authLoading) return;
        if (!isAuthenticated) {
            router.replace({
                pathname: '/login' as any,
                params: { next: '/write-review', ...(itineraryId ? { itineraryId } : {}) },
            });
        }
    }, [authLoading, isAuthenticated, itineraryId, router]);

    // Carrega o roteiro real (backend) e a review já feita por este usuário, se houver.
    useEffect(() => {
        let mounted = true;
        const load = async () => {
            if (!itineraryId) {
                setLoadingItinerary(false);
                return;
            }
            setLoadingItinerary(true);
            setLoadError(null);
            try {
                const [itineraryData, reviewsResp] = await Promise.all([
                    getItineraryById(itineraryId),
                    getReviews({ itineraryId }),
                ]);
                if (!mounted) return;
                setItinerary(itineraryData);

                if (user?.travelerId) {
                    const mine = reviewsResp.reviews.find((r: any) => r.travelerId === user.travelerId);
                    if (mine) {
                        setExistingReview(mine);
                        setRating(Number(mine.rating) || 0);
                        setText(typeof mine.text === 'string' ? mine.text : ((mine as any).comment ?? ''));
                        setPhotos(Array.isArray(mine.photos) ? mine.photos : []);
                    }
                }
            } catch (err) {
                console.error('[write-review] erro carregando dados:', err);
                if (mounted) {
                    setLoadError(err instanceof Error ? err.message : "We couldn't load the itinerary for review.");
                }
            } finally {
                if (mounted) setLoadingItinerary(false);
            }
        };
        load();
        return () => {
            mounted = false;
        };
    }, [itineraryId, user?.travelerId, reloadKey]);

    const handleStarPress = (star: number) => {
        haptics.light();
        setRating(star);

        // Bounce animation
        Animated.sequence([
            Animated.timing(starScales[star - 1], {
                toValue: 1.4,
                duration: 100,
                useNativeDriver: true,
            }),
            Animated.timing(starScales[star - 1], {
                toValue: 1,
                duration: 100,
                useNativeDriver: true,
            }),
        ]).start();
    };

    const handlePickPhoto = async () => {
        if (photos.length >= 5) {
            notify({ title: 'Limit reached', message: 'You can add up to 5 photos.' });
            return;
        }

        try {
            const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (!permission.granted) {
                notify({ title: 'Photos', message: 'Allow access to your photos to attach images to your review.' });
                return;
            }

            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ['images'],
                allowsMultipleSelection: true,
                selectionLimit: 5 - photos.length,
                quality: 0.8,
            });

            if (!result.canceled) {
                // Filtra assets que falham na validação do contexto
                // reviewMedia (só imagens, até 25 MB). Avisa quando algo
                // foi descartado, mas mantém os válidos.
                const accepted: string[] = [];
                const failures: string[] = [];
                result.assets.forEach((a, i) => {
                    const v = validateUploadFile(
                        {
                            uri: a.uri,
                            filename: (a as any).fileName,
                            mime: (a as any).mimeType,
                            size: (a as any).fileSize,
                        },
                        'reviewMedia',
                    );
                    if (v.valid && a.uri) accepted.push(a.uri);
                    else if (!v.valid) failures.push(`Photo ${i + 1}: ${v.reason}`);
                });
                if (failures.length) {
                    notify({ title: "Some photos weren't added", message: failures.join('\n'), variant: 'warning' });
                }
                if (accepted.length) {
                    setPhotos((prev) => [...prev, ...accepted].slice(0, 5));
                }
            }
        } catch (err) {
            console.error('[write-review] erro selecionando fotos:', err);
            notify({
                title: 'Photos',
                message: "We couldn't select the photos. Please try again.",
                variant: 'error',
            });
        }
    };

    const removePhoto = (index: number) => {
        haptics.light();
        setPhotos((prev) => prev.filter((_, i) => i !== index));
    };

    const handleSubmit = async () => {
        if (submitting) return;
        if (!isAuthenticated) {
            notify({
                title: 'Sign-in required',
                message: 'Sign in to submit your review.',
                variant: 'warning',
                icon: 'log-in-outline',
            });
            return;
        }
        if (rating === 0) {
            notify({ title: 'Review', message: 'Select a rating to review the itinerary.' });
            return;
        }
        if (!user?.travelerId || !itineraryId) {
            notify({ title: 'Session expired', message: 'Sign in again to submit your review.', variant: 'warning' });
            return;
        }

        setSubmitting(true);
        haptics.light();
        try {
            // Upload das fotos locais (uri 'file://' ou 'blob:') antes de
            // criar a review — o backend espera URLs públicas (string[]).
            // Fotos que já são URL pública (http/https) passam direto.
            const uploadedPhotos: string[] = [];
            for (let i = 0; i < photos.length; i++) {
                const p = photos[i];
                if (typeof p !== 'string' || !p) continue;
                if (/^https?:\/\//i.test(p)) {
                    uploadedPhotos.push(p);
                    continue;
                }
                try {
                    // Preserva a extensão real do arquivo (heic/heif/png/jpg...)
                    // — extrai do URI quando possível para o backend receber
                    // o MIME correto e renderizar o preview certo.
                    const cleaned = p.split('?')[0].split('#')[0];
                    const ext = cleaned.match(/\.([a-z0-9]+)$/i)?.[1]?.toLowerCase() || 'jpg';
                    const name = `review-${Date.now()}-${i}.${ext}`;
                    const url = await uploadFile(p, accessToken, name);
                    uploadedPhotos.push(url);
                } catch (uploadErr: any) {
                    console.error('[write-review] erro no upload de foto:', uploadErr);
                    throw new Error("We couldn't upload one of the photos. Please try again.");
                }
            }

            const payload = {
                rating,
                comment: text.trim(),
                photos: uploadedPhotos,
            };
            let savedReview;
            if (existingReview?.id) {
                const resp = await updateItineraryReview(existingReview.id, payload, accessToken);
                savedReview = resp.review;
            } else {
                const resp = await submitItineraryReview(
                    {
                        itineraryId,
                        ...payload,
                    },
                    accessToken,
                );
                savedReview = resp.review;
            }
            setExistingReview(savedReview);
            setPhotos(savedReview.photos || uploadedPhotos);
            haptics.success?.();
            notify({
                variant: 'success',
                title: existingReview ? 'Review updated successfully.' : 'Review submitted successfully.',
                message: existingReview
                    ? 'Your changes were saved.'
                    : 'Thanks for sharing your experience. Your review helps other travelers.',
                onDismiss: () =>
                    router.replace({ pathname: '/purchased-itinerary/[id]', params: { id: itineraryId } } as any),
            });
        } catch (err: any) {
            haptics.error?.();
            const msg: string = err?.message || "We couldn't submit your review.";
            // Tratamento amigável dos 3 erros mais comuns do backend.
            if (msg.includes('already reviewed')) {
                notify({
                    title: 'Review',
                    message: "You've already reviewed this itinerary.",
                    onDismiss: () => safeBack(router, '/(tabs)/my-trips'),
                });
            } else if (msg.includes('Only people who purchased')) {
                notify({
                    title: 'Review unavailable',
                    message: 'Only people who purchased this itinerary can review it.',
                });
            } else if (msg.includes('own itineraries') || msg.includes('Creators')) {
                notify({ title: 'Review unavailable', message: "Creators can't review their own itineraries." });
            } else {
                notify({ title: 'Error', message: msg, variant: 'error' });
            }
        } finally {
            setSubmitting(false);
        }
    };

    if (authLoading || loadingItinerary)
        return (
            <Page>
                <Loading label="Loading review…" />
            </Page>
        );
    if (loadError || !itinerary)
        return (
            <Page>
                <Blank
                    icon="Star"
                    title="Itinerary unavailable"
                    text={loadError || 'Choose an itinerary from your library.'}
                    action={loadError ? 'Try again' : 'My itineraries'}
                    onPress={() => (loadError ? setReloadKey((k) => k + 1) : router.push('/my-trips'))}
                />
            </Page>
        );
    return (
        <Page fallback="/my-trips">
            <Head title="Review your trip" eyebrow={existingReview ? 'Edit review' : 'Verified purchase'} />
            <Split
                left={
                    <Box>
                        <LinkRow
                            title={itinerary.title}
                            image={getCoverImages(itinerary)[0]}
                            sub={[itinerary.destination, itinerary.country, itinerary.creator?.name]
                                .filter(Boolean)
                                .join(' · ')}
                        />
                        <H3>How was your experience?</H3>
                        <Actions>
                            {starScales.map((scale, i) => (
                                <TouchableOpacity
                                    key={i}
                                    accessibilityLabel={i + 1 + ' stars'}
                                    onPress={() => handleStarPress(i + 1)}
                                    style={{
                                        minHeight: 44,
                                        minWidth: 44,
                                        justifyContent: 'center',
                                        alignItems: 'center',
                                    }}
                                >
                                    <Animated.View style={{ transform: [{ scale }] }}>
                                        <Ic
                                            name="Star"
                                            size={28}
                                            color={C.green}
                                            fill={rating > i ? C.green : 'none'}
                                        />
                                    </Animated.View>
                                </TouchableOpacity>
                            ))}
                        </Actions>
                        <Small>{STAR_LABELS[rating]}</Small>
                        <Field
                            multiline
                            label="Your experience"
                            maxLength={1000}
                            value={text}
                            onChangeText={setText}
                            hint={text.length + '/1000'}
                            placeholder="Tell us about your experience"
                        />
                        <H3>Trip photos</H3>
                        <Small>Add up to 5 photos to help other travelers (optional).</Small>
                        <Actions>
                            {photos.map((uri, i) => (
                                <TouchableOpacity
                                    key={i}
                                    accessibilityLabel={'Remove photo ' + (i + 1)}
                                    onPress={() => removePhoto(i)}
                                >
                                    <Image source={{ uri }} style={{ height: 76, width: 76, borderRadius: 10 }} />
                                    <Small>Remove</Small>
                                </TouchableOpacity>
                            ))}
                            {photos.length < 5 && (
                                <Btn label="Add photos" icon="Camera" soft onPress={handlePickPhoto} />
                            )}
                        </Actions>
                        <Btn
                            label={submitting ? 'Sending...' : existingReview ? 'Update review' : 'Submit review'}
                            disabled={submitting}
                            onPress={handleSubmit}
                        />
                    </Box>
                }
                right={
                    <Box>
                        <H3 first>Review preview</H3>
                        <LinkRow
                            title={user?.name || 'Traveler'}
                            sub="Today · Verified purchase"
                            right={rating ? rating + ' / 5' : ''}
                        />
                        <P>{text.trim()}</P>
                        <Actions>
                            {photos.map((uri, i) => (
                                <Image key={i} source={{ uri }} style={{ height: 76, width: 76, borderRadius: 10 }} />
                            ))}
                        </Actions>
                    </Box>
                }
            />
        </Page>
    );
}
