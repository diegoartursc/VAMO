import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { theme } from '../../theme/theme';
import { Icon, type IconName } from '../common/Icons';
import VamoLogo from '../common/VamoLogo';
import { useCart } from '../../hooks/useCart';
import { DESKTOP_HEADER_HEIGHT, DASHBOARD_MAX_WIDTH } from '../../layout/breakpoints';
import {
    desktopNavKeyFromPath,
    isMinimalDesktopHeaderPath,
    type DesktopNavKey,
} from '../../layout/desktopChrome';
import { safeBack } from '../../utils/navigation';

const NAV_ITEMS: Array<{
    key: DesktopNavKey;
    label: string;
    href: string;
    icon: IconName;
}> = [
    { key: 'search', label: 'Search', href: '/', icon: 'search' },
    { key: 'saved', label: 'Favorites', href: '/saved', icon: 'heart' },
    { key: 'my-trips', label: 'My Itineraries', href: '/my-trips', icon: 'book-open' },
    { key: 'cart', label: 'Cart', href: '/cart', icon: 'shopping-cart' },
    { key: 'profile', label: 'Profile', href: '/profile', icon: 'user' },
];

export function DesktopHeader() {
    const pathname = usePathname();
    const router = useRouter();
    const { cartCount } = useCart();
    const minimal = isMinimalDesktopHeaderPath(pathname);
    const active = desktopNavKeyFromPath(pathname);

    return (
        <View style={styles.bar} accessibilityRole="header">
            <View style={styles.inner}>
                <View style={styles.left}>
                    {minimal && (
                        <TouchableOpacity
                            style={styles.backBtn}
                            onPress={() => safeBack(router, '/')}
                            accessibilityRole="button"
                            accessibilityLabel="Back"
                        >
                            <Icon name="chevron-left" size={22} color={theme.colors.text.inverse} />
                        </TouchableOpacity>
                    )}
                    <TouchableOpacity
                        onPress={() => router.push('/' as any)}
                        accessibilityRole="link"
                        accessibilityLabel="VAMO home"
                        style={styles.logoBtn}
                    >
                        <VamoLogo size={112} />
                    </TouchableOpacity>
                </View>

                {!minimal && (
                    <View style={styles.nav}>
                        {NAV_ITEMS.map((item) => {
                            const focused = active === item.key;
                            const color = focused ? theme.colors.primary : 'rgba(255,255,255,0.72)';
                            return (
                                <TouchableOpacity
                                    key={item.key}
                                    style={styles.navItem}
                                    onPress={() => router.push(item.href as any)}
                                    accessibilityRole="link"
                                    accessibilityState={{ selected: focused }}
                                    accessibilityLabel={
                                        item.key === 'cart' && cartCount > 0
                                            ? `${item.label}, ${cartCount}`
                                            : item.label
                                    }
                                >
                                    <View>
                                        <Icon
                                            name={item.icon}
                                            size={20}
                                            color={color}
                                            strokeWidth={focused ? 2.5 : 1.5}
                                        />
                                        {item.key === 'cart' && cartCount > 0 && (
                                            <View style={styles.badge}>
                                                <Text style={styles.badgeText}>
                                                    {cartCount > 99 ? '99+' : String(cartCount)}
                                                </Text>
                                            </View>
                                        )}
                                    </View>
                                    <Text style={[styles.navLabel, focused && styles.navLabelActive]}>
                                        {item.label}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                )}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    bar: {
        position: (Platform.OS === 'web' ? 'fixed' : 'absolute') as any,
        top: 0,
        left: 0,
        right: 0,
        height: DESKTOP_HEADER_HEIGHT,
        backgroundColor: theme.colors.secondary,
        zIndex: 1000,
        justifyContent: 'center',
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.08)',
    },
    inner: {
        width: '100%',
        maxWidth: DASHBOARD_MAX_WIDTH + 48,
        alignSelf: 'center',
        paddingHorizontal: 24,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 16,
    },
    left: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    backBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
    },
    logoBtn: {
        justifyContent: 'center',
    },
    nav: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        flexShrink: 1,
    },
    navItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderRadius: 10,
    },
    navLabel: {
        fontSize: 13,
        fontWeight: '500',
        color: 'rgba(255,255,255,0.72)',
    },
    navLabelActive: {
        color: theme.colors.primary,
        fontWeight: '700',
    },
    badge: {
        position: 'absolute',
        top: -6,
        right: -10,
        minWidth: 16,
        height: 16,
        borderRadius: 8,
        backgroundColor: theme.colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 3,
    },
    badgeText: {
        color: '#fff',
        fontSize: 10,
        fontWeight: '700',
        lineHeight: 16,
    },
});
