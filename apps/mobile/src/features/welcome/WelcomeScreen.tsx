/**
 * VAMO — Página de boas-vindas (primeira visita no navegador).
 *
 * Explica o que é a VAMO antes de abrir o app. Quem decide quando ela aparece
 * é `firstVisit.ts`. Os roteiros e preços vêm da API; o dia 4 de Tromsø e as
 * fotos fixas foram liberados pela autora (Ana Paula) em 2026-12-21.
 */
import React, { useEffect, useRef, useState } from 'react';
import {
    Image,
    ImageSourcePropType,
    Pressable,
    ScrollView,
    StyleProp,
    StyleSheet,
    Text,
    TextProps,
    TextStyle,
    useWindowDimensions,
    View,
    ViewStyle,
} from 'react-native';
import { Href, Link, useRouter } from 'expo-router';
import { useFonts } from 'expo-font';
import { LinearGradient } from 'expo-linear-gradient';
import { BASE_CURRENCY, CREATOR_SHARE_PERCENT, formatMoney } from '@vamo/shared/itinerary';
import { OPERATED_BY, SUPPORT_EMAIL } from '@vamo/shared/legal';

import VamoButton from '../../components/common/VamoButton';
import VamoLogo from '../../components/common/VamoLogo';
import { Icon, IconName } from '../../components/common/Icons';
import { getItineraries, ItinerarySummary } from '../../services/api';
import { analytics } from '../../services/analytics';
import { getCoverImages } from '../../utils/itineraryMedia';
import { getModuleBadges } from '../../utils/itineraryCardBadges';
import { selectNew } from '../../utils/homeSections';
import { markWelcomeSeen } from './firstVisit';

// Paleta da V6, a mesma da Home.
const INK = '#10343c';
const NIGHT = '#08232c';
const MUTED = '#496466';
const ON_NIGHT = '#dfeae7';
const CREAM = '#fbfaf6';
const SAGE = '#e5efea';
const MINT = '#adf3de';
const TEAL_TEXT = '#006e65';

const FONTS = {
    VamoDisplay: require('../../../assets/editorial/display.ttf'),
    VamoSans: require('../../../assets/editorial/sans.ttf'),
};
const title: TextStyle = { fontFamily: 'VamoDisplay, serif' };
// VamoSans tem um só peso (500); pedir mais faria o navegador engrossar à força.
const strong: TextStyle = { fontFamily: 'VamoSans, sans-serif', fontWeight: '500' };

const STEPS: { icon: IconName; title: string; text: string }[] = [
    { icon: 'search', title: 'Find a trip you’d take', text: 'See who wrote it, how long it lasts, what’s included and the price before you buy.' },
    { icon: 'card', title: 'Buy it once', text: 'Pay by card through Stripe. The itinerary is saved to your account. There’s no subscription.' },
    { icon: 'edit', title: 'Make it your own', text: 'Edit your copy to fit your dates and pace. The creator’s original stays there for reference.' },
];

const QUESTIONS = [
    { title: 'Does VAMO book my flights or hotels?', text: 'No. You’re buying a digital plan. You book flights, hotels and tours yourself, wherever you like.' },
    { title: 'What’s in an itinerary?', text: 'It varies by creator. Each page lists what’s included, such as a daily plan, tours, lodging, restaurants or costs.' },
    { title: 'Can I get a refund?', text: 'Yes, if you ask within 7 days and haven’t opened the full itinerary. Our Refund Policy covers other cases.' },
];

function Body({ style, ...props }: TextProps) {
    return <Text {...props} style={[s.body, style]} />;
}

function Heading({ level, style, ...props }: TextProps & { level: 1 | 2 | 3 }) {
    return <Text {...props} role="heading" aria-level={level} style={[level === 3 ? s.h3 : s.h2, style]} />;
}

function TextLink({ href, label, style, onPress }: {
    href: Href; label: string; style?: StyleProp<TextStyle>; onPress?: () => void;
}) {
    return (
        <Link href={href} asChild onPress={onPress}>
            <Pressable style={s.link}>
                <Text style={[s.body, strong, { color: ON_NIGHT }, style]}>{label}</Text>
            </Pressable>
        </Link>
    );
}

function Photo({ source, label, style, position = 'center' }: {
    source: ImageSourcePropType; label: string; style: StyleProp<ViewStyle>; position?: string;
}) {
    return (
        <View style={[{ overflow: 'hidden' }, style]}>
            <Image
                source={source}
                accessibilityLabel={label}
                resizeMode="cover"
                // objectPosition só existe no web, que é onde esta página aparece.
                style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }, { objectPosition: position } as any]}
            />
        </View>
    );
}

function TripCard({ trip, width }: { trip: ItinerarySummary; width: number }) {
    const cover = getCoverImages(trip)[0];
    const included = getModuleBadges(trip).slice(0, 4).map((m) => m.label).join(', ');
    const place = [trip.destination, trip.country].filter(Boolean).join(', ');
    return (
        <Link href={`/itinerary/${trip.id}` as Href} asChild onPress={markWelcomeSeen}>
            <Pressable style={{ width }}>
                <View style={[s.cover, { height: width * 1.25 }]}>
                    {cover ? <Photo source={{ uri: cover }} label={place} style={StyleSheet.absoluteFill} /> : null}
                </View>
                <View style={s.cardMeta}>
                    <Body style={s.small}>{place}</Body>
                    <Body style={s.small}>{trip.duration} days</Body>
                </View>
                <Text style={s.cardTitle} numberOfLines={3}>{trip.title}</Text>
                {included ? <Body style={[s.small, { marginTop: 8 }]}>Includes {included.toLowerCase()}</Body> : null}
                {trip.creator?.name ? <Body style={[s.small, { marginTop: 4 }]}>By {trip.creator.name}</Body> : null}
                <Body style={[strong, { color: INK, fontSize: 17, marginTop: 10 }]}>
                    {formatMoney(Number(trip.price), trip.currency || BASE_CURRENCY)}
                </Body>
            </Pressable>
        </Link>
    );
}

function Slot({ time, name, detail }: { time: string; name: string; detail?: string }) {
    return (
        <View style={s.slot}>
            <Body style={[strong, { color: TEAL_TEXT, width: 78 }]}>{time}</Body>
            <View style={{ flex: 1 }}>
                <Body style={[{ color: INK }, detail ? strong : null]}>{name}</Body>
                {detail ? <Body style={{ fontSize: 15 }}>{detail}</Body> : null}
            </View>
        </View>
    );
}

export default function WelcomeScreen() {
    const router = useRouter();
    const { width } = useWindowDimensions();
    const [fontsReady, fontsError] = useFonts(FONTS);
    const [trips, setTrips] = useState<ItinerarySummary[] | null>(null);
    const [mine, setMine] = useState(false);
    const howRef = useRef<View>(null);

    const phone = width < 700;
    const gutter = 20; // igual à Home: as duas páginas alinham na mesma margem
    const inner = Math.min(1410, width) - gutter * 2;
    const wrap: ViewStyle = { width: '100%', maxWidth: 1410, alignSelf: 'center', paddingHorizontal: gutter };
    const gap = Math.min(96, Math.max(56, width * 0.07));
    const h2Size = Math.min(52, Math.max(34, width * 0.038));
    const h2: TextStyle = { fontSize: h2Size, lineHeight: Math.ceil(h2Size * 1.08) };
    const h1Size = phone ? Math.min(60, width * 0.122) : Math.min(92, width * 0.062);
    const columns = width >= 900 ? 4 : 2;
    const cardGap = phone ? 14 : 22;
    const cardWidth = Math.floor((inner - cardGap * (columns - 1)) / columns);

    useEffect(() => {
        analytics.track('welcome_view', { screen: 'welcome' });
        let alive = true;
        getItineraries()
            .then((list) => { if (alive) setTrips(selectNew(list, 4)); })
            // Sem a lista a página continua útil; a seção some e o app mostra o erro.
            .catch(() => { if (alive) setTrips([]); });
        return () => { alive = false; };
    }, []);

    const explore = () => {
        markWelcomeSeen();
        router.push('/');
    };
    const showHow = () => (howRef.current as any)?.scrollIntoView?.({ behavior: 'smooth' });

    // Espera as fontes (com saída em caso de erro) para o texto não trocar de forma.
    if (!fontsReady && !fontsError) return <View style={{ flex: 1, backgroundColor: NIGHT }} />;

    const threeColumns = (items: { title: string; text: string; icon?: IconName }[]) => (
        <View style={[s.columns, { flexDirection: phone ? 'column' : 'row', gap: phone ? 32 : 48 }]}>
            {items.map((item) => (
                <View key={item.title} style={phone ? null : { flex: 1 }}>
                    {item.icon ? <View style={{ marginBottom: 14 }}><Icon name={item.icon} size={34} color={TEAL_TEXT} strokeWidth={1.6} /></View> : null}
                    <Heading level={3}>{item.title}</Heading>
                    <Body style={{ marginTop: 8 }}>{item.text}</Body>
                </View>
            ))}
        </View>
    );

    return (
        <ScrollView style={{ flex: 1, backgroundColor: CREAM }}>
            {/* Capa */}
            <View style={{ backgroundColor: NIGHT }}>
                <View style={phone ? { height: 330, marginBottom: -28 } : s.heroPhoto}>
                    <Photo
                        source={require('../../../assets/images/welcome/aurora.jpg')}
                        label="Two travelers in snowsuits under the northern lights in Tromsø, Norway"
                        position="50% 60%"
                        style={StyleSheet.absoluteFill}
                    />
                    <LinearGradient
                        colors={['rgba(8,35,44,0.7)', 'rgba(8,35,44,0)', 'rgba(8,35,44,0)', phone ? NIGHT : 'rgba(8,35,44,0)']}
                        locations={[0, 0.32, 0.62, 1]}
                        style={StyleSheet.absoluteFill}
                    />
                    {phone ? null : (
                        <LinearGradient
                            colors={[NIGHT, NIGHT, 'rgba(8,35,44,0)']}
                            locations={[0, 0.02, 0.55]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                            style={[StyleSheet.absoluteFill, { left: -2 }]}
                        />
                    )}
                </View>
                <View style={[wrap, s.topBar, phone ? s.topBarPhone : null]}>
                    <VamoLogo size={116} />
                    <TextLink href="/login" label="Log in" style={{ color: '#FFFFFF' }} onPress={markWelcomeSeen} />
                </View>
                <View style={[wrap, phone ? { paddingBottom: 28 } : { paddingTop: 72, paddingBottom: 132 }]}>
                    <View style={{ maxWidth: 680 }}>
                        <Heading level={1} style={{ color: '#FFFFFF', fontSize: h1Size, lineHeight: Math.ceil(h1Size * 1.04), letterSpacing: -h1Size * 0.035 }}>
                            Itineraries from{'\n'}people who’ve{'\n'}<Text style={{ fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: h1Size * 0.88, color: MINT }}>lived it.</Text>
                        </Heading>
                        <Body style={s.lead}>
                            On VAMO, travelers sell the plan from a trip they took: what they did, where they stayed and the tips they’d give a friend. Buy one and make it your own.
                        </Body>
                        <View style={s.actions}>
                            <VamoButton label="Explore itineraries" size="lg" onPress={explore} style={[s.pill, { backgroundColor: MINT }]} labelStyle={[strong, { color: NIGHT }]} />
                            <VamoButton label="How it works" size="lg" variant="ghost" onPress={showHow} style={s.outline} labelStyle={[strong, { color: '#FFFFFF' }]} />
                        </View>
                    </View>
                </View>
                <Body style={[s.credit, phone ? { paddingHorizontal: gutter, paddingBottom: 32 } : { position: 'absolute', right: gutter, bottom: 24 }]}>
                    Ana Paula’s trip to Tromsø, Norway
                </Body>
            </View>

            {/* Três passos */}
            <View ref={howRef} style={[wrap, { paddingTop: gap }]}>
                <Heading level={2} style={h2}>From their trip to yours</Heading>
                {threeColumns(STEPS)}
            </View>

            {/* Roteiros reais */}
            {trips && trips.length === 0 ? null : (
                <View style={[wrap, { paddingTop: gap }]}>
                    <View style={s.sectionTop}>
                        <Heading level={2} style={h2}>Where do you want to go?</Heading>
                        <TextLink href="/itineraries" label="See all itineraries" onPress={markWelcomeSeen} style={{ color: TEAL_TEXT, textDecorationLine: 'underline' }} />
                    </View>
                    <View style={[s.cards, { columnGap: cardGap }]}>
                        {trips
                            ? trips.map((trip) => <TripCard key={trip.id} trip={trip} width={cardWidth} />)
                            : Array.from({ length: 4 }, (_, i) => (
                                <View key={i} style={[s.cover, { width: cardWidth, height: cardWidth * 1.25, marginBottom: 130 }]} />
                            ))}
                    </View>
                </View>
            )}

            {/* Um dia por dentro */}
            <View style={{ backgroundColor: SAGE, marginTop: gap }}>
                <View style={[wrap, { paddingVertical: Math.max(48, gap - 8) }]}>
                    <Heading level={2} style={h2}>Look inside a real itinerary</Heading>
                    <Body style={{ fontSize: 17, lineHeight: 26, color: MUTED, marginTop: 14, maxWidth: 600 }}>
                        This is day 4 of Ana Paula’s Tromsø trip. Switch to My version to see how you could change it.
                    </Body>
                    <View style={[s.sample, { flexDirection: phone ? 'column' : 'row' }]}>
                        <Photo
                            source={require('../../../assets/images/welcome/husky.jpg')}
                            label="View from a sled pulled by huskies across the snow"
                            position={phone ? '50% 47%' : '50% 70%'}
                            style={phone ? { height: 270 } : { flex: 2, minHeight: 440 }}
                        />
                        <View style={{ flex: phone ? undefined : 3, justifyContent: 'center', padding: phone ? 22 : 44 }}>
                            <View style={s.toggle} role="group" aria-label="Itinerary version">
                                {[false, true].map((value) => (
                                    <Pressable
                                        key={String(value)}
                                        onPress={() => setMine(value)}
                                        accessibilityRole="button"
                                        aria-pressed={mine === value}
                                        style={[s.toggleItem, mine === value ? { backgroundColor: INK } : null]}
                                    >
                                        <Text style={[s.body, strong, { fontSize: 15, color: mine === value ? '#FFFFFF' : INK }]}>
                                            {value ? 'My version' : 'Original'}
                                        </Text>
                                    </Pressable>
                                ))}
                            </View>
                            <Heading level={3} style={{ fontSize: 34, lineHeight: 38, marginTop: 26 }}>Day 4: Husky sledding adventure</Heading>
                            <Slot time="9:00 AM" name="Husky sledding" detail="4 hours. Meet at the main entrance of Scandic Ishavshotel." />
                            <View style={s.tip}>
                                <Body style={[strong, { color: INK }]}>Ana Paula’s tip</Body>
                                <Body style={{ color: MUTED }}>
                                    Arrive 10 minutes early and wear warm winter clothing. Bring a warm hat, gloves and extra socks. Look for the black minibus with the blue logo.
                                </Body>
                            </View>
                            {mine
                                ? <Slot time="2:30 PM" name="Coffee and souvenirs downtown" detail="Added by you (example)" />
                                : <Slot time="After" name="A relaxed afternoon and evening in Tromsø." />}
                        </View>
                    </View>
                </View>
            </View>

            {/* Dúvidas */}
            <View style={[wrap, { paddingVertical: gap }]}>
                <Heading level={2} style={h2}>Good to know</Heading>
                {threeColumns(QUESTIONS)}
            </View>

            {/* Convite a roteiristas */}
            <View style={{ backgroundColor: INK, flexDirection: phone ? 'column' : 'row' }}>
                <Photo
                    source={require('../../../assets/images/welcome/canyon.jpg')}
                    label="Ana Paula sitting at the rim of the Grand Canyon"
                    position="50% 58%"
                    style={phone ? { height: 300 } : { flex: 1, height: 440 }}
                />
                <View style={{ flex: phone ? undefined : 1, justifyContent: 'center', alignItems: 'flex-start', paddingVertical: 40, paddingHorizontal: phone ? gutter : 60 }}>
                    <Heading level={2} style={[h2, { color: '#FFFFFF' }]}>Been somewhere worth sharing?</Heading>
                    <Body style={{ fontSize: 17, lineHeight: 26, color: ON_NIGHT, marginTop: 16, marginBottom: 28, maxWidth: 440 }}>
                        Turn your trip into an itinerary, set your price and keep {CREATOR_SHARE_PERCENT}% of every sale.
                    </Body>
                    <VamoButton
                        label="Become a creator"
                        size="lg"
                        variant="ghost"
                        onPress={() => { markWelcomeSeen(); router.push('/become-creator'); }}
                        style={s.outline}
                        labelStyle={[strong, { color: '#FFFFFF' }]}
                    />
                </View>
            </View>

            {/* Rodapé */}
            <View style={{ backgroundColor: NIGHT }}>
                <View style={[wrap, s.footer]}>
                    <View>
                        <VamoLogo size={88} />
                        <Body style={{ fontSize: 14, lineHeight: 21, color: ON_NIGHT, marginTop: 8 }}>© 2026 VAMO. All rights reserved.</Body>
                        <Body style={{ fontSize: 13, lineHeight: 20, color: '#a9c0bd' }}>{OPERATED_BY}</Body>
                    </View>
                    <View style={s.footerLinks}>
                        <TextLink href={'/legal/terms' as Href} label="Terms" />
                        <TextLink href={'/legal/privacy' as Href} label="Privacy" />
                        <TextLink href={'/legal/refunds' as Href} label="Refunds" />
                        <TextLink href="/help" label="Help" />
                        <TextLink href={`mailto:${SUPPORT_EMAIL}` as Href} label={SUPPORT_EMAIL} />
                    </View>
                </View>
            </View>
        </ScrollView>
    );
}

const s = StyleSheet.create({
    body: { fontFamily: 'VamoSans, sans-serif', fontSize: 16, lineHeight: 25, color: MUTED },
    small: { fontSize: 14, lineHeight: 20 },
    h2: { ...title, color: INK, letterSpacing: -0.9 },
    h3: { ...title, color: INK, fontSize: 26, lineHeight: 31 },
    heroPhoto: { position: 'absolute', top: 0, right: 0, bottom: 0, left: '30%' },
    topBar: { height: 84, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    topBarPhone: { position: 'absolute', top: 0, height: 72 },
    lead: { fontSize: 18, lineHeight: 28, color: ON_NIGHT, marginTop: 22, maxWidth: 480 },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 32 },
    pill: { borderRadius: 32 },
    outline: { borderRadius: 32, borderColor: '#ffffff80' },
    credit: { fontSize: 14, color: ON_NIGHT },
    link: { minHeight: 44, justifyContent: 'center' },
    columns: { marginTop: 34 },
    sectionTop: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 24 },
    cards: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 34, marginTop: 28 },
    cover: { backgroundColor: SAGE, borderRadius: 16, overflow: 'hidden' },
    cardMeta: { marginTop: 14, gap: 2 },
    cardTitle: { ...title, color: INK, fontSize: 22, lineHeight: 26, marginTop: 6 },
    sample: { backgroundColor: '#FFFFFF', borderRadius: 20, overflow: 'hidden', marginTop: 32 },
    toggle: { flexDirection: 'row', alignSelf: 'flex-start', gap: 4, padding: 4, borderRadius: 32, backgroundColor: SAGE },
    toggleItem: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 20, borderRadius: 28 },
    slot: { flexDirection: 'row', gap: 12, marginTop: 20 },
    tip: { marginTop: 18, paddingVertical: 16, paddingHorizontal: 18, borderRadius: 12, backgroundColor: CREAM },
    footer: { paddingVertical: 28, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
    footerLinks: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 24, flexShrink: 1, maxWidth: '100%' },
});
