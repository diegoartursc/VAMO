import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Platform } from 'react-native';
import { FavoriteAnimationProvider } from '../src/components/providers/FavoriteAnimationProvider';
import { NotificationProvider } from '../src/components/providers/NotificationProvider';
import { FavoritesProvider } from '../src/hooks/useFavorites';
import { CartProvider } from '../src/hooks/useCart';
import { AuthProvider } from '../src/contexts/AuthContext';
import { VamoConfirmHost } from '../src/components/common/VamoConfirmHost';
import { DesktopShell } from '../src/components/desktop/DesktopShell';

/**
 * CSS global injetado apenas no Web. Hoje cobre:
 *   - foco visível em pickers de data/hora (acessibilidade por teclado);
 *   - no computador, foco dos campos na cor da marca e resposta ao mouse.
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
        /* Computador: resposta ao mouse e foco de teclado na cor da marca. */
        @media (min-width: 920px) {
            input:focus-visible, textarea:focus-visible {
                outline: 2px solid #28C9BF;
                outline-offset: 3px;
                border-radius: 6px;
            }
        }
        @media (min-width: 920px) and (hover: hover) {
            [role="button"], [role="link"], [tabindex="0"] { transition: filter .15s ease; }
            [role="button"]:hover, [role="link"]:hover, [tabindex="0"]:hover { filter: brightness(.96); }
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
                                <StatusBar style="dark" />
                                <DesktopShell>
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
                                </DesktopShell>
                            </VamoConfirmHost>
                        </FavoriteAnimationProvider>
                    </NotificationProvider>
                </CartProvider>
            </FavoritesProvider>
        </AuthProvider>
    );
}
