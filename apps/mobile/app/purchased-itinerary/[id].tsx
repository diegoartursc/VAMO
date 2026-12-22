import React, { useState, useEffect, useRef } from 'react';
import { View, Text, Image, StyleSheet, ScrollView, Pressable, TouchableOpacity } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
    Actions,
    Blank,
    Btn,
    Box,
    C,
    Dialog,
    DialogTitle,
    DISPLAY,
    Field,
    Fold,
    H3,
    Ic,
    LinkRow,
    Loading,
    MobileHeader,
    P,
    Page,
    SANS,
    SheetOption,
    Small,
    T,
    useV6,
    V6Icon,
} from '../../src/components/v6';
import { useRoute } from '../../src/features/route-versioning/useRoute';
import { MergedItem, MergedDay } from '../../src/features/route-versioning/mergeEngine';
import ItemCard, { pickDisplayCost } from '../../src/features/route-versioning/ItemCard';
import NotesCard from '../../src/features/route-versioning/NotesCard';
import {
    EMPTY_JOURNAL,
    loadJournal,
    saveJournal,
    dateOfDay,
    TripJournal,
    centsFrom,
} from '../../src/utils/tripJournal';
import { getAllPhotos, getAllMedia } from '../../src/utils/itineraryMedia';
import { formatTimeForDisplay } from '@vamo/shared/itinerary';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { theme } from '../../src/theme/theme';
import { haptics } from '../../src/services/haptics';
import { getReviews } from '../../src/services/api';
import { CoverCarousel } from '../../src/components/common/CoverCarousel';
import { getCoverImages } from '../../src/utils/itineraryMedia';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getPurchasedItineraryDetail, getCurrencyRates } from '../../src/services/api';
import { useAuth } from '../../src/contexts/AuthContext';
import BudgetSummaryCard from '../../src/components/dashboard/BudgetSummaryCard';
import PeopleSimulator from '../../src/components/dashboard/PeopleSimulator';
import MediaLightbox from '../../src/components/common/MediaLightbox';
import {
    getCostReferences,
    calculateBudgetSummary,
    formatMoney,
    type CostReferencesGroup,
} from '@vamo/shared/itinerary';
import { openExternalUrl as openSafeExternalUrl } from '../../src/utils/externalLinks';
import TripCenter from '../../src/features/trip-center/TripCenter';
import { PdfExportSheet, exportRoutePdf } from '../../src/features/route-versioning';
import { notify } from '../../src/utils/notify';

import { getTripChecklist, getTripFiles } from '../../src/services/tripCenter';
import { convertToBase, summarizeInBase } from '../../src/utils/currencyConversion';
import { useShareItinerary } from '../../src/hooks/useShareItinerary';
import { BASE_CURRENCY } from '@vamo/shared/itinerary';
import { resolveCreatorId } from '../../src/utils/creatorProfile';

export default function PurchasedItineraryScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { user, accessToken, isLoading } = useAuth();
    const router = useRouter();
    if (isLoading)
        return (
            <Page>
                <Loading label="Loading itinerary…" />
            </Page>
        );
    if (!user || !accessToken)
        return (
            <Page>
                <Blank
                    icon="LockKeyhole"
                    title="Sign in"
                    text="Sign in to access this purchased itinerary."
                    action="Sign in"
                    onPress={() =>
                        router.push({ pathname: '/login', params: { next: '/purchased-itinerary/' + id } })
                    }
                />
            </Page>
        );
    return <Purchase key={user.travelerId + ':' + id} id={id} travelerId={user.travelerId} token={accessToken} />;
}

function Purchase({ id, travelerId, token }: { id: string; travelerId: string; token: string }) {
    const [data, setData] = useState<any>();
    const [retry, setRetry] = useState(0);
    const [error, setError] = useState('');
    const router = useRouter();
    useEffect(() => {
        let active = true;
        setError('');
        Promise.all([getPurchasedItineraryDetail(id, token), loadJournal(travelerId, id)])
            .then(([itinerary, journal]) => {
                if (!active) return;
                if (!itinerary) setError("This itinerary isn't unlocked for this account.");
                else setData({ itinerary, journal: journal ?? EMPTY_JOURNAL });
            })
            .catch(() => {
                if (active) setError("We couldn't load the purchased itinerary.");
            });
        return () => {
            active = false;
        };
    }, [retry, id, token, travelerId]);
    if (error)
        return (
            <Page>
                <Blank
                    icon="BookOpen"
                    title="Itinerary unavailable"
                    text={error}
                    action="Try again"
                    onPress={() => setRetry(retry + 1)}
                />
                <Btn soft label="My itineraries" onPress={() => router.replace('/my-trips')} />
            </Page>
        );
    if (!data)
        return (
            <Page>
                <Loading label="Loading itinerary…" />
            </Page>
        );
    return <Reader id={id} itinerary={data.itinerary} initial={data.journal} travelerId={travelerId} />;
}

const sections = ['Day by day', 'Guide', 'Checklist', 'Trip kit', 'Photos', 'Options'] as const;
type Tab = (typeof sections)[number];
const icons: V6Icon[] = ['Map', 'BookOpen', 'Check', 'Backpack', 'Camera', 'SlidersHorizontal'];
const title = (d: MergedDay) => d.title?.trim() || 'Day ' + d.position;
const stopId = (d: MergedDay, a: MergedItem, i: number) => d.key + ':' + (a.addedId || a.originalId || i);
const clean = (v?: string) => (v?.trim() && v.trim().length > 1 ? v.trim() : '');
function Reader({
    id,
    itinerary,
    initial,
    travelerId,
}: {
    id: string;
    itinerary: any;
    initial: TripJournal;
    travelerId: string;
}) {
    const router = useRouter();
    const { mobile, pad, clamp } = useV6();
    const { accessToken, user, isLoading: authLoading } = useAuth();
    const route = useRoute(id, itinerary);
    const [mine, setMine] = useState(false);
    const [tab, setTab] = useState<Tab | null>(null);
    const [panel, setPanel] = useState('');
    const [date, setDate] = useState(initial.arrival);
    const [query, setQuery] = useState('');
    const [journal, setJournal] = useState(initial);
    const latest = useRef(initial);
    const writing = useRef(Promise.resolve());
    const update = (patch: Partial<TripJournal>) => {
        const next = { ...latest.current, ...patch };
        latest.current = next;
        setJournal(next);
        writing.current = writing.current
            .then(() => saveJournal(travelerId, id, next))
            .catch(() => {
                notify({
                    title: 'Changes not saved',
                    message: 'Check available storage on this device.',
                    variant: 'error',
                });
            });
    };
    const scroll = useRef<ScrollView>(null);
    const top = useRef(0);
    const go = (t: Tab) => {
        setPanel('');
        setTab(t);
        requestAnimationFrame(() => scroll.current?.scrollTo({ y: top.current, animated: false }));
    };
    const jump = (i: number) => {
        update({ day: i });
        go('Day by day');
    };
    const mergedItinerary = mine ? route.personal : route.original;
    const days = mergedItinerary.days;
    const dayIndex = Math.min(journal.day, Math.max(days.length - 1, 0));
    const day = days[dayIndex],
        next = days[dayIndex + 1];
    const sparse = !days.some(
        (d) => clean(d.description) || clean(d.summary) || d.activities.some((a) => clean(a.data?.title)),
    );
    const current = tab ?? (sparse ? 'Guide' : 'Day by day');
    const [pdfSheetVisible, setPdfSheetVisible] = useState(false);
    const [currencyRates, setCurrencyRates] = useState<Record<string, number>>({});
    const [peopleCount, setPeopleCount] = useState<number>(1);
    // ─── Share hook (chamado no topo — regra dos hooks) ──────
    // O link rastreável aponta SEMPRE pra página pública do roteiro original.
    // NUNCA expõe "Minha versão" / dados privados do comprador. O backend
    // também recusa (403) quando allowShare=false ou status não-público.
    const { share: shareItineraryAction, isSharing: isShareInProgress } = useShareItinerary({
        itineraryId: (id as string) || '',
        title: itinerary?.title || '',
        destination: itinerary?.destination ?? null,
        country: itinerary?.country ?? null,
        allowShare: itinerary?.allowShare !== false,
        isShareable: String(itinerary?.status || '').toUpperCase() === 'ACTIVE',
        surface: 'purchased_itinerary',
        actorRole: 'traveler',
        saleId: (itinerary as any)?.purchaseId ?? null,
    });
    /** Avaliação real (vinda da API) deste usuário pra este roteiro.
     *  `null` = ainda não carregou; `undefined` = carregou e usuário ainda
     *  não avaliou; objeto = review existente. */
    const [userReview, setUserReview] = useState<any | null | undefined>(null);

    // Carrega review do usuário a partir da API (substitui o mock antigo)
    useEffect(() => {
        if (authLoading) return;
        if (!id || !user?.travelerId) {
            setUserReview(undefined);
            return;
        }
        let mounted = true;
        getReviews({ itineraryId: id })
            .then(({ reviews }) => {
                if (!mounted) return;
                const mine = reviews.find((r: any) => r.travelerId === user.travelerId);
                setUserReview(mine ?? undefined);
            })
            .catch(() => {
                if (mounted) setUserReview(undefined);
            });
        return () => {
            mounted = false;
        };
    }, [authLoading, id, user?.travelerId]);
    const toBase = (value: string | number, currency: string): string | null => {
        const n = typeof value === 'number' ? value : parseFloat(String(value)) || 0;
        if (n <= 0) return formatMoney(0);
        const converted = convertToBase(n, currency, currencyRates);
        if (converted === null) return null;
        return formatMoney(converted);
    };

    /** Quantidade de pessoas escolhida pelo comprador pra este roteiro. */
    const peopleCountStorageKey = user?.travelerId && id ? `@vamo_people_count:${user.travelerId}:${id}` : null;

    // Carrega quantidade de pessoas salva
    useEffect(() => {
        if (!peopleCountStorageKey) return;
        AsyncStorage.getItem(peopleCountStorageKey)
            .then((raw) => {
                const n = parseInt(raw || '', 10);
                if (Number.isFinite(n) && n >= 1) setPeopleCount(n);
            })
            .catch(() => {
                /* ignora */
            });
    }, [peopleCountStorageKey]);

    const updatePeopleCount = (n: number) => {
        setPeopleCount(n);
        if (peopleCountStorageKey) {
            AsyncStorage.setItem(peopleCountStorageKey, String(n)).catch((err) =>
                console.warn('[peopleCount] falha ao salvar:', err),
            );
        }
    };
    const openExternalUrl = async (url?: string) => {
        haptics.light();
        await openSafeExternalUrl(url, {
            invalidMessage: "This item doesn't have a valid link yet.",
            fallbackMessage: "We couldn't open this link on your device.",
        });
    };

    const handleShare = () => {
        haptics.light();
        shareItineraryAction();
    };
    const handlePdfSelect = async (variant: 'original' | 'personalized') => {
        haptics.light();
        try {
            const generatedAtISO = new Date().toISOString();
            const snapshot = route.snapshot,
                merged = route.personal;
            let travelerChecklist, travelerFiles;
            if (variant === 'personalized' && accessToken) {
                [travelerChecklist, travelerFiles] = await Promise.all([
                    getTripChecklist(id as string, accessToken),
                    getTripFiles(id as string, accessToken),
                ]);
            }
            await exportRoutePdf({
                itinerary: snapshot || itinerary,
                merged: variant === 'personalized' ? (merged ?? undefined) : undefined,
                variant,
                generatedAtISO,
                rates: currencyRates,
                travelerChecklist: variant === 'personalized' ? travelerChecklist : undefined,
                travelerFiles: variant === 'personalized' ? travelerFiles : undefined,
            });
        } catch (e: any) {
            notify({
                title: "Couldn't export",
                message: e?.message || 'Please try again in a moment.',
                variant: 'error',
            });
        }
    };
    useEffect(() => {
        let live = true;
        getCurrencyRates()
            .then((r) => {
                if (live) setCurrencyRates(r);
            })
            .catch(() => {});
        return () => {
            live = false;
        };
    }, []);
    const [expense, setExpense] = useState('');
    const [amount, setAmount] = useState('');
    const [limit, setLimit] = useState(initial.limitCents ? String(initial.limitCents / 100) : '');
    const [photo, setPhoto] = useState('');
    const { w } = useV6();
    if (route.loading)
        return (
            <Page>
                <Loading label="Loading itinerary…" />
            </Page>
        );
    if (route.loadError || !route.snapshot)
        return (
            <Page>
                <Blank
                    icon="BookOpen"
                    title="Couldn’t open the original"
                    text={route.loadError || 'Your itinerary could not be loaded.'}
                    action="Try again"
                    onPress={route.reload}
                />
            </Page>
        );
    const media = getAllMedia(itinerary);
    const photos = getAllPhotos(itinerary).map((x) => x.url);
    const cover = getCoverImages(itinerary)[0] || photos[0];
    const hero = photos[dayIndex % photos.length] || cover;
    const author = itinerary.creator?.traveler?.name || itinerary.creator?.name || itinerary.creatorName;
    const name = itinerary.destination || itinerary.title;
    const travelDates = journal.arrival
        ? dateOfDay(journal.arrival, 0) + ' – ' + dateOfDay(journal.arrival, Math.max(0, days.length - 1))
        : 'Set travel dates';
    const editDates = () => {
        setDate(journal.arrival);
        setPanel('dates');
    };
    const review = () => {
        setPanel('');
        if (userReview) setPanel('review');
        else router.push({ pathname: '/write-review', params: { itineraryId: id } });
    };
    const library = () => router.push('/my-trips');
    const editDay: MergedItem | undefined = day && {
        kind: 'day',
        originalId: day.originalId,
        addedId: day.addedId,
        source: day.source,
        data: { dayNumber: day.dayNumber, title: day.title, summary: day.summary, description: day.description },
    };
    const controls = (a: MergedItem) =>
        mine && (
            <Actions>
                <Btn soft label="Edit" onPress={() => route.editItem(a)} />
                <Btn soft label={a.addedId ? 'Remove' : 'Hide'} onPress={() => void route.hideItem(a)} />
            </Actions>
        );
    const addDay = () => {
        route.addItem('day', {
            dayNumber:
                1 + Math.max(0, ...days.map((d) => d.dayNumber), ...route.original.days.map((d) => d.dayNumber)),
        });
    };
    const version = () => {
        setPanel('');
        setMine(!mine);
        setTab(current);
    };
    const dayRows = (filter = '') =>
        days.map((d, i) => {
            const dateText = dateOfDay(journal.arrival, i);
            if (
                !('Day ' + (i + 1) + ' ' + dateText + ' ' + title(d))
                    .toLowerCase()
                    .includes(filter.trim().toLowerCase())
            )
                return null;
            const uri = photos[i % photos.length] || cover;
            return (
                <TouchableOpacity
                    key={d.key}
                    onPress={() => jump(i)}
                    style={[
                        styles.row,
                        {
                            gap: 12,
                            padding: 10,
                            borderRadius: 12,
                            backgroundColor: i === dayIndex ? C.chosen : 'transparent',
                        },
                    ]}
                >
                    {uri && (
                        <Image
                            source={{ uri }}
                            style={{ width: w <= 990 ? 38 : 54, height: w <= 990 ? 44 : 54, borderRadius: 10 }}
                        />
                    )}
                    <View style={{ flex: 1 }}>
                        <Small>
                            Day {i + 1}
                            {dateText ? ' · ' + dateText : ''}
                        </Small>
                        <T style={{ fontSize: 14, lineHeight: 19 }}>{title(d)}</T>
                    </View>
                </TouchableOpacity>
            );
        });
    const visibility = (item: MergedItem) => (
        <Btn
            soft
            key={item.originalId}
            label={'Restore ' + (item.data?.name || item.data?.title || item.data?.item || item.kind)}
            onPress={() => void route.restoreItem(item)}
        />
    );
    const count = day?.activities.filter((a, i) => journal.done.includes(stopId(day, a, i))).length;
    const step = (n: number) => (
        <TouchableOpacity
            accessibilityLabel={n > 0 ? 'Next day' : 'Previous day'}
            disabled={!days[dayIndex + n]}
            style={[styles.step, !days[dayIndex + n] && { opacity: 0.35 }]}
            onPress={() => jump(dayIndex + n)}
        >
            <Ic name={n > 0 ? 'ChevronRight' : 'ChevronLeft'} color="#086858" />
        </TouchableOpacity>
    );
    const center = (mode: 'checklist' | 'files') => (
        <TripCenter
            panel={mode}
            itineraryId={id}
            creatorChecklist={route.snapshot?.checklists ?? route.snapshot?.checklist ?? itinerary.checklist ?? []}
            canEdit={route.canEdit}
            creatorChecklistProgress={route.checklistProgress}
            creatorChecklistPending={route.checklistPending}
            onUpdateCreatorChecklistProgress={route.updateChecklistProgress}
        />
    );
    const sectionsGuide = [
        ['flightOutbound', 'Outbound flight'],
        ['flightReturn', 'Return flight'],
        ['accommodations', 'Where to stay'],
        ['attractions', 'Places to visit'],
        ['transports', 'Getting around'],
        ['restaurants', 'Food and drink'],
        ['generalTips', 'Insider tips'],
        ['extraSpendingItems', 'Extra costs'],
    ] as const;
    const creatorId = resolveCreatorId(itinerary);
    const validDate =
        !date ||
        (/^\d{4}-\d{2}-\d{2}$/.test(date) &&
            Number.isFinite(Date.parse(date)) &&
            new Date(date).toISOString().slice(0, 10) === date);
    const spent = journal.expenses.reduce((sum, e) => sum + e.cents, 0);
    const overview = day && (clean(day.description) || clean(day.summary));
    const size = mobile ? 31 : clamp(40, 4.4, 70);
    return (
        <View style={{ flex: 1, backgroundColor: C.paper }}>
            <ScrollView ref={scroll} stickyHeaderIndices={[1]} keyboardShouldPersistTaps="handled">
                <View>
                    <MobileHeader height={54} />
                    <View style={{ paddingHorizontal: pad, paddingTop: mobile ? 14 : 16 }}>
                        <View
                            style={{
                                borderRadius: 16,
                                overflow: 'hidden',
                                backgroundColor: '#092936',
                                justifyContent: 'center',
                                minHeight: mobile ? 135 : clamp(184, 17, 264),
                                paddingHorizontal: mobile ? 16 : '3%',
                                paddingVertical: mobile ? 14 : 28,
                            }}
                        >
                            {hero && (
                                <View style={{ position: 'absolute', right: 0, height: '100%', width: mobile ? '67%' : '63%' }}>
                                    <CoverCarousel
                                        key={hero}
                                        images={[hero]}
                                        fillParent
                                        panEnabled={false}
                                        showCounter={false}
                                        showDots={false}
                                        borderRadius={0}
                                        coverMode={mobile ? 'cover' : 'containWithBlurredBg'}
                                    />
                                </View>
                            )}
                            <LinearGradient
                                colors={['#092936', mobile ? '#092936cc' : '#092936dd', '#09293600']}
                                locations={mobile ? [0.22, 0.48, 0.8] : [0.33, 0.43, 0.75]}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 0 }}
                                style={StyleSheet.absoluteFill}
                            />
                            <View style={{ maxWidth: mobile ? '70%' : '60%' }}>
                                <Text
                                    style={{
                                        color: 'white',
                                        fontFamily: SANS,
                                        fontSize: mobile ? 10 : 13,
                                        textTransform: 'uppercase',
                                        letterSpacing: 1,
                                    }}
                                >
                                    {itinerary.country}　/　{days.length || itinerary.duration} days
                                </Text>
                                <Text
                                    style={{
                                        fontFamily: DISPLAY,
                                        color: 'white',
                                        fontSize: size,
                                        lineHeight: size + 2,
                                        marginTop: mobile ? 5 : 8,
                                        marginBottom: mobile ? 7 : 12,
                                    }}
                                >
                                    {name}
                                </Text>
                                {author && <T style={{ color: 'white', fontSize: mobile ? 11 : 16 }}>By {author}</T>}
                            </View>
                            {hero && (
                                <TouchableOpacity
                                    accessibilityLabel="Open travel photo"
                                    onPress={() => setPhoto(hero)}
                                    style={[
                                        styles.step,
                                        {
                                            position: 'absolute',
                                            bottom: mobile ? 4 : 12,
                                            right: mobile ? 4 : 14,
                                            backgroundColor: '#092936a8',
                                        },
                                    ]}
                                >
                                    <Ic name="Camera" color="#fff" />
                                </TouchableOpacity>
                            )}
                        </View>
                    </View>
                </View>
                <View
                    onLayout={(e) => {
                        top.current = e.nativeEvent.layout.y;
                    }}
                    style={{ backgroundColor: C.paper, paddingHorizontal: pad }}
                >
                    <View
                        style={[
                            styles.row,
                            styles.line,
                            {
                                gap: mobile ? 2 : w <= 990 ? 15 : clamp(14, 3, 48),
                                justifyContent: mobile ? 'space-between' : 'flex-start',
                            },
                        ]}
                    >
                        {sections.map((label, i) => {
                            const active = current === label,
                                color = active ? C.green : '#486366';
                            return (
                                <TouchableOpacity
                                    key={label}
                                    accessibilityRole="button"
                                    accessibilityState={{ selected: active }}
                                    onPress={() => {
                                        if (label === 'Options') setPanel('options');
                                        else go(label);
                                    }}
                                    style={{
                                        flexDirection: mobile ? 'column' : 'row',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        height: mobile ? 61 : 58,
                                        gap: mobile ? 4 : 6,
                                        borderBottomWidth: 3,
                                        paddingTop: 3,
                                        borderColor: active ? color : 'transparent',
                                        marginLeft: i === 5 && !mobile ? 'auto' : 0,
                                    }}
                                >
                                    <Ic name={icons[i]} color={color} size={19} />
                                    <Text
                                        style={{
                                            fontFamily: SANS,
                                            fontSize: mobile ? (w <= 365 ? 10 : 11) : w <= 990 ? 13 : 15,
                                            fontWeight: active ? '700' : '400',
                                            color,
                                        }}
                                    >
                                        {label}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </View>
                <View style={{ paddingHorizontal: pad, paddingBottom: 100, paddingTop: mobile ? 4 : 20 }}>
                    {mine && (
                        <LinkRow
                            title="My version"
                            sub="Your changes stay separate from the original"
                            right="Read original"
                            onPress={version}
                        />
                    )}
                    {current === 'Day by day' &&
                        (day ? (
                            <View
                                style={{ flexDirection: mobile ? 'column' : 'row', justifyContent: 'space-between' }}
                            >
                                <View style={{ width: mobile ? '100%' : '65%' }}>
                                    <View
                                        style={[
                                            styles.row,
                                            styles.line,
                                            { gap: mobile ? 4 : 10, paddingVertical: mobile ? 3 : 10 },
                                        ]}
                                    >
                                        {step(-1)}
                                        <TouchableOpacity
                                            style={[styles.row, { flex: 1, minHeight: 44, gap: 5 }]}
                                            onPress={() => {
                                                setQuery('');
                                                setPanel('days');
                                            }}
                                        >
                                            <Ic name="CalendarDays" color={C.green} size={17} />
                                            <T style={{ color: '#0e625a', flex: 1, fontSize: mobile ? 14 : 16 }}>
                                                Day {dayIndex + 1}
                                                {journal.arrival
                                                    ? ' · ' + dateOfDay(journal.arrival, dayIndex)
                                                    : ' of ' + days.length}
                                            </T>
                                            <Small>All days</Small>
                                            <Ic name="Search" size={16} color={C.green} />
                                        </TouchableOpacity>
                                        {step(1)}
                                    </View>
                                    <Text
                                        accessibilityRole="header"
                                        style={{
                                            fontFamily: DISPLAY,
                                            fontSize: mobile ? clamp(26, 7.5, 34) : clamp(34, 3.5, 56),
                                            color: C.ink,
                                            marginTop: mobile ? 14 : 26,
                                            marginBottom: mobile ? 4 : 12,
                                        }}
                                    >
                                        {title(day)}
                                    </Text>
                                    {overview ? (
                                        mobile && day.activities.length ? (
                                            <Fold title="Day overview">
                                                <P>{overview}</P>
                                            </Fold>
                                        ) : (
                                            <P>{overview}</P>
                                        )
                                    ) : (
                                        !day.activities.length && (
                                            <LinkRow
                                                title="Browse the travel guide"
                                                sub="No schedule supplied for this day."
                                                onPress={() => go('Guide')}
                                            />
                                        )
                                    )}
                                    {!!day.activities.length && (
                                        <Small style={{ marginVertical: 10 }}>
                                            {count} of {day.activities.length} stops completed
                                        </Small>
                                    )}
                                    {day.activities.map((a, i) => {
                                        const v = a.data,
                                            k = stopId(day, a, i),
                                            done = journal.done.includes(k);
                                        return (
                                            <Box
                                                key={k}
                                                style={{
                                                    paddingHorizontal: mobile ? 14 : 22,
                                                    paddingTop: mobile ? 6 : 14,
                                                    paddingBottom: mobile ? 14 : 22,
                                                    marginBottom: 14,
                                                }}
                                            >
                                                <View style={[styles.row, { gap: 8 }]}>
                                                    <Ic name="Clock" color={C.green} size={17} />
                                                    <T style={{ color: C.green, fontSize: 17, fontWeight: '600' }}>
                                                        {v.time ? formatTimeForDisplay(v.time) : 'Flexible'}
                                                    </T>
                                                    {!!v.duration && (
                                                        <Small
                                                            style={{
                                                                flexShrink: 1,
                                                                borderLeftWidth: 1,
                                                                borderColor: C.line,
                                                                paddingLeft: 12,
                                                            }}
                                                        >
                                                            {v.duration}
                                                        </Small>
                                                    )}
                                                    <TouchableOpacity
                                                        accessibilityRole="checkbox"
                                                        accessibilityState={{ checked: done }}
                                                        accessibilityLabel={'Complete stop ' + (i + 1)}
                                                        onPress={() =>
                                                            update({
                                                                done: done
                                                                    ? journal.done.filter((x) => x !== k)
                                                                    : [...journal.done, k],
                                                            })
                                                        }
                                                        style={[
                                                            styles.step,
                                                            { marginLeft: 'auto', backgroundColor: 'transparent' },
                                                        ]}
                                                    >
                                                        <View
                                                            style={{
                                                                width: 24,
                                                                height: 24,
                                                                borderRadius: 12,
                                                                borderWidth: 1.5,
                                                                borderColor: done ? C.green : '#78928e',
                                                                backgroundColor: done ? C.green : 'white',
                                                                alignItems: 'center',
                                                            }}
                                                        >
                                                            {done && <Ic name="Check" color="white" />}
                                                        </View>
                                                    </TouchableOpacity>
                                                </View>
                                                <T
                                                    style={{
                                                        fontSize: mobile ? 18 : 20,
                                                        fontWeight: '500',
                                                        textDecorationLine: done ? 'line-through' : 'none',
                                                    }}
                                                >
                                                    {v.title || 'Activity'}
                                                </T>
                                                {!!(v.location || v.mapLink) && (
                                                    <TouchableOpacity
                                                        style={[styles.row, { gap: 7, minHeight: 38, marginTop: 5 }]}
                                                        onPress={() =>
                                                            openExternalUrl(
                                                                v.mapLink ||
                                                                    'https://www.google.com/maps/search/?api=1&query=' +
                                                                        encodeURIComponent(v.location),
                                                            )
                                                        }
                                                    >
                                                        <Ic name="MapPin" color={C.green} size={16} />
                                                        <T style={{ flexShrink: 1, fontSize: 14, color: '#00675e' }}>
                                                            {v.location || 'Open map'}
                                                        </T>
                                                        <Ic name="ArrowUpRight" color={C.green} size={16} />
                                                    </TouchableOpacity>
                                                )}
                                                {!!v.description && <P>{v.description}</P>}
                                                {!!pickDisplayCost(v) && (
                                                    <Small>Estimated cost · {pickDisplayCost(v)}</Small>
                                                )}
                                                {!!v.tips && (
                                                    <View
                                                        style={{
                                                            backgroundColor: '#eff5ef',
                                                            borderRadius: 10,
                                                            padding: mobile ? 12 : 18,
                                                            marginTop: mobile ? 12 : 18,
                                                        }}
                                                    >
                                                        <T
                                                            style={{
                                                                fontSize: 14,
                                                                color: C.green,
                                                                fontWeight: '600',
                                                            }}
                                                        >
                                                            {author ? author.split(' ')[0] + '’s tip' : 'Travel tip'}
                                                        </T>
                                                        <T style={{ fontSize: mobile ? 14 : 15, color: '#264e48' }}>
                                                            {v.tips}
                                                        </T>
                                                    </View>
                                                )}
                                                {controls(a)}
                                            </Box>
                                        );
                                    })}
                                    {mine && (
                                        <>
                                            <Actions>
                                                <Btn
                                                    label="+ Activity"
                                                    onPress={() =>
                                                        route.addItem('dayActivity', { dayNumber: day.dayNumber })
                                                    }
                                                />
                                                <Btn soft label="Edit day" onPress={() => route.editItem(editDay!)} />
                                                <Btn soft label="+ Day" onPress={addDay} />
                                            </Actions>
                                            <Actions>
                                                <Btn
                                                    soft
                                                    disabled={!dayIndex}
                                                    label="Move up"
                                                    onPress={() => void route.moveDay(day, 'up')}
                                                />
                                                <Btn
                                                    soft
                                                    disabled={!next}
                                                    label="Move down"
                                                    onPress={() => void route.moveDay(day, 'down')}
                                                />
                                                <Btn
                                                    soft
                                                    label={day.addedId ? 'Remove' : 'Hide'}
                                                    onPress={() => void route.hideItem(editDay!)}
                                                />
                                            </Actions>
                                            {route.personal.hidden.map(visibility)}
                                        </>
                                    )}
                                    <Fold
                                        key={day.key}
                                        title={
                                            'My notes for day ' +
                                            (dayIndex + 1) +
                                            (journal.memos[day.key] ? ' · Saved' : '')
                                        }
                                    >
                                        <Field
                                            label="Day notes"
                                            multiline
                                            placeholder="Add a reminder…"
                                            value={journal.memos[day.key] || ''}
                                            onChangeText={(t) =>
                                                update({ memos: { ...journal.memos, [day.key]: t } })
                                            }
                                        />
                                        <Small>Saved automatically on this device</Small>
                                    </Fold>
                                    {next ? (
                                        <TouchableOpacity
                                            onPress={() => jump(dayIndex + 1)}
                                            style={[
                                                styles.row,
                                                {
                                                    marginTop: 22,
                                                    padding: 18,
                                                    backgroundColor: C.dark,
                                                    borderRadius: 12,
                                                },
                                            ]}
                                        >
                                            <View style={{ flex: 1 }}>
                                                <Small style={{ color: '#b2dfcf' }}>Next · Day {dayIndex + 2}</Small>
                                                <T style={{ color: 'white' }}>{title(next)}</T>
                                            </View>
                                            <Ic name="ArrowRight" color="white" />
                                        </TouchableOpacity>
                                    ) : (
                                        <Btn label="Rate this itinerary" onPress={review} />
                                    )}
                                </View>
                                {!mobile && (
                                    <View style={{ width: '32%' }}>
                                        <LinkRow title={travelDates} onPress={editDates} />
                                        {dayRows()}
                                    </View>
                                )}
                            </View>
                        ) : (
                            <>
                                <Blank
                                    icon="Map"
                                    title="No schedule supplied"
                                    text="Explore the travel guide or plan your own days."
                                    action="Browse the travel guide"
                                    onPress={() => go('Guide')}
                                />
                                {mine && (
                                    <>
                                        <Btn label="+ Day" onPress={addDay} />
                                        {route.personal.hidden.map(visibility)}
                                    </>
                                )}
                            </>
                        ))}
                    {current === 'Guide' && (
                        <View style={styles.narrow}>
                            <H3 first>{itinerary.title}</H3>
                            <P>{itinerary.description}</P>
                            <Small>
                                {[
                                    itinerary.destination,
                                    itinerary.country,
                                    itinerary.tripStartDate?.slice(0, 10),
                                    itinerary.tripEndDate?.slice(0, 10),
                                ]
                                    .filter(Boolean)
                                    .join(' · ')}
                            </Small>
                            {!!itinerary.highlights?.length && (
                                <Fold title="Highlights">
                                    {itinerary.highlights.map((h: any, i: number) => (
                                        <P key={i}>{h.label || String(h)}</P>
                                    ))}
                                </Fold>
                            )}
                            {sectionsGuide.map(([key, label]) => {
                                const group = mergedItinerary[key];
                                const list = Array.isArray(group) ? group : group ? [group] : [];
                                if (!list.length && !mine) return null;
                                return (
                                    <Fold title={label + ' · ' + list.length} key={key}>
                                        {list.map((item, i) => (
                                            <View key={item.addedId || item.originalId || i}>
                                                <ItemCard merged={item} showBadge={mine} />
                                                {controls(item)}
                                            </View>
                                        ))}
                                        {mine && (!list.length || Array.isArray(group)) && (
                                            <Btn soft label={'+ ' + label} onPress={() => route.addItem(key)} />
                                        )}
                                    </Fold>
                                );
                            })}
                            {!!itinerary.flightInfo?.totalPrice && (
                                <P>Round trip · {String(itinerary.flightInfo.totalPrice)}</P>
                            )}
                            {!!itinerary.receiveList?.length && (
                                <Fold title="What you received">
                                    {itinerary.receiveList.map((r: any, i: number) => (
                                        <P key={i}>{r.label || String(r)}</P>
                                    ))}
                                </Fold>
                            )}
                            {mine && (
                                <>
                                    {route.personal.hidden.map(visibility)}
                                    <NotesCard value={route.personal.notes} onChange={route.saveNotes} />
                                </>
                            )}
                            <LinkRow title={mine ? 'Read original' : 'Customize my copy'} onPress={version} />
                        </View>
                    )}
                    {current === 'Checklist' && <View style={styles.narrow}>{center('checklist')}</View>}
                    {current === 'Trip kit' && (
                        <View style={styles.narrow}>
                            <H3 first>Trip kit</H3>
                            <LinkRow title={travelDates} onPress={editDates} />
                            <Fold title="Places">
                                <P>Open directions for each stop.</P>
                                {days.flatMap((d) =>
                                    d.activities
                                        .filter((a) => a.data.location || a.data.mapLink)
                                        .map((a, i) => (
                                            <LinkRow
                                                key={stopId(d, a, i)}
                                                title={a.data.title}
                                                sub={a.data.location}
                                                onPress={() =>
                                                    openExternalUrl(
                                                        a.data.mapLink ||
                                                            'https://www.google.com/maps/search/?api=1&query=' +
                                                                encodeURIComponent(a.data.location),
                                                    )
                                                }
                                            />
                                        )),
                                )}
                            </Fold>
                            <Fold title="Trip files">{center('files')}</Fold>
                            <Fold title="My budget">
                                <P>
                                    {formatMoney(spent / 100)} spent
                                    {journal.limitCents ? ' of ' + formatMoney(journal.limitCents / 100) : ''}
                                </P>
                                <Field
                                    label={'Budget limit (' + BASE_CURRENCY + ')'}
                                    value={limit}
                                    keyboardType="decimal-pad"
                                    onChangeText={setLimit}
                                />
                                <Btn
                                    soft
                                    label="Save limit"
                                    disabled={!!limit && !centsFrom(limit)}
                                    onPress={() => update({ limitCents: centsFrom(limit) || 0 })}
                                />
                                {journal.expenses.map((e, i) => (
                                    <LinkRow
                                        key={i}
                                        title={e.label}
                                        sub={'Day ' + (e.day + 1) + ' · ' + formatMoney(e.cents / 100)}
                                        right="Remove"
                                        onPress={() =>
                                            update({ expenses: journal.expenses.filter((_, j) => j !== i) })
                                        }
                                    />
                                ))}
                                <Field
                                    label={'Expense · Day ' + (dayIndex + 1)}
                                    value={expense}
                                    onChangeText={setExpense}
                                />
                                <Field
                                    label={'Amount (' + BASE_CURRENCY + ')'}
                                    keyboardType="decimal-pad"
                                    value={amount}
                                    onChangeText={setAmount}
                                />
                                <Btn
                                    label="+ Add expense"
                                    disabled={!expense.trim() || !centsFrom(amount)}
                                    onPress={() => {
                                        update({
                                            expenses: [
                                                ...journal.expenses,
                                                { day: dayIndex, label: expense.trim(), cents: centsFrom(amount)! },
                                            ],
                                        });
                                        setExpense('');
                                        setAmount('');
                                    }}
                                />
                                <Small>Saved on this device</Small>
                            </Fold>
                            <Fold title="Itinerary costs & budget" open>
                                {(() => {
                                    // Helper: extrai array do merged se houver, senão cai no itinerary original.
                                    // mergedItinerary tem shape MergedItinerary com arrays de MergedItem
                                    // onde cada MergedItem.data é o objeto que `getCostReferences` espera.
                                    const useMerged = mergedItinerary !== null;
                                    const accommodations = useMerged
                                        ? mergedItinerary!.accommodations.map((m) => m.data)
                                        : itinerary.accommodations;
                                    const attractions = useMerged
                                        ? mergedItinerary!.attractions.map((m) => m.data)
                                        : itinerary.attractions;
                                    const transports = useMerged
                                        ? mergedItinerary!.transports.map((m) => m.data)
                                        : itinerary.transports;
                                    const restaurants = useMerged
                                        ? mergedItinerary!.restaurants.map((m) => m.data)
                                        : itinerary.restaurants;
                                    const extraSpendingItems = useMerged
                                        ? mergedItinerary!.extraSpendingItems.map((m) => m.data)
                                        : itinerary.extraSpendingItems;
                                    // Flight cost ainda vem do snapshot original — viajante hoje
                                    // não tem campo `cost` no FieldSpec FLIGHT (ver itemFields.ts).
                                    // Quando habilitarmos, basta ler de `mergedItinerary.flightOutbound?.data.cost`.
                                    const costForm = {
                                        accommodations,
                                        attractions,
                                        transports,
                                        restaurants,
                                        extraSpendingItems,
                                        flightCost: itinerary.flightInfo?.cost,
                                        flightSpending: itinerary.flightInfo?.spending,
                                    };
                                    const summary = calculateBudgetSummary(costForm as any);
                                    // Total agregado À PROVA DE MULTI-MOEDA.
                                    // `calculateBudgetSummary` soma os valores BRUTOS e rotula
                                    // com a moeda dominante — o que gera totais absurdos quando
                                    // o roteiro mistura moedas (ex.: um item JPY 12.000 somado a
                                    // um item A$ 2.000 vira "A$ 14.000"). Aqui convertemos o
                                    // valor POR PESSOA de cada item para AUD (moeda de referência
                                    // do mercado) usando as MESMAS taxas do admin (`currencyRates`)
                                    // que alimentam a conversão "≈ A$" item-a-item, e somamos.
                                    // Itens já em AUD passam intactos. Moeda sem taxa NÃO
                                    // entra no agregado como se tivesse paridade 1:1.
                                    const costItems = getCostReferences(costForm as any).flatMap((g) => g.items);
                                    const converted = summarizeInBase(
                                        costItems.map((it) => ({
                                            amount: it.amountPerPerson,
                                            currency: it.currency,
                                        })),
                                        currencyRates,
                                    );
                                    const summaryConverted = {
                                        ...summary,
                                        totalInformed: converted.totalBase,
                                        currency: BASE_CURRENCY,
                                    };
                                    return (
                                        <>
                                            {converted.missingCurrencies.length === 0 ? (
                                                <>
                                                    <BudgetSummaryCard
                                                        form={costForm as any}
                                                        summary={summaryConverted}
                                                        variant="purchased"
                                                        hideWhenEmpty
                                                    />
                                                    <PeopleSimulator
                                                        totalPerPerson={summaryConverted.totalInformed}
                                                        currency={summaryConverted.currency}
                                                        value={peopleCount}
                                                        onChange={updatePeopleCount}
                                                    />
                                                </>
                                            ) : (
                                                <View style={styles.currencyWarning}>
                                                    <Ionicons
                                                        name="alert-circle-outline"
                                                        size={16}
                                                        color={theme.colors.warning}
                                                    />
                                                    <Text style={styles.currencyWarningText}>
                                                        Total in {BASE_CURRENCY} unavailable: missing exchange rate
                                                        for {converted.missingCurrencies.join(', ')}. The original
                                                        amounts are still listed below.
                                                    </Text>
                                                </View>
                                            )}
                                        </>
                                    );
                                })()}

                                {/* Referência de Gastos por Pessoa — item-a-item (espelha Detalhes).
                            Reflete edições do viajante: lê do merged quando disponível
                            (mesma lógica de fallback do BudgetSummaryCard acima). */}
                                {(() => {
                                    const useMerged = mergedItinerary !== null;
                                    const costGroups = getCostReferences({
                                        accommodations: useMerged
                                            ? mergedItinerary!.accommodations.map((m) => m.data)
                                            : itinerary.accommodations,
                                        attractions: useMerged
                                            ? mergedItinerary!.attractions.map((m) => m.data)
                                            : itinerary.attractions,
                                        transports: useMerged
                                            ? mergedItinerary!.transports.map((m) => m.data)
                                            : itinerary.transports,
                                        restaurants: useMerged
                                            ? mergedItinerary!.restaurants.map((m) => m.data)
                                            : itinerary.restaurants,
                                        extraSpendingItems: useMerged
                                            ? mergedItinerary!.extraSpendingItems.map((m) => m.data)
                                            : itinerary.extraSpendingItems,
                                        flightCost: itinerary.flightInfo?.cost,
                                        flightSpending: itinerary.flightInfo?.spending,
                                    } as any);
                                    if (costGroups.length === 0) return null;

                                    const MODULE_IONICONS: Record<CostReferencesGroup['moduleKey'], any> = {
                                        voo: 'airplane-outline',
                                        hospedagem: 'home-outline',
                                        passeios: 'camera-outline',
                                        transporte: 'navigate-outline',
                                        restaurantes: 'restaurant-outline',
                                        gastos_extras: 'wallet-outline',
                                    };

                                    return (
                                        <View style={{ marginTop: 16 }}>
                                            <Text style={styles.costRefTitle}>Per-Person Cost Reference</Text>
                                            {costGroups.map((group) => (
                                                <View key={group.moduleKey} style={styles.costRefGroup}>
                                                    <View style={styles.costRefGroupHeader}>
                                                        <Ionicons
                                                            name={MODULE_IONICONS[group.moduleKey]}
                                                            size={14}
                                                            color={theme.colors.primary}
                                                        />
                                                        <Text style={styles.costRefGroupTitle}>
                                                            {group.moduleLabel}
                                                        </Text>
                                                    </View>
                                                    {group.items.map((item, idx) => {
                                                        const isVerified = item.disclosureType === 'verified';
                                                        const proofOk =
                                                            item.hasProof &&
                                                            (item.proofStatus === 'uploaded' ||
                                                                item.proofStatus === 'pending_review' ||
                                                                item.proofStatus === 'approved');
                                                        const showVerifiedBadge = isVerified && proofOk;
                                                        const isShared = item.sharedByPeople > 1;
                                                        const convertedLabel =
                                                            item.currency !== BASE_CURRENCY
                                                                ? toBase(item.amountPerPerson, item.currency)
                                                                : null;
                                                        return (
                                                            <View key={idx} style={styles.costRefItem}>
                                                                <Text style={styles.costRefItemTitle}>
                                                                    {item.title}
                                                                </Text>
                                                                <Text style={styles.costRefItemValue}>
                                                                    <Text style={{ fontWeight: '700' }}>
                                                                        {formatMoney(
                                                                            item.amountPerPerson,
                                                                            item.currency,
                                                                        )}
                                                                    </Text>
                                                                    {' per person'}
                                                                    {item.currency !== BASE_CURRENCY && (
                                                                        <Text style={styles.costRefItemConverted}>
                                                                            {convertedLabel
                                                                                ? ` ≈ ${convertedLabel}`
                                                                                : ` · ${BASE_CURRENCY} rate unavailable`}
                                                                        </Text>
                                                                    )}
                                                                </Text>
                                                                <Text
                                                                    style={[
                                                                        styles.costRefItemConverted,
                                                                        { marginTop: 2 },
                                                                    ]}
                                                                >
                                                                    {isShared
                                                                        ? `Base: ${formatMoney(item.amountTotal, item.currency)} total ÷ ${item.sharedByPeople} people`
                                                                        : 'Individual cost'}
                                                                </Text>
                                                                <View style={styles.costRefBadgeRow}>
                                                                    <Ionicons
                                                                        name={
                                                                            showVerifiedBadge
                                                                                ? 'shield-checkmark'
                                                                                : 'pricetag-outline'
                                                                        }
                                                                        size={11}
                                                                        color={
                                                                            showVerifiedBadge
                                                                                ? theme.colors.verified
                                                                                : theme.colors.info
                                                                        }
                                                                    />
                                                                    <Text
                                                                        style={[
                                                                            styles.costRefBadgeText,
                                                                            {
                                                                                color: showVerifiedBadge
                                                                                    ? theme.colors.verified
                                                                                    : theme.colors.info,
                                                                            },
                                                                        ]}
                                                                    >
                                                                        {showVerifiedBadge
                                                                            ? 'Verified amount'
                                                                            : 'Estimated amount'}
                                                                    </Text>
                                                                    {showVerifiedBadge &&
                                                                        item.proofStatus === 'approved' && (
                                                                            <Text
                                                                                style={[
                                                                                    styles.costRefBadgeText,
                                                                                    { color: theme.colors.verified },
                                                                                ]}
                                                                            >
                                                                                {' · '}Aprovado pela VAMO
                                                                            </Text>
                                                                        )}
                                                                </View>
                                                            </View>
                                                        );
                                                    })}
                                                </View>
                                            ))}
                                            <Text style={styles.costRefDisclaimer}>
                                                Amounts provided by the creator as a reference. They can vary by
                                                season, exchange rate and availability.
                                            </Text>
                                        </View>
                                    );
                                })()}
                            </Fold>
                        </View>
                    )}
                    {current === 'Photos' && (
                        <>
                            <H3>Travel photos</H3>
                            {!media.length && <P>No photos available.</P>}
                            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                                {media.map((m) => (
                                    <Pressable
                                        key={m.url}
                                        accessibilityLabel={m.type === 'video' ? 'Open video' : 'Open travel photo'}
                                        onPress={() => setPhoto(m.url)}
                                        style={{
                                            width: mobile ? '48%' : '32%',
                                            aspectRatio: 1.3,
                                            backgroundColor: C.dark,
                                            borderRadius: 16,
                                            justifyContent: 'center',
                                            alignItems: 'center',
                                        }}
                                    >
                                        {m.type === 'video' ? (
                                            <T style={{ color: 'white' }}>Play video</T>
                                        ) : (
                                            <Image
                                                source={{ uri: m.url }}
                                                style={{ width: '100%', height: '100%', borderRadius: 16 }}
                                            />
                                        )}
                                    </Pressable>
                                ))}
                            </View>
                            {creatorId && (
                                <LinkRow
                                    title={author || 'Creator'}
                                    sub="Creator profile"
                                    onPress={() => router.push(('/creator/' + creatorId) as any)}
                                />
                            )}
                            <LinkRow title="Rate this itinerary" onPress={review} />
                            <LinkRow title="My itineraries" onPress={library} />
                        </>
                    )}
                </View>
            </ScrollView>
            <Dialog visible={!!panel} sheet onClose={() => setPanel('')}>
                {panel === 'options' && (
                    <>
                        <View style={[styles.row, { gap: 12 }]}>
                            {hero && (
                                <Image source={{ uri: hero }} style={{ width: 54, height: 54, borderRadius: 10 }} />
                            )}
                            <View style={{ flex: 1 }}>
                                <Small>
                                    {itinerary.country} · {days.length || itinerary.duration} days
                                </Small>
                                <DialogTitle>{name}</DialogTitle>
                            </View>
                        </View>
                        <SheetOption
                            icon="SlidersHorizontal"
                            title={mine ? 'Read original' : 'Customize my copy'}
                            sub={
                                mine ? 'Keep your edits for later' : 'Change activities without altering the original'
                            }
                            onPress={version}
                        />
                        <SheetOption
                            icon="CalendarDays"
                            title={journal.arrival ? 'Change dates' : 'Set travel dates'}
                            sub={journal.arrival ? travelDates : 'Add dates to each day'}
                            onPress={editDates}
                        />
                        <SheetOption
                            icon="Backpack"
                            title="Trip kit"
                            sub="Files, places and budget"
                            onPress={() => go('Trip kit')}
                        />
                        {itinerary.allowPdf !== false && (
                            <SheetOption
                                icon="BookOpen"
                                title="Export PDF"
                                sub="Print or save your guide"
                                onPress={() => {
                                    setPanel('');
                                    setPdfSheetVisible(true);
                                }}
                            />
                        )}
                        <SheetOption
                            icon="Star"
                            title="Review this guide"
                            sub="Share your experience"
                            onPress={review}
                        />
                        {itinerary.allowShare !== false && itinerary.status === 'ACTIVE' && (
                            <SheetOption
                                icon="ArrowUpRight"
                                title="Share this itinerary"
                                sub="Share the public preview only"
                                onPress={() => {
                                    setPanel('');
                                    if (!isShareInProgress) handleShare();
                                }}
                            />
                        )}
                        <SheetOption
                            icon="BookOpen"
                            title="My itineraries"
                            sub="Return to your library"
                            onPress={() => {
                                setPanel('');
                                library();
                            }}
                        />
                        <SheetOption
                            icon="Compass"
                            title="Get help"
                            sub="Questions about your purchase"
                            onPress={() => {
                                setPanel('');
                                router.push('/help');
                            }}
                        />
                    </>
                )}
                {panel === 'days' && (
                    <>
                        <DialogTitle>All days</DialogTitle>
                        <Field label="Search days" value={query} onChangeText={setQuery} />
                        {dayRows(query)}
                    </>
                )}
                {panel === 'dates' && (
                    <>
                        <DialogTitle>Set travel dates</DialogTitle>
                        <Field
                            label="Arrival date"
                            placeholder="YYYY-MM-DD"
                            value={date}
                            onChangeText={setDate}
                            error={validDate ? null : 'Enter a valid date as YYYY-MM-DD.'}
                        />
                        <Btn
                            label="Save dates"
                            disabled={!validDate}
                            onPress={() => {
                                update({ arrival: date });
                                setPanel('');
                            }}
                        />
                    </>
                )}
                {panel === 'review' && (
                    <>
                        <DialogTitle>Your review</DialogTitle>
                        <T>{userReview?.rating} / 5</T>
                        <P>{userReview?.text || userReview?.comment}</P>
                        {userReview?.photos?.map((uri: string) => (
                            <Image key={uri} source={{ uri }} style={{ height: 150 }} />
                        ))}
                    </>
                )}
            </Dialog>
            {!!photo && (
                <MediaLightbox
                    media={media}
                    initialIndex={Math.max(
                        0,
                        media.findIndex((m) => m.url === photo),
                    )}
                    title="Travel photos"
                    onClose={() => setPhoto('')}
                />
            )}
            {route.modals}
            <PdfExportSheet
                visible={pdfSheetVisible}
                onClose={() => setPdfSheetVisible(false)}
                onSelect={handlePdfSelect}
                personalizedDisabled={!accessToken}
            />
        </View>
    );
}
const styles = StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center' },
    line: { borderBottomWidth: 1, borderBottomColor: C.line },
    step: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: C.step,
    },
    narrow: { width: '100%', alignSelf: 'center', maxWidth: 790, marginTop: 10 },
    currencyWarning: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 8,
        marginVertical: 12,
        padding: 12,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: theme.colors.warning + '55',
        backgroundColor: theme.colors.warning + '12',
    },
    currencyWarningText: {
        flex: 1,
        fontSize: 12,
        lineHeight: 17,
        color: theme.colors.text.secondary,
    },
    costRefTitle: {
        fontSize: 14,
        fontWeight: '700',
        color: theme.colors.text.primary,
        marginBottom: 10,
    },
    costRefGroup: { marginBottom: 14 },
    costRefGroupHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginBottom: 6,
    },
    costRefGroupTitle: {
        fontSize: 13,
        fontWeight: '700',
        color: theme.colors.text.primary,
    },
    costRefItem: {
        padding: 10,
        marginBottom: 6,
        borderRadius: 10,
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    costRefItemTitle: {
        fontSize: 13,
        fontWeight: '600',
        color: theme.colors.text.primary,
    },
    costRefItemValue: {
        fontSize: 13,
        color: theme.colors.text.secondary,
        marginTop: 2,
    },
    costRefItemConverted: {
        fontSize: 12,
        color: theme.colors.text.tertiary,
    },
    costRefBadgeRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        marginTop: 4,
    },
    costRefBadgeText: {
        fontSize: 11,
        fontWeight: '600',
    },
    costRefDisclaimer: {
        marginTop: 4,
        fontSize: 11,
        fontStyle: 'italic',
        color: theme.colors.text.tertiary,
        lineHeight: 15,
    },
});
