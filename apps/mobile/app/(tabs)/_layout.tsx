import { Tabs } from 'expo-router';
import { View, StyleSheet, Platform } from 'react-native';
import { theme } from '../../src/theme/theme';
import { SearchProvider } from '../../src/contexts/SearchContext';
import { Icon, IconName } from '../../src/components/common/Icons';
import { useCart } from '../../src/hooks/useCart';
import { useDesktop } from '../../src/hooks/useDesktop';

export default function TabsLayout() {
    // `cartCount` = disponíveis + indisponíveis (já-comprados ficam fora).
    // Fonte única em useCart, alinhada com o que a tela do carrinho renderiza.
    // No computador quem navega é o menu do topo (DesktopShell / Home).
    const { isDesktop } = useDesktop();
    const { cartCount } = useCart();
    return (
        <SearchProvider>
            <Tabs
                screenOptions={{
                    headerShown: false,
                    tabBarActiveTintColor: theme.colors.primary,
                    tabBarInactiveTintColor: theme.colors.text.tertiary,
                    tabBarStyle: isDesktop ? { display: 'none' } : styles.tabBar,
                    tabBarItemStyle: styles.tabBarItem,
                    tabBarLabelStyle: styles.tabBarLabel,
                    tabBarBackground: () => <View style={styles.tabBarBackground} />,
                }}
            >
                <Tabs.Screen
                    name="index"
                    options={{
                        title: 'Search',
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
                            color: '#fff',
                            fontSize: 10,
                            fontWeight: '700',
                            minWidth: 16,
                            height: 16,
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
                        headerShown: !isDesktop,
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
                size={24}
                color={color}
                strokeWidth={focused ? 2.5 : 1.5}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    tabBar: {
        backgroundColor: theme.colors.background,
        borderTopColor: theme.colors.borderLight,
        borderTopWidth: 1,
        height: Platform.OS === 'ios' ? 90 : 76,
        paddingTop: 8,
        paddingBottom: Platform.OS === 'ios' ? 28 : 14,
        elevation: 0,
        shadowOpacity: 0,
    },
    tabBarBackground: {
        flex: 1,
        backgroundColor: theme.colors.background,
        borderTopWidth: 1,
        borderTopColor: theme.colors.borderLight,
    },
    tabBarItem: {
        height: 'auto',
        justifyContent: 'center',
    },
    tabBarLabel: {
        fontSize: 10,
        fontWeight: '500',
        marginTop: 4,
        letterSpacing: 0.2,
    },
    iconContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        width: 44,
        height: 32,
        borderRadius: 16,
    },
    iconContainerActive: {
        // Optional: subtle background for active state if desired, keeping clear for VAMO 2.0 clean look
        // backgroundColor: theme.colors.primary + '15', 
    }
});
