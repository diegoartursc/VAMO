/**
 * Central de notificações in-app.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { theme } from '../src/theme/theme';
import { ScreenHeader } from '../src/components/common/ScreenHeader';
import { useAuth } from '../src/contexts/AuthContext';
import VamoButton from '../src/components/common/VamoButton';
import { notify } from '../src/utils/notify';
import {
    getNotifications,
    markAllNotificationsRead,
    markNotificationRead,
    type AppNotification,
} from '../src/services/api';

function formatWhen(iso: string): string {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export default function NotificationsCenterScreen() {
    const router = useRouter();
    const { isAuthenticated, accessToken, isLoading: authLoading } = useAuth();
    const [items, setItems] = useState<AppNotification[]>([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(false);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const [markingAll, setMarkingAll] = useState(false);
    const requestIdRef = useRef(0);
    const loadingMoreRef = useRef(false);
    const refreshingRef = useRef(false);
    const loadingRef = useRef(false);

    const load = useCallback(async (nextPage: number, mode: 'replace' | 'append' | 'refresh') => {
        if (!accessToken) {
            setItems([]);
            setUnreadCount(0);
            setLoading(false);
            setRefreshing(false);
            loadingRef.current = false;
            refreshingRef.current = false;
            loadingMoreRef.current = false;
            return;
        }
        if (mode === 'append') {
            if (loadingMoreRef.current || refreshingRef.current || loadingRef.current) return;
            loadingMoreRef.current = true;
            setLoadingMore(true);
        } else {
            requestIdRef.current += 1;
            loadingMoreRef.current = false;
            setLoadingMore(false);
            if (mode === 'refresh') {
                refreshingRef.current = true;
                loadingRef.current = false;
                setRefreshing(true);
                setLoading(false);
            } else {
                loadingRef.current = true;
                refreshingRef.current = false;
                setLoading(true);
                setRefreshing(false);
            }
        }
        const requestId = requestIdRef.current;
        try {
            const data = await getNotifications(accessToken, nextPage, 20);
            if (requestId !== requestIdRef.current) return;
            setItems((prev) => {
                if (mode !== 'append') return data.notifications;
                const seen = new Set(prev.map((n) => n.id));
                return [...prev, ...data.notifications.filter((n) => !seen.has(n.id))];
            });
            setUnreadCount(data.unreadCount);
            setHasMore(data.hasMore);
            setPage(data.page);
        } catch (err: any) {
            if (requestId !== requestIdRef.current) return;
            await notify({
                title: 'Couldn\'t load notifications',
                message: err?.message || 'Please try again.',
                variant: 'error',
            });
        } finally {
            if (requestId === requestIdRef.current) {
                if (mode === 'append') loadingMoreRef.current = false;
                if (mode === 'refresh') refreshingRef.current = false;
                if (mode === 'replace') loadingRef.current = false;
                setLoading(false);
                setRefreshing(false);
                setLoadingMore(false);
            }
        }
    }, [accessToken]);

    useEffect(() => {
        if (authLoading) return;
        load(1, 'replace');
    }, [authLoading, load]);

    const onOpen = async (item: AppNotification) => {
        if (!item.read && accessToken) {
            try {
                const result = await markNotificationRead(item.id, accessToken);
                setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, read: true } : n)));
                setUnreadCount(result.unreadCount);
            } catch {
                // A lista continua utilizável mesmo se a marcação falhar.
            }
        }
        const itineraryId = typeof item.data?.itineraryId === 'string' ? item.data.itineraryId : null;
        if (itineraryId) router.push(`/itinerary/${itineraryId}` as any);
    };

    const onMarkAll = async () => {
        if (!accessToken || unreadCount === 0) return;
        setMarkingAll(true);
        try {
            await markAllNotificationsRead(accessToken);
            setItems((prev) => prev.map((n) => ({ ...n, read: true })));
            setUnreadCount(0);
        } catch (err: any) {
            await notify({
                title: 'Couldn\'t mark all as read',
                message: err?.message || 'Please try again.',
                variant: 'error',
            });
        } finally {
            setMarkingAll(false);
        }
    };

    if (authLoading || loading) {
        return (
            <View style={s.container}>
                <ScreenHeader title="Notifications" fallback="/(tabs)" />
                <View style={s.center}><ActivityIndicator color={theme.colors.primary} /></View>
            </View>
        );
    }

    if (!isAuthenticated) {
        return (
            <View style={s.container}>
                <ScreenHeader title="Notifications" subtitle="Updates about your trips and account." fallback="/(tabs)" />
                <View style={s.center}>
                    <Text style={s.emptyTitle}>Sign in to see notifications</Text>
                    <Text style={s.emptyText}>Purchases, answers and review replies show up here after you sign in.</Text>
                    <VamoButton label="Sign in" onPress={() => router.push({ pathname: '/login', params: { next: '/notifications' } } as any)} />
                </View>
            </View>
        );
    }

    return (
        <View style={s.container}>
            <ScreenHeader
                title="Notifications"
                subtitle={unreadCount > 0 ? `${unreadCount} unread` : 'You\'re all caught up.'}
                fallback="/(tabs)"
            />
            {unreadCount > 0 && (
                <View style={s.toolbar}>
                    <VamoButton
                        label="Mark all as read"
                        onPress={onMarkAll}
                        variant="secondary"
                        size="sm"
                        loading={markingAll}
                    />
                </View>
            )}
            <FlatList
                data={items}
                keyExtractor={(item) => item.id}
                contentContainerStyle={items.length === 0 ? s.emptyList : s.list}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(1, 'refresh')} tintColor={theme.colors.primary} />}
                onEndReached={() => {
                    if (hasMore && !loadingMoreRef.current && !loadingRef.current && !refreshingRef.current) {
                        load(page + 1, 'append');
                    }
                }}
                onEndReachedThreshold={0.4}
                ListEmptyComponent={(
                    <View style={s.center}>
                        <Text style={s.emptyTitle}>No notifications yet</Text>
                        <Text style={s.emptyText}>
                            When something happens on your account — a purchase, an answer, or a creator reply — it will show up here.
                        </Text>
                    </View>
                )}
                ListFooterComponent={loadingMore ? <ActivityIndicator style={{ marginVertical: 16 }} color={theme.colors.primary} /> : null}
                renderItem={({ item }) => (
                    <TouchableOpacity
                        style={[s.card, !item.read && s.cardUnread]}
                        onPress={() => onOpen(item)}
                        activeOpacity={0.85}
                    >
                        <View style={s.cardTop}>
                            <Text style={s.cardTitle}>{item.title}</Text>
                            {!item.read && <View style={s.dot} />}
                        </View>
                        <Text style={s.cardBody}>{item.body}</Text>
                        <Text style={s.cardWhen}>{formatWhen(item.createdAt)}</Text>
                    </TouchableOpacity>
                )}
            />
        </View>
    );
}

const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.colors.background },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 10 },
    emptyList: { flexGrow: 1 },
    list: { padding: 16, paddingBottom: 40, gap: 10 },
    toolbar: { paddingHorizontal: 16, paddingTop: 8, alignItems: 'flex-start' },
    emptyTitle: { fontSize: 18, fontWeight: '800', color: theme.colors.text.primary, textAlign: 'center' },
    emptyText: { fontSize: 14, lineHeight: 20, color: theme.colors.text.secondary, textAlign: 'center' },
    card: {
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderRadius: 14,
        padding: 14,
        gap: 6,
    },
    cardUnread: { borderColor: theme.colors.primary, backgroundColor: '#F3FBFA' },
    cardTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    cardTitle: { flex: 1, fontSize: 15, fontWeight: '800', color: theme.colors.text.primary },
    cardBody: { fontSize: 14, lineHeight: 20, color: theme.colors.text.secondary },
    cardWhen: { fontSize: 12, color: theme.colors.text.tertiary },
    dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: theme.colors.primary },
});
