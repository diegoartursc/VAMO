import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { Platform } from 'react-native';
import { FavoriteAnimationProvider } from '../src/components/providers/FavoriteAnimationProvider';
import { NotificationProvider } from '../src/components/providers/NotificationProvider';
import { FavoritesProvider } from '../src/hooks/useFavorites';
import { CartProvider } from '../src/hooks/useCart';
import { AuthProvider } from '../src/contexts/AuthContext';
import { VamoConfirmHost } from '../src/components/common/VamoConfirmHost';

/**
 * Global Web polish:
 * - Antialiased editorial typography on Warm Ivory canvas (#FBF9F4)
 * - Accessible Deep Aegean Teal focus rings for keyboard navigation
 * - Refined selection color and subtle smooth interaction defaults
 */
const WebGlobalStyles = Platform.OS === 'web' ? (
    // @ts-ignore — <style> is valid in Expo Web
    <style>{`
        html, body, #root {
            background-color: #FBF9F4;
            color: #0F2D36;
            -webkit-font-smoothing: antialiased;
            -moz-osx-font-smoothing: grayscale;
            text-rendering: optimizeLegibility;
        }
        ::selection {
            background: rgba(11, 110, 102, 0.18);
            color: #0F2D36;
        }
        .vamo-picker-focus-ring:focus-within {
            outline: 2px solid #0B6E66;
            outline-offset: 2px;
        }
        a:focus-visible, button:focus-visible, [role="button"]:focus-visible, [role="link"]:focus-visible {
            outline: 2px solid #0B6E66;
            outline-offset: 2px;
        }
        @media (prefers-reduced-motion: reduce) {
            *, *::before, *::after {
                animation-duration: 0.01ms !important;
                transition-duration: 0.01ms !important;
            }
        }
    `}</style>
) : null;

export default function RootLayout() {
    // Load editorial typography globally so every route & deep link gets VamoDisplay + VamoSans
    useFonts({
        VamoDisplay: require('../assets/editorial/display.ttf'),
        VamoSans: require('../assets/editorial/sans.ttf'),
    });

    return (
        <AuthProvider>
            <FavoritesProvider>
                <CartProvider>
                    <NotificationProvider>
                        <FavoriteAnimationProvider>
                            <VamoConfirmHost>
                                {WebGlobalStyles}
                                <StatusBar style="dark" />
                                <Stack screenOptions={{ headerShown: false }}>
                                    <Stack.Screen name="(tabs)" />
                                    <Stack.Screen name="login" />
                                    <Stack.Screen name="register" />
                                    <Stack.Screen name="forgot-password" />
                                    <Stack.Screen name="reset-password" />
                                    <Stack.Screen name="become-creator" />
                                    <Stack.Screen name="new-itinerary" />
                                    <Stack.Screen name="await-review" />
                                    <Stack.Screen name="creator-itinerary/[id]" />
                                    <Stack.Screen name="created-itineraries" />
                                    <Stack.Screen name="my-reviews" />
                                    <Stack.Screen name="my-questions" />
                                    <Stack.Screen name="creator-questions" />
                                    <Stack.Screen name="creator-earnings" />
                                    <Stack.Screen name="creator-sales" />
                                    <Stack.Screen name="creator-reviews" />
                                    <Stack.Screen name="creator-settings" />
                                    <Stack.Screen name="account/personal-data" />
                                    <Stack.Screen name="account/notifications" />
                                    <Stack.Screen name="account/security" />
                                    <Stack.Screen name="how-it-works" />
                                    <Stack.Screen name="about-vamo" />
                                    <Stack.Screen name="legal/[doc]" />
                                    <Stack.Screen name="how-you-get-paid" />
                                    <Stack.Screen name="help/index" />
                                    <Stack.Screen name="help/contact-support" />
                                </Stack>
                            </VamoConfirmHost>
                        </FavoriteAnimationProvider>
                    </NotificationProvider>
                </CartProvider>
            </FavoritesProvider>
        </AuthProvider>
    );
}
