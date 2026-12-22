import { Tabs } from 'expo-router';
import { View, StyleSheet, useWindowDimensions, Platform } from 'react-native';
import { theme } from '../../src/theme/theme';
import { SearchProvider } from '../../src/contexts/SearchContext';
import { Icon, IconName } from '../../src/components/common/Icons';
import { useCart } from '../../src/hooks/useCart';

export default function TabsLayout() {
    // `cartCount` = disponíveis + indisponíveis (já-comprados ficam fora).
    // Fonte única em useCart, alinhada com o que a tela do carrinho renderiza.
    const { width } = useWindowDimensions();
    const { cartCount } = useCart();
    const isDesktopWeb = Platform.OS === 'web' && width >= theme.layout.desktopBreakpoint;
    const resolvedTabBarStyle = isDesktopWeb ? { display: 'none' as const } : styles.tabBar;

    return (
        <SearchProvider>
            <Tabs
                screenOptions={{
                    headerShown: false,
                    tabBarActiveTintColor: theme.colors.primary,
                    tabBarInactiveTintColor: theme.colors.text.tertiary,
                    tabBarStyle: resolvedTabBarStyle,
                    tabBarItemStyle: styles.tabBarItem,
                    tabBarLabelStyle: styles.tabBarLabel,
                    tabBarBackground: () => <View style={styles.tabBarBackground} />,
                }}
            >
                <Tabs.Screen
                    name="index"
                    options={{
                        title: 'Search',
                        tabBarStyle: resolvedTabBarStyle,
                        tabBarIcon: ({ focused, color }) => <TabIcon name="search" focused={focused} color={color} />,
                    }}
                />
                <Tabs.Screen
                    name="saved"
                    options={{
                        href: '/saved',
                        title: 'Favorites',
                        tabBarIcon: ({ focused, color }) => <TabIcon name="heart" focused={focused} color={color} />,
                    }}
                />
                <Tabs.Screen
                    name="my-trips"
                    options={{
                        href: '/my-trips',
                        title: 'My Itineraries',
                        tabBarIcon: ({ focused, color }) => <TabIcon name="book-open" focused={focused} color={color} />,
                    }}
                />
                <Tabs.Screen
                    name="cart"
                    options={{
                        href: '/cart',
                        title: 'Cart',
                        tabBarIcon: ({ focused, color }) => <TabIcon name="shopping-cart" focused={focused} color={color} />,
                        tabBarBadge: cartCount > 0 ? cartCount : undefined,
                        tabBarBadgeStyle: {
                            backgroundColor: theme.colors.primary,
                            color: '#FFFFFF',
                            fontSize: 10,
                            fontWeight: '700',
                            minWidth: 17,
                            height: 17,
                            lineHeight: 16,
                        },
                    }}
                />
                <Tabs.Screen
                    name="profile"
                    options={{
                        title: 'Profile',
                        tabBarIcon: ({ focused, color }) => <TabIcon name="user" focused={focused} color={color} />,
                    }}
                />

                {/* Hidden screens - acessíveis por navegação interna */}
                <Tabs.Screen
                    name="itineraries"
                    options={{
                        href: null,
                        title: 'Itineraries',
                    }}
                />
                <Tabs.Screen
                    name="packages"
                    options={{
                        href: null,
                        title: 'Itineraries',
                    }}
                />
                <Tabs.Screen
                    name="itinerary/[id]"
                    options={{
                        href: null,
                        title: 'Full Experience',
                        headerShown: false,
                    }}
                />
                <Tabs.Screen
                    name="package/[id]"
                    options={{
                        href: null,
                        title: 'Itinerary',
                        headerShown: false,
                    }}
                />
                <Tabs.Screen
                    name="creator/[id]"
                    options={{
                        href: null,
                        title: 'Creator Profile',
                        headerShown: true,
                    }}
                />
            </Tabs>
        </SearchProvider>
    );
}

function TabIcon({ name, focused, color }: { name: IconName; focused: boolean; color: string }) {
    return (
        <View style={[styles.iconContainer, focused && styles.iconContainerActive]}>
            <Icon
                name={name}
                size={21}
                color={color}
                strokeWidth={focused ? 2.25 : 1.65}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    tabBar: {
        backgroundColor: theme.colors.background,
        borderTopColor: theme.colors.border,
        borderTopWidth: 1,
        height: Platform.OS === 'ios' ? 88 : 74,
        paddingTop: 8,
        paddingBottom: Platform.OS === 'ios' ? 26 : 12,
        elevation: 0,
        shadowColor: '#0F2D36',
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.04,
        shadowRadius: 12,
    },
    tabBarBackground: {
        flex: 1,
        backgroundColor: theme.colors.background,
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
    },
    tabBarItem: {
        height: 'auto',
        justifyContent: 'center',
    },
    tabBarLabel: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 10.5,
        fontWeight: '600',
        marginTop: 4,
        letterSpacing: 0.15,
    },
    iconContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        width: 48,
        height: 30,
        borderRadius: 15,
    },
    iconContainerActive: {
        backgroundColor: 'rgba(11, 110, 102, 0.11)',
    },
});
