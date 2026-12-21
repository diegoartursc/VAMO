/**
 * Convite para virar roteirista, no visual editorial da Home V6.
 * Substitui o antigo CTACarousel: o outro slide só repetia a busca de roteiros.
 */
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { CREATOR_SHARE_PERCENT } from '@vamo/shared/itinerary';
import { useAuth } from '../../contexts/AuthContext';
import { DESKTOP_BAND_COLORS, useDesktop } from '../../hooks/useDesktop';
import { Icon } from '../common/Icons';

export function SellItinerariesCard() {
    const router = useRouter();
    const { user } = useAuth();
    const { isDesktop } = useDesktop();
    const isCreator = !!user?.creatorId;
    const cta = isCreator ? 'Open the Creator Portal' : 'Become a creator';

    return (
        <TouchableOpacity
            style={styles.wrap}
            activeOpacity={0.9}
            onPress={() => router.push(isCreator ? '/created-itineraries' : '/become-creator')}
            accessibilityRole="button"
            accessibilityLabel={`Want to sell your itineraries? ${cta}`}
        >
            <LinearGradient
                colors={DESKTOP_BAND_COLORS}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.card, isDesktop && styles.cardDesktop]}
            >
                <View style={isDesktop && styles.textDesktop}>
                    <Text style={[styles.title, isDesktop && styles.titleDesktop]}>
                        Want to sell your <Text style={styles.accent}>itineraries?</Text>
                    </Text>
                    <Text style={styles.subtitle}>
                        Turn a trip you know by heart into income. You keep {CREATOR_SHARE_PERCENT}% of every sale.
                    </Text>
                </View>
                <View style={styles.cta}>
                    <Text style={styles.ctaText}>{cta}</Text>
                    <Icon name="chevron-right" size={16} color="#11323b" />
                </View>
            </LinearGradient>
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    wrap: { marginHorizontal: 16, marginBottom: 24 },
    card: { borderRadius: 20, padding: 24, gap: 20, alignItems: 'flex-start' },
    cardDesktop: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 40, paddingVertical: 40, gap: 40 },
    textDesktop: { flex: 1 },
    title: { fontFamily: 'VamoDisplay', fontSize: 30, lineHeight: 36, letterSpacing: -0.5, color: '#fff' },
    titleDesktop: { fontSize: 40, lineHeight: 46 },
    accent: { fontFamily: 'VamoDisplayItalic', color: '#adf3de' },
    subtitle: { fontSize: 15, lineHeight: 22, color: 'rgba(255,255,255,0.85)', marginTop: 8 },
    cta: {
        flexDirection: 'row', alignItems: 'center', gap: 6,
        backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 20, paddingVertical: 12,
    },
    ctaText: { fontSize: 15, fontWeight: '700', color: '#11323b' },
});
