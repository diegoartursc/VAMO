import React, { useState, useCallback, useMemo } from 'react';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { formatMoney } from '@vamo/shared/itinerary';
import { useCart, CartItemMeta } from '../../src/hooks/useCart';
import { haptics } from '../../src/services/haptics';
import { confirm } from '../../src/utils/confirm';
import { notify } from '../../src/utils/notify';
import { getCoverImages } from '../../src/utils/itineraryMedia';
import { Actions, Box, Btn, C, H3, Head, LinkRow, Loading, P, Page, SANS, Small, Split, T, useV6 } from '../../src/components/v6';

// ─── Tipo mínimo usado pelo card do carrinho ─────────────────────
// Derivado do CartItemMeta hidratado pelo CartProvider — uma única fonte de
// verdade pra disponibilidade. Mantemos esse shape porque os subcomponentes
// (CartItemCard, OrderSummary) já consomem essas chaves.
interface CartItemData {
    id: string;
    title: string;
    destination: string;
    country: string;
    price: number;
    currency?: string;
    duration: number;
    images: string[];          // URLs já normalizadas
    creator: { name: string; avatar: string };
    lifetimeAccess?: boolean;
    /** true só quando o provider hidratou e classificou como 'available'. */
    available: boolean;
    /** Estado da hidratação. 'checking_error' = falha de rede/5xx transiente
     *  (o item continua no carrinho, só não pôde ser confirmado agora).
     *  Indisponibilidade CONFIRMADA (404, pausado/arquivado, já comprado)
     *  nunca chega aqui — o provider remove o id automaticamente. */
    status: 'loading' | 'available' | 'checking_error';
}

const PLACEHOLDER_IMG =
    'https://images.unsplash.com/photo-1488646953014-85cb44e25828?q=80&w=900&auto=format&fit=crop';

/** Converte CartItemMeta (provider) → CartItemData (UI). */
function metaToItem(meta: CartItemMeta): CartItemData {
    const it = meta.itinerary;
    const imgs: string[] = Array.isArray(it?.images)
        ? it.images.map((x: any) => (typeof x === 'string' ? x : x?.url)).filter(Boolean)
        : [];
    return {
        id: meta.id,
        title: it?.title || 'Itinerary',
        destination: it?.destination || '',
        country: it?.country || '',
        currency: it?.currency,
        price: Number(it?.price) || 0,
        duration: Number(it?.duration) || 0,
        images: imgs.length ? imgs : [PLACEHOLDER_IMG],
        creator: {
            name: it?.creator?.traveler?.name || it?.creator?.name || 'VAMO Creator',
            avatar: it?.creator?.traveler?.avatar || '👤',
        },
        lifetimeAccess: Boolean(it?.lifetimeAccess),
        available: meta.status === 'available',
        status: meta.status,
    };
}

// ─── Helpers ────────────────────────────────────────────────────
const formatPrice = (price: number,currency?: string) =>
    price > 0 ? formatMoney(price,currency) : 'Free';

// ════════════════════════════════════════════════════════════════
//  SCREEN
// ════════════════════════════════════════════════════════════════
export default function CartScreen() {
    const router = useRouter();
    const {
        cartItems,
        itemsMeta,
        removeFromCart,
        clearCart,
        reloadAvailability,
        isLoading,
        isResolving,
    } = useCart();

    // Derivado do provider — preserva a ordem do storage e respeita a
    // hidratação. Nada de fetch em paralelo aqui: a tela e o badge da tab
    // consomem A MESMA fonte (CartProvider).
    const items: CartItemData[] = useMemo(
        () => cartItems
            .map((id) => itemsMeta[id])
            .filter(Boolean)
            .map(metaToItem),
        [cartItems, itemsMeta],
    );

    const [refreshing, setRefreshing] = useState(false);

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        try { await reloadAvailability(); } finally { setRefreshing(false); }
    }, [reloadAvailability]);

    // Revalida disponibilidade sempre que a aba do carrinho ganha foco —
    // cobre o caso de o usuário ter pausado/comprado algo em outra tela e
    // voltado pro carrinho sem dar pull-to-refresh manualmente.
    useFocusEffect(useCallback(() => { reloadAvailability(); }, [reloadAvailability]));

    // Estado de loading combinado: storage hidratando OU resolução pendente
    // de itens já no carrinho (cartItems já presente mas itemsMeta vazio).
    const loading =
        isLoading ||
        (cartItems.length > 0 && items.length < cartItems.length) ||
        (cartItems.length > 0 && isResolving && items.every((it) => it.status === 'loading'));

    const availableItems = items.filter((it) => it.status === 'available');
    const checkingErrorItems = items.filter((it) => it.status === 'checking_error');
    const checkingErrorCount = checkingErrorItems.length;
    const isEmpty = !loading && cartItems.length === 0;
    const first = availableItems[0];
    const { mobile } = useV6();

    const handleRemove = async (item: CartItemData) => {
        haptics.medium();
        const ok = await confirm({
            title: 'Remove from cart?',
            message: `"${item.title}" will be removed.`,
            confirmText: 'Remove',
            action: 'removeFromCart',
        });
        if (ok) { haptics.light(); removeFromCart(item.id); }
    };

    // No celular o botão desce para a linha de baixo: ao lado, espremia o nome.
    const removeButton = (item: CartItemData) => (
        <Btn soft label="Remove" onPress={() => handleRemove(item)} accessibilityLabel={`Remove ${item.title} from cart`} />
    );

    const handleClearAll = async () => {
        haptics.medium();
        const ok = await confirm({
            title: 'Clear cart?',
            message: 'All itineraries will be removed.',
            confirmText: 'Clear all',
            action: 'clearCart',
        });
        if (ok) { haptics.light(); clearCart(); }
    };

    /**
     * Checkout do carrinho. MVP: o backend só aceita compra de UM roteiro
     * por requisição (POST /itineraries/:id/purchase). Por isso, mandamos
     * o primeiro item para o fluxo de checkout existente.
     * Se houver múltiplos itens, avisamos o usuário antes.
     * Sempre revalida disponibilidade ANTES de seguir pro checkout — o item
     * pode ter sido pausado/comprado em outro lugar entre a última hidratação
     * e o toque no botão.
     * TODO (futuro): implementar checkout multi-item no backend (orders +
     * order_items) e navegar para um summary screen aqui.
     */
    const handleCheckout = async () => {
        if (availableItems.length === 0) return;
        const refreshed = await reloadAvailability();
        const stillAvailable = cartItems
            .map((id) => refreshed[id])
            .filter((m): m is CartItemMeta => !!m && m.status === 'available')
            .map(metaToItem);
        if (stillAvailable.length === 0) {
            haptics.warning();
            notify({
                title: 'Itinerary no longer available',
                message: 'This itinerary is no longer available for purchase and was removed from your cart.',
                variant: 'warning',
            });
            return;
        }
        haptics.bookingConfirmed();
        const proceed = (it: CartItemData) => {
            router.push({
                pathname: '/checkout/itinerary-contact' as any,
                params: { itineraryId: it.id, price: it.price.toString(), source: 'cart' },
            });
        };
        if (first.id !== stillAvailable[0].id || first.price !== stillAvailable[0].price || first.currency !== stillAvailable[0].currency) {
            notify({title:'Cart updated',message:'Review the updated itinerary and total before continuing.',variant:'warning'});
            return;
        }
        if (stillAvailable.length === 1) { proceed(stillAvailable[0]); return; }
        const ok = await confirm({
            title: 'One itinerary at a time',
            icon: 'cart-outline',
            message: `You have ${stillAvailable.length} itineraries available, but checkout currently handles one purchase at a time. We'll start with "${stillAvailable[0].title}" for ${formatPrice(stillAvailable[0].price,stillAvailable[0].currency)}. The rest stay in your cart.`,
            confirmText: 'Buy first one',
        });
        if (ok) proceed(stillAvailable[0]);
    };

    return (
        <Page
            fallback="/"
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.green} />}
        >
            <Head title="Your cart" eyebrow="Digital itineraries" />
            {loading ? <Loading label="Loading cart..." /> : isEmpty ? (
                <Split
                    left={(
                        <Box>
                            <P>Choose an itinerary to start planning.</P>
                            <Btn label="Explore trips" onPress={() => router.push('/itineraries')} />
                        </Box>
                    )}
                    right={<Box><H3 first>Order summary</H3><Total amount={0} /></Box>}
                />
            ) : (
                <Split
                    left={(
                        <Box>
                            {/* checking_error é falha de conexão, passageira: o roteiro continua no carrinho. */}
                            {checkingErrorCount > 0 && (
                                <P>
                                    We couldn't confirm {checkingErrorCount} {checkingErrorCount === 1 ? 'itinerary' : 'itineraries'} right
                                    now. Check your connection.
                                </P>
                            )}
                            {items.map((item) => (
                                <View key={item.id} style={styles.item}><View style={styles.line}>
                                    <View style={{ flex: 1, minWidth: 0 }}>
                                        <LinkRow
                                            image={getCoverImages(item)[0] ?? ''}
                                            last
                                            title={item.destination || item.title}
                                            sub={item.available
                                                ? [
                                                    item.duration > 0 && `${item.duration} ${item.duration === 1 ? 'day' : 'days'}`,
                                                    item.country,
                                                ].filter(Boolean).join(' · ')
                                                : 'We couldn\'t confirm right now.'}
                                            right={item.available ? formatPrice(item.price,item.currency) : undefined}
                                            onPress={item.available ? () => router.push(`/itinerary/${item.id}`) : undefined}
                                            accessibilityLabel={`Open ${item.title}`}
                                        />
                                    </View>
                                    {!mobile && removeButton(item)}
                                </View>
                                <View style={styles.line}>
                                    <Small style={{ flex: 1 }}>{[`By ${item.creator.name}`, item.lifetimeAccess && 'Lifetime access'].filter(Boolean).join(' · ')}</Small>
                                    {mobile && removeButton(item)}
                                </View>
                                </View>
                            ))}
                            {items.length > 1 && (
                                <Actions style={{ marginBottom: 0 }}><Btn soft label="Clear all" onPress={handleClearAll} /></Actions>
                            )}
                        </Box>
                    )}
                    right={(
                        <Box>
                            <H3 first>Order summary</H3>
                            {first && <T>{first.title}</T>}
                            <Total amount={first?.price??0} currency={first?.currency}/>
                            {availableItems.length > 0 ? (
                                <>
                                    <Btn label={first.price>0?'Buy one itinerary · '+formatPrice(first.price,first.currency):'Claim for free'} onPress={handleCheckout} />
                                    <P>
                                        {availableItems.length > 1
                                            ? 'Only this itinerary will be purchased. The rest stay in your cart.'
                                            : 'Secure payment · instant access after confirmation.'}
                                    </P>
                                </>
                            ) : (
                                <Small>No itineraries available for purchase right now. Try again later.</Small>
                            )}
                        </Box>
                    )}
                />
            )}
        </Page>
    );
}

function Total({ amount,currency }: { amount: number;currency?:string }) {
    return (
        <View style={styles.row}>
            <Text style={styles.total}>Total</Text>
            <Text style={[styles.total, { fontWeight: '600' }]}>{formatMoney(amount,currency)}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    item: { paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: C.line },
    line: { flexDirection: 'row', alignItems: 'center', gap: 14 },
    row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 16 },
    total: { fontFamily: SANS, fontSize: 20, color: C.ink },
});
