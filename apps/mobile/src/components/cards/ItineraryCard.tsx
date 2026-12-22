/**
 * Card oficial de roteiro: article/.card/.cover/.save do protótipo V6.
 * O card inteiro abre o roteiro; comprar e ver a avaliação ficam na página dele.
 */
import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { BASE_CURRENCY, formatMoney } from '@vamo/shared/itinerary';
import { useFavorites } from '../../hooks/useFavorites';
import { useCart } from '../../hooks/useCart';
import { hover, hoverZoom } from '../../utils/hover';
import { getCoverImages } from '../../utils/itineraryMedia';
import { getCategoryChips, getModuleBadges } from '../../utils/itineraryCardBadges';
import { ItinerarySummaryPanel } from './ItinerarySummaryPanel';
import { C, Ic, SANS, useV6 } from '../v6';

export interface ItineraryCardProps {
    itinerary: any;
    onPress: () => void;
}

export function ItineraryCard({ itinerary, onPress }: ItineraryCardProps) {
    const { w, mobile } = useV6();
    const { isFavorite, toggleFavorite } = useFavorites();
    const { isOwned } = useCart();

    const id = typeof itinerary?.id === 'string' ? itinerary.id : '';
    const saved = !!id && isFavorite(id);
    const owned = !!id && isOwned(id);
    const price = Number(itinerary.price);
    const priceLabel = Number.isFinite(price) && price > 0 ? formatMoney(price, itinerary.currency || BASE_CURRENCY) : 'Free';
    const place = itinerary.destination || itinerary.title || 'Itinerary';
    const days = Number(itinerary.duration);
    const tag = owned ? '✓ In library' : days > 0 ? `${days} ${days === 1 ? 'day' : 'days'}` : null;
    const cover = getCoverImages(itinerary)[0];
    // Preço embaixo da cidade no celular e na faixa estreita de 4 colunas.
    const stackedPrice = mobile || (w >= 950 && w <= 1040);

    const handleSave = (e: any) => {
        e.stopPropagation?.();
        if (id) toggleFavorite(id);
    };

    return (
        <View>
            <TouchableOpacity
                {...hover('card')}
                onPress={onPress}
                activeOpacity={0.92}
                accessibilityRole="link"
                accessibilityLabel={`${itinerary.title || place}, ${place}, ${priceLabel}`}
            >
                <View style={[styles.cover, mobile ? styles.coverMobile : styles.coverWide]}>
                    {!!cover && (
                        <View {...hoverZoom()} style={StyleSheet.absoluteFill}>
                            <Image source={{ uri: cover }} style={styles.image} resizeMode="cover" />
                        </View>
                    )}
                    {!!tag && (
                        <View style={[styles.duration, mobile && styles.durationMobile]}>
                            <Text style={[styles.text, { fontSize: mobile ? 11 : 13 }]}>{tag}</Text>
                        </View>
                    )}
                </View>
                <View style={[styles.line, stackedPrice && styles.lineStacked, mobile && { marginTop: 8 }]}>
                    <Text style={[styles.text, styles.city, mobile && styles.cityMobile]} numberOfLines={2}>{place}</Text>
                    <Text style={[styles.text, styles.price, stackedPrice && { marginTop: 4 }, mobile && { fontSize: 14 }]}>{priceLabel}</Text>
                </View>
                {!!itinerary.country && (
                    <Text style={[styles.text, styles.country, mobile && { fontSize: 12 }]} numberOfLines={1}>{itinerary.country}</Text>
                )}
            </TouchableOpacity>
            <TouchableOpacity
                style={[styles.save, mobile && styles.saveMobile]}
                onPress={handleSave}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityState={{ selected: saved }}
                accessibilityLabel={saved ? `Remove ${place} from favorites` : `Favorite ${place}`}
            >
                <Ic name="Heart" size={mobile ? 17 : 20} color={saved ? C.heart : C.ink} fill={saved ? C.heart : 'none'} />
            </TouchableOpacity>
            <ItinerarySummaryPanel
                categories={getCategoryChips(itinerary)}
                modules={getModuleBadges(itinerary)}
                onOpen={onPress}
            />
        </View>
    );
}

/** #cards: 4 colunas, 2 até 1040px, com o respiro do protótipo. */
export function ItineraryGrid({ itineraries, onOpen }: { itineraries: any[]; onOpen: (id: string) => void }) {
    const { w, mobile } = useV6();
    const columns = w >= 950 ? 4 : 2;
    const gapX = mobile ? 12 : w <= 1040 && w >= 950 ? 16 : 22;
    const gapY = mobile ? 20 : gapX;
    return (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -gapX / 2, rowGap: gapY }}>
            {itineraries.map((itinerary) => (
                <View key={itinerary.id} style={{ width: `${100 / columns}%`, paddingHorizontal: gapX / 2 }}>
                    <ItineraryCard itinerary={itinerary} onPress={() => onOpen(itinerary.id)} />
                </View>
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    text: { fontFamily: SANS, fontSize: 15, color: C.ink },
    cover: { overflow: 'hidden', backgroundColor: '#ceddd7' },
    coverWide: { aspectRatio: 1.25, borderRadius: 16 },
    coverMobile: { aspectRatio: 0.83, borderRadius: 12 },
    image: { width: '100%', height: '100%' },
    duration: { position: 'absolute', top: 14, left: 14, borderRadius: 32, backgroundColor: '#fffffff5', paddingVertical: 6, paddingHorizontal: 12 },
    durationMobile: { top: 10, left: 8, paddingVertical: 5, paddingHorizontal: 8 },
    save: {
        position: 'absolute', top: 14, right: 14, width: 36, height: 36, borderRadius: 32, backgroundColor: '#fffffff5',
        alignItems: 'center', justifyContent: 'center',
    },
    saveMobile: { top: 8, right: 8, width: 30, height: 30 },
    line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 15 },
    lineStacked: { flexDirection: 'column', alignItems: 'flex-start', gap: 0 },
    city: { fontSize: 21, letterSpacing: -0.84, flexShrink: 1 },
    cityMobile: { fontSize: 17, letterSpacing: -0.68 },
    price: { color: C.green },
    country: { fontSize: 14, color: C.muted, marginTop: 4 },
});
