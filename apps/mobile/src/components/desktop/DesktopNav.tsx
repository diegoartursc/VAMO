/**
 * Menu do topo no computador. É o menu criado na Home V6, extraído para que
 * todas as telas usem o mesmo (no celular, quem navega é a barra de baixo).
 */
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { Icon, IconName } from '../common/Icons';
import { useCart } from '../../hooks/useCart';
import { notify } from '../../utils/notify';

const LINKS: Array<{ icon: IconName; label: string; path: string; match: string[] }> = [
    { icon: 'search', label: 'Search', path: '/itineraries', match: ['/itineraries', '/itinerary/', '/creator/'] },
    { icon: 'heart', label: 'Favorites', path: '/saved', match: ['/saved'] },
    { icon: 'book-open', label: 'My Itineraries', path: '/my-trips', match: ['/my-trips', '/purchased-itinerary/'] },
    { icon: 'shopping-cart', label: 'Cart', path: '/cart', match: ['/cart', '/checkout/'] },
    { icon: 'user', label: 'Profile', path: '/profile', match: ['/profile', '/account/'] },
];

export function showNotificationsInfo() {
    notify({
        title: 'Notifications',
        message: 'Important updates arrive by email: purchases, account security, answers to your questions and, for creators, sales, approvals and reviews. An in-app notification center is coming soon.',
        icon: 'notifications-outline',
    });
}

export function DesktopNav({ onSearchPress }: { onSearchPress?: () => void }) {
    const router = useRouter();
    const pathname = usePathname();
    const { cartCount } = useCart();
    return (
        <View style={styles.row} accessibilityRole="menubar">
            {LINKS.map(({ icon, label, path, match }) => {
                const active = match.some((m) => pathname.startsWith(m));
                const text = path === '/cart' && cartCount > 0 ? `${label} (${cartCount})` : label;
                return (
                    <TouchableOpacity
                        key={path}
                        accessibilityRole="link"
                        aria-current={active ? 'page' : undefined}
                        style={[styles.item, active && styles.itemActive]}
                        onPress={() => (path === '/itineraries' && onSearchPress ? onSearchPress() : router.push(path as any))}
                    >
                        <Icon name={icon} size={17} color={active ? '#adf3de' : '#fff'} />
                        <Text style={[styles.text, active && styles.textActive]}>{text}</Text>
                    </TouchableOpacity>
                );
            })}
        </View>
    );
}

const styles = StyleSheet.create({
    row: { flexDirection: 'row', gap: 26, marginLeft: 'auto', marginRight: 28 },
    item: {
        flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 52,
        borderBottomWidth: 2, borderBottomColor: 'transparent',
    },
    itemActive: { borderBottomColor: '#adf3de' },
    text: { fontFamily: 'VamoSans', fontSize: 14, color: '#fff' },
    textActive: { color: '#adf3de' },
});
