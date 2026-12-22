import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { FavoriteAnimationProvider } from '../src/components/providers/FavoriteAnimationProvider';
import { NotificationProvider } from '../src/components/providers/NotificationProvider';
import { FavoritesProvider } from '../src/hooks/useFavorites';
import { CartProvider } from '../src/hooks/useCart';
import { AuthProvider } from '../src/contexts/AuthContext';
import { VamoConfirmHost } from '../src/components/common/VamoConfirmHost';
import { applyWebBaseFont } from '../src/utils/webFont';
import { DesktopShell } from '../src/components/desktop/DesktopShell';
// Guarda o endereço de chegada antes de qualquer navegação (ver firstVisit.ts).
import '../src/features/welcome/firstVisit';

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
            outline: 2px solid #006e65;
            outline-offset: 2px;
        }
        /* Foco dos campos na cor da marca. */
        input:focus-visible, textarea:focus-visible {
            outline: 2px solid #006e65;
            outline-offset: 3px;
            border-radius: 6px;
        }
        /* Mouse: mesmos efeitos do protótipo. Só em quem tem mouse, não em toque. */
        @media (hover: hover) and (pointer: fine) {
            [role="button"], [role="link"], [tabindex="0"], [data-hover] {
                transition: opacity .2s ease, background-color .2s ease, filter .2s ease !important;
            }
            /* Só o elemento clicável mais interno responde: fundos de janela e cartões ficam de fora. */
            :is([tabindex="0"], button):not(:disabled):not([data-hover]):not(:empty):not(:has([tabindex="0"], button)):not(input):not(textarea):hover { opacity: .8 !important; }
            [data-hover="chip"]:hover { background-color: rgba(255,255,255,.2) !important; }
            [data-hover="button"]:hover { filter: brightness(.82); }
            [data-hoverzoom] { transition: transform .55s ease; }
            [data-hover="card"]:hover [data-hoverzoom] { transform: scale(1.04); }
        }
        @media (prefers-reduced-motion: reduce) {
            [data-hoverzoom] { transition: none; }
            [data-hover="card"]:hover [data-hoverzoom] { transform: none; }
        }
    `}</style>
) : null;

export default function RootLayout() {
    useEffect(applyWebBaseFont, []);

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
                                    <Stack.Screen name="welcome" />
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
