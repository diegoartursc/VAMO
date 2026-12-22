/**
 * VAMO Mobile — Preferências de notificação.
 *
 * NOTA: ainda NÃO existe backend de preferências de notificação. Por isso
 * persistimos localmente no AsyncStorage, namespeado por travelerId (mesmo
 * padrão do carrinho/favoritos pra não vazar entre contas no mesmo device).
 *
 * TODO(backend): quando existir PATCH /api/.../notification-preferences,
 * trocar a persistência local por chamada autenticada e hidratar daqui.
 */
import React, { useState, useEffect } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { haptics } from '../../src/services/haptics';
import { useAuth } from '../../src/contexts/AuthContext';
import { Box, Btn, C, H3, Head, Loading, P, Page, Small, T } from '../../src/components/v6';

const PREFS_KEY_PREFIX = '@vamo_notification_prefs';
const keyFor = (travelerId?: string | null) => travelerId ? `${PREFS_KEY_PREFIX}:${travelerId}` : null;

interface PrefItem {
    key: string;
    title: string;
    description: string;
    /** Só aparece para roteiristas. */
    creatorOnly?: boolean;
    default: boolean;
}

const PREF_ITEMS: PrefItem[] = [
    { key: 'purchases', title: 'Purchases and orders', description: 'Updates about purchases, status and confirmations.', default: true },
    { key: 'purchasedUpdates', title: 'Updates to purchased itineraries', description: 'When an itinerary you bought is updated by its creator.', default: true },
    { key: 'questionAnswers', title: 'Answers to your questions', description: 'When a creator answers a question of yours.', default: true },
    { key: 'promotions', title: 'Promotions and news', description: 'Offers, launches and news from VAMO.', default: false },
    { key: 'creatorSales', title: 'Sales of your itineraries', description: 'Alerts when you sell a published itinerary.', creatorOnly: true, default: true },
    { key: 'creatorReviews', title: 'Reviews received', description: 'When someone reviews one of your itineraries.', creatorOnly: true, default: true },
];

export default function NotificationsScreen() {
    const router = useRouter();
    const { user, isAuthenticated, isLoading } = useAuth();
    const isCreator = !!user?.creatorId;

    const visibleItems = PREF_ITEMS.filter((i) => !i.creatorOnly || isCreator);

    const [prefs, setPrefs] = useState<Record<string, boolean>>({});
    const [hydrated, setHydrated] = useState(false);

    useEffect(() => {
        const defaults: Record<string, boolean> = {};
        PREF_ITEMS.forEach((i) => { defaults[i.key] = i.default; });

        const key = keyFor(user?.travelerId);
        if (!key) { setPrefs(defaults); setHydrated(true); return; }
        let alive = true;
        AsyncStorage.getItem(key)
            .then((raw) => {
                if (!alive) return;
                if (raw) {
                    try {
                        const saved = JSON.parse(raw);
                        setPrefs({ ...defaults, ...saved });
                        return;
                    } catch { /* fallback abaixo */ }
                }
                setPrefs(defaults);
            })
            .catch(() => setPrefs(defaults))
            .finally(() => { if (alive) setHydrated(true); });
        return () => { alive = false; };
    }, [user?.travelerId]);

    const toggle = (itemKey: string) => {
        haptics.selection();
        setPrefs((prev) => {
            const next = { ...prev, [itemKey]: !prev[itemKey] };
            const storageKey = keyFor(user?.travelerId);
            if (storageKey) AsyncStorage.setItem(storageKey, JSON.stringify(next)).catch(() => {});
            return next;
        });
    };

    return (
        <Page fallback="/profile">
            <Head title="Notifications" eyebrow="Account" />
            {!hydrated || isLoading ? <Loading /> : !isAuthenticated ? (
                <Box>
                    <P>Sign in to your account to set up notifications.</P>
                    <Btn label="Sign in" onPress={() => router.push('/login')} />
                </Box>
            ) : (
                <>
                    <Box>
                        <H3 first>By email, always</H3>
                        <P>
                            Essential updates always arrive at your account email: purchase confirmation,
                            security (password reset and change) and answers to your questions.
                            {isCreator ? ' As a creator, you also get sales, approved itineraries or requested changes, new questions and new reviews.' : ''}
                        </P>
                    </Box>
                    <Box>
                        <H3 first>In-app preferences (coming soon)</H3>
                        {visibleItems.map((item) => (
                            <View key={item.key} style={styles.row}>
                                <View style={{ flex: 1 }}>
                                    <T>{item.title}</T>
                                    <Small>{item.description}</Small>
                                </View>
                                <Switch
                                    value={!!prefs[item.key]}
                                    onValueChange={() => toggle(item.key)}
                                    trackColor={{ false: C.line, true: C.green }}
                                    thumbColor="#fff"
                                    accessibilityLabel={item.title}
                                />
                            </View>
                        ))}
                        <Small>
                            These options don't control any sending yet: they're saved only on this
                            device and will take effect when the notification center arrives.
                            Essential email updates don't depend on them.
                        </Small>
                    </Box>
                </>
            )}
        </Page>
    );
}

const styles = StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
});
