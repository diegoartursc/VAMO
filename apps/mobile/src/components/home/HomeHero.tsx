/** Capa da Home: #hero do protótipo V6, com as fotos e os nomes dos roteiros reais. */
import React, { useMemo, useRef, useState } from 'react';
import { Image, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { hover } from '../../utils/hover';
import type { HeroSlide } from '../../utils/homeSections';
import { CoverCarousel, type CoverCarouselControl } from '../common/CoverCarousel';
import { DesktopHeader } from '../v6/DesktopHeader';
import { C, DISPLAY, Ic, MobileHeader, SANS, useV6, V6Icon } from '../v6';

const SHORTCUTS: Array<{ label: string; icon: V6Icon; params: Record<string, string> }> = [
    { label: 'Most popular', icon: 'Star', params: { sort: 'popular' } },
    { label: 'Food & Drink', icon: 'Utensils', params: { category: 'gastronomia' } },
    { label: 'Backpacking', icon: 'Backpack', params: { category: 'mochilao', intent: 'mochilao' } },
    { label: 'Romantic', icon: 'Heart', params: { category: 'romantico' } },
];

export function HomeHero({ slides, onSearch, onFilters, onShortcut, onItinerary }: {
    /** Fotos dos roteiros em destaque e mais vendidos, intercaladas (selectHeroSlides). */
    slides: HeroSlide[];
    onSearch: (destination: string) => void;
    onFilters: () => void;
    onShortcut: (params: Record<string, string>) => void;
    onItinerary: (itinerary: any) => void;
}) {
    const { w, mobile, pad, topMenu, clamp } = useV6();
    const input = useRef<TextInput>(null);
    const carousel = useRef<CoverCarouselControl | null>(null);
    const [query, setQuery] = useState('');
    const [focused, setFocused] = useState(false);
    const [activeUrl, setActiveUrl] = useState<string | null>(null);

    const images = useMemo(() => slides.map(({ url }) => url), [slides]);
    const current = slides.find(({ url }) => url === activeUrl)?.itinerary;
    const place = current && [current.destination, current.country].filter(Boolean).join(', ');

    const size = mobile ? w * 0.109 : clamp(68, 6.35, 108);
    const submit = () => onSearch(query.trim());

    return (
        <View style={styles.hero}>
            {/* Foto: no computador ocupa a direita e se dissolve no verde; no celular, a tela toda. */}
            <LinearGradient colors={['#193d47', '#315452']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
            <View style={[styles.photo, !mobile && styles.photoWide]} pointerEvents="none">
                <Image source={require('../../../assets/editorial/0.webp')} style={styles.image} resizeMode="cover" />
                {images.length > 0 && (
                    <CoverCarousel
                        images={images}
                        fillParent
                        showCounter={false}
                        showDots={false}
                        controlRef={carousel}
                        onActiveImageChange={setActiveUrl}
                    />
                )}
            </View>
            {mobile ? (
                <LinearGradient
                    colors={['#06232ec9', '#08283a44', '#08283ab0']} locations={[0, 0.65, 1]}
                    start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={StyleSheet.absoluteFill} pointerEvents="none"
                />
            ) : (
                <>
                    <LinearGradient colors={['#05182466', '#05182400', '#031d2b00', '#031d2b88']} locations={[0, 0.34, 0.66, 1]} style={StyleSheet.absoluteFill} pointerEvents="none" />
                    <LinearGradient colors={['#061f2de8', '#092938bb', '#0627361a']} locations={[0, 0.3, 0.72]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} pointerEvents="none" />
                </>
            )}

            <View style={{ paddingHorizontal: pad }}>
                {topMenu
                    ? <DesktopHeader overPhoto onSearchPress={() => input.current?.focus()} />
                    : <View style={[styles.mobileHeader, { marginHorizontal: -pad }]}><MobileHeader height={66} transparent /></View>}

                <View style={{ paddingTop: mobile ? 42 : clamp(48, 4.6, 86), paddingBottom: mobile ? 86 : w <= 1040 ? 76 : 54 }}>
                    <Text accessibilityRole="header" style={[styles.title, { fontSize: size, lineHeight: Math.round(size * (mobile ? 1.02 : 0.94)), letterSpacing: size * -0.038 }]}>
                        Where will your{'\n'}next <Text style={[styles.accent, { fontSize: size * 0.89, letterSpacing: size * -0.058 }]}>adventure</Text> be?
                    </Text>
                    <Text style={[styles.text, { fontSize: mobile ? 15 : 19, color: '#f2f6f4', marginTop: mobile ? 15 : 20, marginBottom: mobile ? 24 : 30 }]}>
                        Itineraries from people who’ve lived it.
                    </Text>

                    <View style={[styles.form, mobile && styles.formMobile, focused && styles.formFocused]}>
                        <Ic name="Search" color="#143944" />
                        <TextInput
                            ref={input}
                            value={query}
                            onChangeText={setQuery}
                            onSubmitEditing={submit}
                            onFocus={() => setFocused(true)}
                            onBlur={() => setFocused(false)}
                            returnKeyType="search"
                            placeholder="Where do you want to go?"
                            placeholderTextColor="#536369"
                            accessibilityLabel="Destination"
                            style={[styles.input, mobile && { fontSize: focused ? 16 : 14 }]}
                        />
                        <TouchableOpacity style={styles.filter} onPress={onFilters} accessibilityRole="button" accessibilityLabel="Filters">
                            <Ic name="SlidersHorizontal" color="#143944" />
                        </TouchableOpacity>
                        <TouchableOpacity {...hover('button')} style={[styles.go, mobile && styles.goMobile]} onPress={submit} accessibilityRole="button" accessibilityLabel="Search destinations">
                            <Ic name="ArrowRight" size={24} color="#fff" />
                        </TouchableOpacity>
                    </View>

                    <View style={[styles.tags, mobile && styles.tagsMobile]}>
                        {SHORTCUTS.map(({ label, icon, params }) => (
                            <View key={label} style={mobile && styles.tagCell}>
                                <TouchableOpacity
                                    {...hover('chip')}
                                    style={[styles.tag, mobile && styles.tagMobile]}
                                    onPress={() => onShortcut(params)}
                                    accessibilityRole="button"
                                >
                                    <Ic name={icon} size={16} color="#fff" />
                                    <Text style={[styles.text, { fontSize: mobile ? 12 : 13 }]}>{label}</Text>
                                </TouchableOpacity>
                            </View>
                        ))}
                    </View>
                </View>
            </View>

            {!!place && (
                <View style={[styles.location, mobile ? { left: pad, right: pad, bottom: 18 } : { right: pad, bottom: w <= 1040 ? 18 : 52 }]}>
                    <TouchableOpacity
                        style={[styles.place, mobile && { flex: 1 }]}
                        onPress={() => onItinerary(current)}
                        accessibilityRole="link"
                        accessibilityLabel={`Open itinerary: ${place}`}
                    >
                        <Ic name="MapPin" size={16} color="#fff" />
                        <Text style={[styles.text, styles.placeText, mobile && { fontSize: 12 }]} numberOfLines={1}>{place}</Text>
                    </TouchableOpacity>
                    {images.length > 1 && ([-1, 1] as const).map((delta) => (
                        <TouchableOpacity
                            key={delta}
                            {...hover('chip')}
                            style={[styles.arrow, mobile && styles.arrowMobile]}
                            onPress={() => carousel.current?.step(delta)}
                            hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                            accessibilityRole="button"
                            accessibilityLabel={delta < 0 ? 'Previous photo' : 'Next photo'}
                        >
                            <Ic name={delta < 0 ? 'ArrowLeft' : 'ArrowRight'} size={16} color="#fff" />
                        </TouchableOpacity>
                    ))}
                </View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    hero: { width: '100%', backgroundColor: '#15353a', overflow: 'hidden' },
    photo: { ...StyleSheet.absoluteFillObject, overflow: 'hidden' },
    // mask-image do protótipo: a foto surge aos poucos da esquerda para a direita.
    photoWide: { left: '38%', right: '-21%', ...(Platform.OS === 'web' ? { maskImage: 'linear-gradient(to right,transparent,#000 31%)' } as object : null) },
    image: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
    mobileHeader: { borderBottomWidth: 1, borderBottomColor: '#ffffff42' },
    title: { fontFamily: DISPLAY, color: '#fff' },
    accent: { fontFamily: Platform.OS === 'android' ? 'serif' : 'Georgia', fontStyle: 'italic', color: C.accent },
    text: { fontFamily: SANS, fontSize: 14, color: '#fff' },
    form: {
        flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 40, width: '100%', maxWidth: 552,
        height: 62, paddingVertical: 7, paddingLeft: 23, paddingRight: 7, gap: 14,
    },
    formMobile: { height: 54, gap: 6, paddingLeft: 15 },
    formFocused: Platform.OS === 'web' ? { boxShadow: '0 0 0 4px #73d1bc80' } as object : {},
    input: {
        flex: 1, minWidth: 0, height: '100%', fontFamily: SANS, fontSize: 16, color: '#143944',
        ...(Platform.OS === 'web' ? { outlineStyle: 'none' } as object : null),
    },
    filter: { width: 34, height: '100%', alignItems: 'center', justifyContent: 'center' },
    go: { width: 48, height: '100%', borderRadius: 24, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' },
    goMobile: { width: 40 },
    tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 18 },
    tagsMobile: { gap: 0, rowGap: 8, marginHorizontal: -4, marginTop: 13 },
    tagCell: { width: '50%', paddingHorizontal: 4 },
    tag: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1, borderColor: '#ffffff77',
        borderRadius: 28, paddingVertical: 9, paddingHorizontal: 14, backgroundColor: '#08232c2b',
        ...(Platform.OS === 'web' ? { backdropFilter: 'blur(8px)' } as object : null),
    },
    tagMobile: { justifyContent: 'flex-start', paddingVertical: 10, paddingHorizontal: 12, backgroundColor: '#09273463' },
    location: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 10 },
    place: { flexDirection: 'row', alignItems: 'center', gap: 8, marginRight: 10, minHeight: 40, minWidth: 0 },
    placeText: { flexShrink: 1, textShadowColor: '#000', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 5 },
    arrow: { width: 40, height: 40, borderRadius: 28, borderWidth: 1, borderColor: '#ffffff77', backgroundColor: '#08232c2b', alignItems: 'center', justifyContent: 'center' },
    arrowMobile: { width: 34, height: 34 },
});
