import React from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    useWindowDimensions,
    Platform,
    SafeAreaView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { theme } from '../../theme/theme';
import VamoLogo from './VamoLogo';
import { Icon, IconName } from './Icons';
import { useCart } from '../../hooks/useCart';
import { notify } from '../../utils/notify';

export type EditorialNavRoute = 'home' | 'itineraries' | 'saved' | 'my-trips' | 'cart' | 'profile';

interface EditorialTopNavProps {
    activeRoute?: EditorialNavRoute;
    /** 'overlay' sits transparently over full-bleed hero imagery (Home); 'solid' renders a Deep Abyssal Lagoon masthead bar on wide viewports. */
    variant?: 'overlay' | 'solid';
    onSearchPress?: () => void;
}

const NAV_LINKS: ReadonlyArray<{
    key: EditorialNavRoute;
    icon: IconName;
    label: string;
    path: string;
}> = [
    { key: 'home', icon: 'compass', label: 'Discover', path: '/' },
    { key: 'itineraries', icon: 'search', label: 'Explore', path: '/(tabs)/itineraries' },
    { key: 'saved', icon: 'heart', label: 'Favorites', path: '/(tabs)/saved' },
    { key: 'my-trips', icon: 'book-open', label: 'My Itineraries', path: '/(tabs)/my-trips' },
    { key: 'cart', icon: 'shopping-cart', label: 'Cart', path: '/(tabs)/cart' },
    { key: 'profile', icon: 'user', label: 'Profile', path: '/(tabs)/profile' },
];

export function EditorialTopNav({
    activeRoute,
    variant = 'solid',
    onSearchPress,
}: EditorialTopNavProps) {
    const { width } = useWindowDimensions();
    const wide = width >= theme.layout.desktopBreakpoint;
    const router = useRouter();
    const { cartCount } = useCart();

    // Solid masthead is a desktop/wide navigation bar; mobile uses the bottom tab bar
    if (variant === 'solid' && !wide) {
        return null;
    }

    const handleNotifications = () => {
        notify({
            title: 'Notifications',
            message:
                'Important updates arrive by email: purchases, account security, answers to your questions and, for creators, sales, approvals and reviews. An in-app notification center is coming soon.',
            icon: 'notifications-outline',
        });
    };

    const handleNavPress = (item: (typeof NAV_LINKS)[number]) => {
        if (item.key === 'home' && activeRoute === 'home' && onSearchPress) {
            onSearchPress();
            return;
        }
        router.push(item.path as any);
    };

    const inner = (
        <View style={[styles.bar, variant === 'overlay' ? styles.barOverlay : styles.barSolid]}>
            <TouchableOpacity
                onPress={() => router.push('/' as any)}
                activeOpacity={0.85}
                accessibilityRole="link"
                accessibilityLabel="VAMO Home"
                style={styles.logoWrap}
            >
                <VamoLogo size={114} style={styles.brandLogo} />
            </TouchableOpacity>

            {wide && (
                <View style={styles.navLinks}>
                    {NAV_LINKS.map((item) => {
                        const isActive = activeRoute === item.key;
                        return (
                            <TouchableOpacity
                                key={item.key}
                                accessibilityRole="link"
                                accessibilityState={{ selected: isActive }}
                                style={[styles.navItem, isActive && styles.navItemActive]}
                                onPress={() => handleNavPress(item)}
                                activeOpacity={0.8}
                            >
                                <Icon
                                    name={item.icon}
                                    size={15}
                                    color={isActive ? theme.colors.mint : 'rgba(251, 249, 244, 0.86)'}
                                    strokeWidth={isActive ? 2.2 : 1.75}
                                />
                                <Text style={[styles.navText, isActive && styles.navTextActive]}>
                                    {item.label}
                                </Text>
                                {item.key === 'cart' && cartCount > 0 && (
                                    <View style={styles.cartBadge}>
                                        <Text style={styles.cartBadgeText}>{cartCount}</Text>
                                    </View>
                                )}
                            </TouchableOpacity>
                        );
                    })}
                </View>
            )}

            <View style={styles.actions}>
                {wide && onSearchPress && (
                    <TouchableOpacity
                        style={styles.searchPillBtn}
                        onPress={onSearchPress}
                        activeOpacity={0.85}
                        accessibilityRole="button"
                        accessibilityLabel="Open search filters"
                    >
                        <Icon name="search" size={15} color={theme.colors.secondary} strokeWidth={2.2} />
                        <Text style={styles.searchPillText}>Quick search</Text>
                    </TouchableOpacity>
                )}
                <TouchableOpacity
                    style={styles.iconButton}
                    onPress={handleNotifications}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityLabel="Notifications"
                >
                    <Icon name="bell" size={20} color={theme.colors.text.inverse} />
                </TouchableOpacity>
            </View>
        </View>
    );

    if (variant === 'solid') {
        return (
            <View style={styles.solidWrapper}>
                <SafeAreaView style={styles.maxContainer}>{inner}</SafeAreaView>
            </View>
        );
    }

    return inner;
}

const styles = StyleSheet.create({
    solidWrapper: {
        width: '100%',
        backgroundColor: theme.colors.secondary,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(251, 249, 244, 0.12)',
    },
    maxContainer: {
        width: '100%',
        maxWidth: theme.layout.maxContentWidth,
        alignSelf: 'center',
    },
    bar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        minHeight: 74,
        paddingHorizontal: 24,
    },
    barOverlay: {
        marginHorizontal: 20,
        paddingHorizontal: 0,
        paddingTop: Platform.OS === 'android' ? 32 : 6,
        minHeight: 82,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(251, 249, 244, 0.22)',
    },
    barSolid: {
        paddingVertical: 10,
    },
    logoWrap: {
        ...Platform.select({ web: { cursor: 'pointer' } as object, default: {} }),
    },
    brandLogo: {
        width: 114,
        height: 36,
    },
    navLinks: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginLeft: 'auto',
        marginRight: 20,
    },
    navItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        paddingHorizontal: 14,
        paddingVertical: 9,
        borderRadius: theme.borderRadius.full,
        ...Platform.select({ web: { cursor: 'pointer' } as object, default: {} }),
    },
    navItemActive: {
        backgroundColor: 'rgba(169, 240, 218, 0.14)',
        borderWidth: 1,
        borderColor: 'rgba(169, 240, 218, 0.28)',
    },
    navText: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 13.5,
        fontWeight: '500',
        color: 'rgba(251, 249, 244, 0.88)',
        letterSpacing: 0.1,
    },
    navTextActive: {
        color: '#FFFFFF',
        fontWeight: '700',
    },
    cartBadge: {
        minWidth: 18,
        height: 18,
        borderRadius: 9,
        paddingHorizontal: 5,
        backgroundColor: theme.colors.mint,
        alignItems: 'center',
        justifyContent: 'center',
    },
    cartBadgeText: {
        fontSize: 10.5,
        fontWeight: '800',
        color: theme.colors.secondaryDark,
    },
    actions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    searchPillBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        backgroundColor: theme.colors.background,
        paddingHorizontal: 14,
        paddingVertical: 9,
        borderRadius: theme.borderRadius.full,
        ...Platform.select({ web: { cursor: 'pointer' } as object, default: {} }),
    },
    searchPillText: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 13,
        fontWeight: '700',
        color: theme.colors.secondary,
    },
    iconButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(251, 249, 244, 0.12)',
        borderWidth: 1,
        borderColor: 'rgba(251, 249, 244, 0.18)',
        alignItems: 'center',
        justifyContent: 'center',
        ...Platform.select({ web: { cursor: 'pointer' } as object, default: {} }),
    },
});

export default EditorialTopNav;
