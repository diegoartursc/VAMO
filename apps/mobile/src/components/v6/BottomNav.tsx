/** Barra de baixo do celular (nav em max-width 760 no style.css do V6), em todas as telas. */
import React from 'react';
import { Keyboard, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCart } from '../../hooks/useCart';
import { getSection, hidesBottomNav, SECTION_PATHS } from '../../utils/navSections';
import { C, Ic, SANS, V6Icon } from './index';

export const NAV_ITEMS: Array<{ icon: V6Icon; label: string }> = [
    { icon: 'Search', label: 'Search' },
    { icon: 'Heart', label: 'Favorites' },
    { icon: 'BookOpen', label: 'My Itineraries' },
    { icon: 'ShoppingCart', label: 'Cart' },
    { icon: 'UserRound', label: 'Profile' },
];

export function BottomNav() {
    const router = useRouter();
    const pathname = usePathname();
    const insets = useSafeAreaInsets();
    const { cartCount } = useCart();
    const [typing, setTyping] = React.useState(false);

    // No app nativo a barra subiria junto com o teclado.
    React.useEffect(() => {
        if (Platform.OS === 'web') return;
        const show = Keyboard.addListener('keyboardDidShow', () => setTyping(true));
        const hide = Keyboard.addListener('keyboardDidHide', () => setTyping(false));
        return () => { show.remove(); hide.remove(); };
    }, []);

    if (typing || hidesBottomNav(pathname)) return null;
    const section = getSection(pathname);
    return (
        <View style={[styles.nav, { height: 68 + insets.bottom, paddingBottom: insets.bottom }]} accessibilityRole="tablist">
            {NAV_ITEMS.map(({ icon, label }, i) => {
                const active = i === section;
                const color = active ? C.green : '#52656a';
                return (
                    <TouchableOpacity
                        key={label}
                        style={styles.item}
                        onPress={() => router.navigate(SECTION_PATHS[i] as any)}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: active }}
                        accessibilityLabel={i === 3 && cartCount > 0 ? `Cart, ${cartCount} items` : label}
                    >
                        {active && <View style={styles.bar} />}
                        <View>
                            <Ic name={icon} size={22} color={color} />
                            {i === 3 && cartCount > 0 && (
                                <View style={styles.badge}><Text style={styles.badgeText}>{cartCount}</Text></View>
                            )}
                        </View>
                        <Text style={[styles.label, { color }]} numberOfLines={1}>{label}</Text>
                    </TouchableOpacity>
                );
            })}
        </View>
    );
}

const styles = StyleSheet.create({
    nav: {
        flexDirection: 'row', justifyContent: 'space-around', backgroundColor: '#fff',
        shadowColor: '#000', shadowOpacity: 0.07, shadowRadius: 10, shadowOffset: { width: 0, height: -1 }, elevation: 8,
    },
    item: { height: 68, alignItems: 'center', justifyContent: 'center', gap: 4, minWidth: 48 },
    bar: { position: 'absolute', top: 0, left: 0, right: 0, height: 3, backgroundColor: C.bar },
    label: { fontFamily: SANS, fontSize: 11 },
    badge: {
        position: 'absolute', top: -5, right: -10, minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 4,
        backgroundColor: C.green, alignItems: 'center', justifyContent: 'center',
    },
    badgeText: { fontFamily: SANS, color: '#fff', fontSize: 10, lineHeight: 14 },
});
