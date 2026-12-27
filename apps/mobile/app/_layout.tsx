import { useEffect } from 'react';
import { Stack, usePathname, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Platform } from 'react-native';
import { FavoriteAnimationProvider } from '../src/components/providers/FavoriteAnimationProvider';
import { NotificationProvider } from '../src/components/providers/NotificationProvider';
import { FavoritesProvider } from '../src/hooks/useFavorites';
import { CartProvider } from '../src/hooks/useCart';
import { AuthProvider, useAuth } from '../src/contexts/AuthContext';
import { VamoConfirmHost } from '../src/components/common/VamoConfirmHost';
import { TermsReacceptGate } from '../src/components/legal/TermsReacceptGate';
import { startWebAnalytics, trackPageView } from '../src/services/webAnalytics';
import { routeFromSegments } from '../src/services/webAnalyticsEvents';

// Visitas e cliques no painel Analytics da Vercel (só no navegador).
startWebAnalytics();

/** Gate inside VamoConfirmHost. Confirm uses its own Modal, so it stacks above the terms Modal. */
function TermsReacceptHost() {
    const { accessToken, logout, needsTermsReaccept, markTermsAccepted } = useAuth();
    return (
        <TermsReacceptGate
            visible={needsTermsReaccept}
            accessToken={accessToken}
            onAccepted={markTermsAccepted}
            onLogout={logout}
        />
    );
}

/** Conta uma visita a cada troca de página. Não desenha nada. */
function PageViewTracker() {
    const pathname = usePathname();
    const route = routeFromSegments(useSegments());
    useEffect(() => {
        trackPageView(route, pathname);
    }, [route, pathname]);
    return null;
}

/**
 * CSS global injetado apenas no Web. Hoje cobre:
 *   - foco visível em pickers de data/hora (acessibilidade por teclado).
 *
 * Os inputs HTML nativos dentro dos pickers ficam invisíveis (opacity 0)
 * para que o botão visual seja a UI principal. Mas usuários de teclado
 * precisam de feedback de foco — :focus-within no wrapper desenha o
 * anel teal no botão visível.
 */
const WebGlobalStyles = Platform.OS === 'web' ? (
    // @ts-ignore — <style> é HTML válido no Expo Web
    <style>{`
        .vamo-picker-focus-ring:focus-within {
            outline: 2px solid #28C9BF;
            outline-offset: 2px;
        }
    `}</style>
) : null;

export default function RootLayout() {
    return (
        <AuthProvider>
            <FavoritesProvider>
                <CartProvider>
                    <NotificationProvider>
                        <FavoriteAnimationProvider>
                            <VamoConfirmHost>
                                {WebGlobalStyles}
                                <PageViewTracker />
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
                                <TermsReacceptHost />
                            </VamoConfirmHost>
                        </FavoriteAnimationProvider>
                    </NotificationProvider>
                </CartProvider>
            </FavoritesProvider>
        </AuthProvider>
    );
}
