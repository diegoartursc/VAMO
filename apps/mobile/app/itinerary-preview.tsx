/**
 * VAMO Mobile — Prévia do Roteiro
 *
 * Espelha FIELMENTE a tela pública de detalhes (apps/mobile/app/(tabs)/itinerary/[id].tsx)
 * usando o estado atual do form de criação (carregado de AsyncStorage).
 *
 * Mesmas seções, mesma hierarquia, mesmos estilos, mesma ordem.
 * Ações de comprador (favoritar, compartilhar, carrinho, comprar) são
 * exibidas visualmente mas desabilitadas, mantendo a fidelidade visual.
 *
 * Conteúdo "vitrine" pré-compra (vem da tela pública) e em seguida o
 * conteúdo profundo dos módulos ativos (dias, hospedagens, atrações,
 * transporte, restaurantes, voo, dicas, checklist) para que o roteirista
 * possa revisar tudo antes de enviar para análise.
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
    View, Text, StyleSheet, ScrollView, Image, TouchableOpacity,
    Dimensions, StatusBar, Platform, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { safeBack } from '../src/utils/navigation';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../src/theme/theme';
import { useDesktop } from '../src/hooks/useDesktop';
import { CoverCarousel } from '../src/components/common/CoverCarousel';
import MediaGallery from '../src/components/common/MediaGallery';
import { getCoverImages, getCoverFocalPoint } from '../src/utils/itineraryMedia';
import CollapsibleSection from '../src/components/common/CollapsibleSection';
import { Icon } from '../src/components/common/Icons';
import { VerifiedBadge } from '../src/components/creator/VerifiedBadge';
import { CreatorAvatar } from '../src/components/common/CreatorAvatar';
import { VERIFICATION_CONFIGS } from '../src/types/creator';
import FAQSection from '../src/components/FAQSection';
import { getReceivedModules } from '../src/utils/itineraryCardBadges';
import { getCurrencyRates } from '../src/services/api';
import { haptics } from '../src/services/haptics';
import { useAuth } from '../src/contexts/AuthContext';
import BudgetSummaryCard from '../src/components/dashboard/BudgetSummaryCard';
import PeopleSimulator from '../src/components/dashboard/PeopleSimulator';
import type {
    ItineraryFormState, Day, Activity, Accommodation, Transport,
    RestaurantItem, AttractionItem, ChecklistItem,
    CostReferencesGroup,
} from '@vamo/shared/itinerary';
import { getCostReferences, calculateBudgetSummary, formatMoney, formatTimeForDisplay, getCurrencySymbol } from '@vamo/shared/itinerary';
import { convertToBase } from '../src/utils/currencyConversion';
import { BASE_CURRENCY, getCuisineLabel, getChecklistCategoryLabel } from '@vamo/shared/itinerary';

// Handoff one-shot: payload do form serializado em new-itinerary é lido aqui
// e APAGADO no mesmo useEffect. Sem isso, dois usuários no mesmo dispositivo
// herdavam o draft anterior. A chave usada é namespeada por travelerId
// (consistente com new-itinerary), mas mantemos a legacy global como fallback
// pra leituras de rascunhos não-migrados.
const PREVIEW_KEY_PREFIX = '@vamo_preview_itinerary';
const LEGACY_PREVIEW_KEY = '@vamo_preview_itinerary';
const previewKeyFor = (travelerId: string | null | undefined) =>
    travelerId ? `${PREVIEW_KEY_PREFIX}:${travelerId}` : null;
/** @deprecated mantido apenas pra compat com imports externos; nada novo deve usar. */
export const PREVIEW_KEY = LEGACY_PREVIEW_KEY;

const { width: SCREEN_W } = Dimensions.get('window');

const MODULE_LABELS: Record<string, string> = {
    voo: 'Airfare',
    hospedagem: 'Lodging',
    passeios: 'Tours & Attractions',
    transporte: 'Local Transportation',
    restaurantes: 'Food',
    extras: 'Extra Expenses',
};
const MODULE_ICONS: Record<string, string> = {
    voo: 'plane',
    hospedagem: 'hotel',
    passeios: 'compass',
    transporte: 'car',
    restaurantes: 'utensils',
    extras: 'star',
};

function parseValue(v?: string | null): number {
    if (!v) return 0;
    const n = parseFloat(String(v).replace(',', '.'));
    return Number.isNaN(n) ? 0 : n;
}

function buildManualEntries(form: ItineraryFormState) {
    const entries: Array<{
        moduleKey: string;
        priceValue: string;
        priceCurrency: string;
        label: string;
    }> = [];

    if (parseValue(form.flightSpending?.value) > 0) {
        entries.push({
            moduleKey: 'voo',
            priceValue: form.flightSpending!.value,
            priceCurrency: form.flightSpending!.currency || BASE_CURRENCY,
            label: MODULE_LABELS.voo,
        });
    }
    // Soma por módulo agregando todos os itens (mais limpo na vitrine)
    const sumPerModule = (
        items: Array<{ spending?: { value?: string; currency?: string } | null } | null | undefined> | undefined,
        moduleKey: string,
    ) => {
        const totals = new Map<string, number>();
        (items || []).forEach(it => {
            const v = parseValue(it?.spending?.value);
            if (v <= 0) return;
            const cur = it?.spending?.currency || form.currency || BASE_CURRENCY;
            totals.set(cur, (totals.get(cur) || 0) + v);
        });
        totals.forEach((value, currency) => {
            entries.push({
                moduleKey,
                priceValue: String(value),
                priceCurrency: currency,
                label: MODULE_LABELS[moduleKey] || moduleKey,
            });
        });
    };
    sumPerModule(form.accommodations, 'hospedagem');
    sumPerModule(form.attractions, 'passeios');
    sumPerModule(form.transports, 'transporte');
    sumPerModule(form.restaurants, 'restaurantes');

    // Extras: cada item pode ter moeda própria — agrupa por moeda
    const extrasTotals = new Map<string, number>();
    (form.extraSpendingItems || []).forEach(e => {
        const v = parseValue(e.value);
        if (v <= 0) return;
        const cur = e.currency || form.currency || BASE_CURRENCY;
        extrasTotals.set(cur, (extrasTotals.get(cur) || 0) + v);
    });
    extrasTotals.forEach((value, currency) => {
        entries.push({
            moduleKey: 'extras',
            priceValue: String(value),
            priceCurrency: currency,
            label: MODULE_LABELS.extras,
        });
    });

    return entries;
}

export default function ItineraryPreviewScreen() {
    const router = useRouter();
    const { isDesktop, content, page, contentWidth } = useDesktop('detail');
    const { user } = useAuth();
    const [form, setForm] = useState<ItineraryFormState | null>(null);
    const [loading, setLoading] = useState(true);
    const [rates, setRates] = useState<Record<string, number>>({});
    const [peopleCount, setPeopleCount] = useState<number>(1);

    useEffect(() => {
        (async () => {
            try {
                // Lê do bucket DESTE usuário (new-itinerary escreveu lá). Como
                // fallback, também tentamos o legacy global pra capturar previews
                // criados antes do namespacing. Em qualquer caso, APAGAMOS após
                // ler — handoff é one-shot, nunca sobreviver a logout.
                const userKey = previewKeyFor(user?.travelerId);
                let raw: string | null = null;
                if (userKey) {
                    raw = await AsyncStorage.getItem(userKey);
                    if (raw) AsyncStorage.removeItem(userKey).catch(() => {});
                }
                if (!raw) {
                    raw = await AsyncStorage.getItem(LEGACY_PREVIEW_KEY);
                    if (raw) AsyncStorage.removeItem(LEGACY_PREVIEW_KEY).catch(() => {});
                }
                if (raw) {
                    const parsed = JSON.parse(raw);
                    // Normaliza arrays de mídia defensivamente. Se uma versão
                    // antiga (ou um erro qualquer) salvou {url} em vez de
                    // string, ainda assim CoverCarousel/MediaGallery recebem
                    // string[] limpo. Também garante que NUNCA renderizamos
                    // travelProofUrl (comprovante admin-only) por aqui.
                    const normalizeUrls = (v: unknown): string[] =>
                        Array.isArray(v)
                            ? v.map((x: any) => (typeof x === 'string' ? x : (x?.url ?? '')))
                                .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
                            : [];
                    const safe: ItineraryFormState = {
                        ...parsed,
                        travelProofUrl: '', // nunca usar comprovante na prévia
                        highlightPhotos: normalizeUrls(parsed?.highlightPhotos),
                        images: normalizeUrls(parsed?.images),
                        mediaUrls: normalizeUrls(parsed?.mediaUrls),
                    };
                    setForm(safe);
                }
            } catch (e) {
                console.warn('[preview] erro lendo form:', e);
            } finally {
                setLoading(false);
            }
        })();
        getCurrencyRates().then(setRates).catch(() => undefined);
    }, [user?.travelerId]);

    function showDisabledHint() {
        haptics.light();
        // Visual feedback minimalista — o hint embaixo do bloco de preço já avisa.
    }

    // Hooks devem ser chamados em ordem consistente — manter antes de qualquer early return.
    const manualEntries = useMemo(() => form ? buildManualEntries(form) : [], [form]);

    if (loading) {
        return (
            <View style={[styles.container, { alignItems: 'center', justifyContent: 'center' }]}>
                <ActivityIndicator color={theme.colors.primary} />
            </View>
        );
    }

    if (!form) {
        return (
            <View style={[styles.container, { alignItems: 'center', justifyContent: 'center', padding: 24 }]}>
                <Ionicons name="alert-circle-outline" size={48} color={theme.colors.text.tertiary} />
                <Text style={{ marginTop: 12, fontSize: 16, color: theme.colors.text.secondary, textAlign: 'center' }}>
                    We couldn't load the preview. Go back to editing and try again.
                </Text>
                <TouchableOpacity onPress={() => safeBack(router, '/created-itineraries')} style={[styles.ghostBtn, { marginTop: 20 }]}>
                    <Text style={styles.ghostBtnText}>Back</Text>
                </TouchableOpacity>
            </View>
        );
    }

    // ─── Derivados (mesma lógica da tela pública) ──────────────────
    // Usa getCoverImages (utilitário central que cobre highlightPhotos +
    // images + mediaUrls e dedup). CoverCarousel mostra fallback elegante
    // quando o array volta vazio — sem precisar de URL placeholder.
    const heroSafe = getCoverImages(form);

    const priceNumber = form.price > 0 ? form.price : 0;
    const promoNumber = form.promoPrice && form.promoPrice > 0 ? form.promoPrice : 0;
    const effectivePrice = promoNumber || priceNumber;

    // Converte um valor para a moeda de referência (moeda-base do mercado) usando as taxas do
    // admin. Nome honesto: NÃO é BRL. Fallback: se faltar taxa, mostra o valor
    // como está (mesma degradação do código anterior).
    const formatInRefCurrency = (value: string | number, currency: string): string => {
        const n = typeof value === 'number' ? value : parseValue(String(value));
        if (n <= 0) return formatMoney(0);
        const converted = convertToBase(n, currency, rates);
        return formatMoney(converted ?? n);
    };

    const totalBase = manualEntries.reduce((s, e) => {
        const n = parseValue(e.priceValue);
        const rate = e.priceCurrency === BASE_CURRENCY ? 1 : (rates[e.priceCurrency] ?? 1);
        return s + n * rate;
    }, 0);
    const totalFormatted = totalBase > 0
        ? formatMoney(totalBase)
        : null;

    const creatorName = user?.name || 'You';
    const verificationLevel = 'basic' as const;
    const creatorReputation = VERIFICATION_CONFIGS[verificationLevel];

    const mainCountry = form.locations?.[0]?.country || form.country || '';
    const mainCity = form.locations?.[0]?.cities?.[0] || form.destination || '';
    const locParts: string[] = [];
    if (mainCountry && mainCity) locParts.push(`${mainCountry} (${mainCity})`);
    else if (mainCountry) locParts.push(mainCountry);
    else if (mainCity) locParts.push(mainCity);
    (form.locations || []).slice(1).forEach(loc => {
        const cities = (loc.cities || []).filter(Boolean).join(', ');
        if (loc.country && cities) locParts.push(`${loc.country} (${cities})`);
        else if (loc.country) locParts.push(loc.country);
        else if (cities) locParts.push(cities);
    });

    const hasActiveItinerary = form.activeModules?.includes('itinerario') && form.days?.length > 0;
    const hasActiveAcc = form.activeModules?.includes('hospedagem') && form.accommodations?.length > 0;
    const hasActiveAttr = form.activeModules?.includes('passeios') && form.attractions?.length > 0;
    const hasActiveRest = form.activeModules?.includes('restaurantes') && form.restaurants?.length > 0;
    const hasActiveTrans = form.activeModules?.includes('transporte') && form.transports?.length > 0;
    const hasActiveFlight = form.activeModules?.includes('voo')
        && (!!form.flightOutbound?.originCity || !!form.flightReturn?.originCity || !!form.flightOutbound?.airline);
    const hasActiveTips = form.activeModules?.includes('dicas') && (form.generalTips?.filter(t => t.trim()).length || 0) > 0;
    const hasActiveCheck = form.activeModules?.includes('checklist') && (form.checklistItems?.filter(c => c.item?.trim()).length || 0) > 0;

    return (
        <View style={[styles.container, page]}>
            <StatusBar barStyle="light-content" />

            <ScrollView style={styles.scrollView} contentContainerStyle={content} showsVerticalScrollIndicator={false}>
                {/* ── HERO (idêntico ao detalhe público) ── */}
                <View style={[styles.heroContainer, isDesktop && styles.heroDesktop]}>
                    <CoverCarousel
                        images={heroSafe}
                        height={420}
                        width={isDesktop ? contentWidth : undefined}
                        focalPoint={getCoverFocalPoint(form)}
                        panEnabled={false}
                    />
                    <LinearGradient
                        colors={['transparent', 'rgba(255,255,255,0.15)', 'rgba(255,255,255,0.6)']}
                        style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 80 }}
                        pointerEvents="none"
                    />

                    <BlurView intensity={80} tint="dark" style={styles.navBlur}>
                        <TouchableOpacity style={styles.backButton} onPress={() => safeBack(router, '/created-itineraries')}>
                            <Ionicons name="arrow-back" size={24} color="#fff" />
                        </TouchableOpacity>
                        <View style={styles.navActions}>
                            {/* Ações desabilitadas na prévia */}
                            <TouchableOpacity
                                style={[styles.navIconButton, styles.navIconDisabled]}
                                onPress={showDisabledHint}
                                activeOpacity={0.85}
                            >
                                <Ionicons name="heart-outline" size={22} color="rgba(255,255,255,0.55)" />
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.navIconButton, styles.navIconDisabled]}
                                onPress={showDisabledHint}
                                activeOpacity={0.85}
                            >
                                <Ionicons name="share-outline" size={22} color="rgba(255,255,255,0.55)" />
                            </TouchableOpacity>
                        </View>
                    </BlurView>

                    {/* Badge discreta de prévia */}
                    <View style={styles.previewBadgeWrap} pointerEvents="none">
                        <View style={styles.previewBadge}>
                            <Ionicons name="eye-outline" size={13} color="#102e37" />
                            <Text style={styles.previewBadgeText}>Preview</Text>
                        </View>
                    </View>
                </View>

                {/* ── CONTENT SHEET ── */}
                <View style={[styles.contentSheet, isDesktop && styles.sheetDesktop]}>
                    {/* Aviso de modo prévia (discreto, no topo do conteúdo) */}
                    <View style={styles.previewNotice}>
                        <Ionicons name="information-circle" size={16} color={theme.colors.primary} />
                        <Text style={styles.previewNoticeText}>
                            This is a simulation of how the itinerary will appear to buyers after approval.
                        </Text>
                    </View>

                    {/* Creator Badge */}
                    <View style={styles.creatorRow}>
                        <View style={styles.creatorBadge}>
                            <CreatorAvatar avatar={user?.avatar} name={creatorName} size={40} style={styles.creatorAvatarCircle} />
                            <View>
                                <View style={styles.creatorNameRow}>
                                    <Text style={styles.creatorName}>{creatorName}</Text>
                                    <VerifiedBadge level={verificationLevel} size="small" showLabel={false} />
                                </View>
                                <View style={styles.creatorStatsRow}>
                                    <Icon name="star" size={11} color="#F59E0B" strokeWidth={2.5} />
                                    <Text style={styles.creatorStats}>Creator of this itinerary</Text>
                                </View>
                            </View>
                        </View>

                        <View style={styles.verificationLink}>
                            <Ionicons name="shield-checkmark" size={16} color={theme.colors.verified} />
                            <Text style={styles.verificationLinkText}>How we verify creators</Text>
                            <Ionicons name="chevron-forward" size={16} color={theme.colors.text.tertiary} />
                        </View>
                    </View>

                    {/* Título */}
                    <Text style={styles.title}>{form.title || 'Itinerary title'}</Text>

                    {/* Localizações */}
                    <View style={[styles.locationRow, { flexWrap: 'wrap', gap: 10 }]}>
                        {locParts.length > 0 ? locParts.map((part, i) => (
                            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                <Ionicons name="location" size={16} color={theme.colors.primary} />
                                <Text style={styles.location}>{part}</Text>
                            </View>
                        )) : (
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                <Ionicons name="location" size={16} color={theme.colors.text.tertiary} />
                                <Text style={[styles.location, { color: theme.colors.text.tertiary }]}>Set the destination</Text>
                            </View>
                        )}
                    </View>

                    {/* Stats Card */}
                    <View style={styles.statsCard}>
                        <View style={styles.statItem}>
                            <Icon name="star" size={16} color="#F59E0B" strokeWidth={2.5} />
                            <Text style={styles.statText}>—</Text>
                            <Text style={styles.statLabel}>(no reviews)</Text>
                        </View>
                        <View style={styles.statDivider} />
                        <View style={styles.statItem}>
                            <Icon name="calendar" size={16} color={theme.colors.primary} />
                            <Text style={styles.statText}>{form.duration || 0} {(form.duration || 0) === 1 ? 'day' : 'days'}</Text>
                        </View>
                    </View>

                    {/* Preço + CTA (desabilitados) */}
                    <LinearGradient
                        colors={['#102e37', '#1b4d54']}
                        style={styles.priceSection}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                    >
                        <View>
                            <Text style={[styles.priceLabel, { color: 'rgba(255,255,255,0.65)' }]}>Complete itinerary</Text>
                            <View style={styles.priceRow}>
                                <Text style={[styles.priceSymbol, { color: '#adf3de' }]}>{getCurrencySymbol(form.currency)}</Text>
                                <Text style={[styles.priceValue, { color: '#FFFFFF' }]}>
                                    {effectivePrice > 0
                                        ? effectivePrice.toFixed(2)
                                        : '—'}
                                </Text>
                            </View>
                            {promoNumber > 0 && priceNumber > 0 ? (
                                <Text style={styles.priceStrikethrough}>
                                    de {formatMoney(priceNumber)}
                                </Text>
                            ) : null}
                            <Text style={[styles.priceNote, { color: 'rgba(255,255,255,0.5)' }]}>
                                • {effectivePrice > 0 ? 'Instant access after purchase' : 'Set a sale price'}
                            </Text>
                        </View>
                        <View style={styles.priceCtas}>
                            <TouchableOpacity
                                style={[styles.cartCta, styles.ctaDisabled]}
                                onPress={showDisabledHint}
                                activeOpacity={0.7}
                            >
                                <Ionicons name="cart-outline" size={20} color="rgba(255,255,255,0.45)" />
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.buyButton, styles.ctaDisabled]}
                                onPress={showDisabledHint}
                                activeOpacity={0.7}
                            >
                                <Ionicons name="lock-closed" size={14} color="#fff" />
                                <Text style={styles.buyButtonText}>Buy Now</Text>
                            </TouchableOpacity>
                        </View>
                    </LinearGradient>
                    <Text style={styles.disabledHint}>Unavailable in preview — actions are enabled after approval</Text>

                    {/* Aviso: Produto Digital */}
                    <View style={styles.productNotice}>
                        <Ionicons name="information-circle" size={18} color={theme.colors.primary} />
                        <Text style={styles.productNoticeText}>
                            This is a <Text style={styles.productNoticeBold}>digital product</Text>. When you buy, you get access to information, tips and travel planning. Payment is for the informational content, not for tourism services.
                        </Text>
                    </View>

                    {/* Aviso: Exportação em PDF */}
                    <View style={styles.offlineNotice}>
                        <Ionicons name="document-text-outline" size={20} color={theme.colors.primary} />
                        <Text style={styles.offlineNoticeText}>
                            <Text style={styles.offlineNoticeBold}>Exports to PDF</Text>
                            {' — '}After purchase, the itinerary can be saved as a PDF to use outside VAMO.
                        </Text>
                    </View>

                    {/* Referência de custos (transparência graduada — prévia) */}
                    {(() => {
                        const summary = calculateBudgetSummary(form);
                        return (
                            <>
                                <BudgetSummaryCard
                                    form={form}
                                    summary={summary}
                                    variant="preview"
                                    hideWhenEmpty
                                />
                                <PeopleSimulator
                                    totalPerPerson={summary.totalInformed}
                                    currency={summary.currency}
                                    value={peopleCount}
                                    onChange={setPeopleCount}
                                />
                            </>
                        );
                    })()}

                    {/* Referência de Gastos por Pessoa — agregação por módulo (espelha Detalhes) */}
                    {(() => {
                        const costGroups = getCostReferences(form);
                        if (costGroups.length === 0) return null;
                        const PREVIEW_MODULE_ICONS: Record<CostReferencesGroup['moduleKey'], any> = {
                            voo: 'plane',
                            hospedagem: 'hotel',
                            passeios: 'compass',
                            transporte: 'car',
                            restaurantes: 'utensils',
                            gastos_extras: 'star',
                        };
                        return (
                            <CollapsibleSection title="Per-Person Cost Reference">
                                {costGroups.map(group => (
                                    <View key={group.moduleKey} style={{ marginBottom: 12 }}>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                                            <Icon name={PREVIEW_MODULE_ICONS[group.moduleKey]} size={14} color={theme.colors.primary} />
                                            <Text style={{ fontSize: 13, fontWeight: '700', color: theme.colors.text.primary }}>
                                                {group.moduleLabel}
                                            </Text>
                                        </View>
                                        {group.items.map((item, idx) => {
                                            const isVerified = item.disclosureType === 'verified';
                                            const proofOk = item.hasProof && (item.proofStatus === 'uploaded' || item.proofStatus === 'pending_review' || item.proofStatus === 'approved');
                                            const showVerifiedBadge = isVerified && proofOk;
                                            const isShared = item.sharedByPeople > 1;
                                            return (
                                                <View key={idx} style={styles.breakdownItem}>
                                                    <View style={styles.breakdownContent}>
                                                        <Text style={styles.breakdownCategory}>{item.title}</Text>
                                                        <Text style={styles.breakdownDescription}>
                                                            <Text style={{ fontWeight: '700' }}>{formatMoney(item.amountPerPerson, item.currency)}</Text>
                                                            {' per person'}
                                                            {item.currency !== BASE_CURRENCY && (
                                                                <Text> ≈ {formatInRefCurrency(item.amountPerPerson, item.currency)}</Text>
                                                            )}
                                                        </Text>
                                                        <Text style={[styles.breakdownDescription, { fontSize: 11, color: theme.colors.text.tertiary, marginTop: 2 }]}>
                                                            {isShared
                                                                ? `Base: ${formatMoney(item.amountTotal, item.currency)} total ÷ ${item.sharedByPeople} people`
                                                                : 'Individual cost'}
                                                        </Text>
                                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 }}>
                                                            <Ionicons
                                                                name={showVerifiedBadge ? 'shield-checkmark' : 'pricetag-outline'}
                                                                size={11}
                                                                color={showVerifiedBadge ? theme.colors.verified : theme.colors.info}
                                                            />
                                                            <Text style={{ fontSize: 11, color: showVerifiedBadge ? theme.colors.verified : theme.colors.info, fontWeight: '600' }}>
                                                                {showVerifiedBadge ? 'Verified amount' : 'Estimated amount'}
                                                            </Text>
                                                        </View>
                                                    </View>
                                                </View>
                                            );
                                        })}
                                    </View>
                                ))}
                                <View style={styles.spendingDisclaimer}>
                                    <Icon name="info" size={15} color={theme.colors.text.tertiary} />
                                    <Text style={styles.disclaimerText}>
                                        Amounts provided by the creator as a reference. They can vary by season, exchange rate and availability.
                                    </Text>
                                </View>
                            </CollapsibleSection>
                        );
                    })()}

                    {/* Sobre o Roteiro */}
                    {form.description?.trim() ? (
                        <CollapsibleSection title="About this Itinerary" defaultExpanded>
                            <Text style={styles.description}>{form.description}</Text>
                        </CollapsibleSection>
                    ) : null}

                    {/* Fotos e Vídeos da Viagem (prévia espelha a vitrine) */}
                    <MediaGallery itinerary={form} />

                    {/* Destaques */}
                    {form.highlights && form.highlights.filter(Boolean).length > 0 && (
                        <CollapsibleSection title="Highlights" defaultExpanded>
                            <View style={styles.highlightsContainer}>
                                {form.highlights.filter(Boolean).map((highlight, index) => (
                                    <View key={index} style={styles.highlightRow}>
                                        <View style={styles.checkIcon}>
                                            <Ionicons name="checkmark" size={12} color="#fff" />
                                        </View>
                                        <Text style={styles.highlightText}>{highlight}</Text>
                                    </View>
                                ))}
                            </View>
                        </CollapsibleSection>
                    )}

                    {/* O que você vai receber — apenas módulos ativos E preenchidos */}
                    {(() => {
                        const receivedModules = getReceivedModules(form);
                        if (receivedModules.length === 0) return null;
                        return (
                            <CollapsibleSection title="What you'll get" defaultExpanded>
                                <Text style={styles.inclusionsIntro}>
                                    When buying this itinerary, travelers will get access to:
                                </Text>
                                <View style={styles.inclusionsList}>
                                    {receivedModules.map((item) => (
                                        <View key={item.key} style={styles.inclusionItem}>
                                            <View style={[styles.inclusionIcon, { backgroundColor: item.bgColor }]}>
                                                <Icon name={item.icon} size={24} color={item.iconColor} />
                                            </View>
                                            <View style={styles.inclusionContent}>
                                                <Text style={styles.inclusionTitle}>{item.title}</Text>
                                                <Text style={styles.inclusionDesc}>{item.description}</Text>
                                            </View>
                                        </View>
                                    ))}
                                </View>
                            </CollapsibleSection>
                        );
                    })()}

                    {/* Como você vai receber */}
                    <CollapsibleSection title="How you'll receive it">
                        <View style={styles.howReceiveContainer}>
                            <View style={styles.howReceiveStep}>
                                <View style={styles.howReceiveIconBox}>
                                    <Ionicons name="cart-outline" size={22} color={theme.colors.primary} />
                                </View>
                                <View style={styles.howReceiveContent}>
                                    <Text style={styles.howReceiveStepTitle}>1. Buy the itinerary</Text>
                                    <Text style={styles.howReceiveStepDesc}>Secure payment and instant access after confirmation</Text>
                                </View>
                            </View>
                            <View style={styles.howReceiveLine} />
                            <View style={styles.howReceiveStep}>
                                <View style={styles.howReceiveIconBox}>
                                    <Ionicons name="phone-portrait-outline" size={22} color={theme.colors.primary} />
                                </View>
                                <View style={styles.howReceiveContent}>
                                    <Text style={styles.howReceiveStepTitle}>2. Open it in the app</Text>
                                    <Text style={styles.howReceiveStepDesc}>Your itinerary appears in My Itineraries instantly</Text>
                                </View>
                            </View>
                            <View style={styles.howReceiveLine} />
                            <View style={styles.howReceiveStep}>
                                <View style={styles.howReceiveIconBox}>
                                    <Ionicons name="document-text-outline" size={22} color={theme.colors.primary} />
                                </View>
                                <View style={styles.howReceiveContent}>
                                    <Text style={styles.howReceiveStepTitle}>3. Save as PDF</Text>
                                    <Text style={styles.howReceiveStepDesc}>Export the itinerary as a PDF to use outside VAMO during your trip</Text>
                                </View>
                            </View>
                            <View style={styles.howReceiveLine} />
                            <View style={styles.howReceiveStep}>
                                <View style={styles.howReceiveIconBox}>
                                    <Ionicons name="infinite-outline" size={22} color={theme.colors.primary} />
                                </View>
                                <View style={styles.howReceiveContent}>
                                    <Text style={styles.howReceiveStepTitle}>4. Lifetime access</Text>
                                    <Text style={styles.howReceiveStepDesc}>The itinerary is yours for good — open it whenever you want, as many times as you need</Text>
                                </View>
                            </View>
                        </View>
                    </CollapsibleSection>

                    {/* FAQ */}
                    <FAQSection creatorName={creatorName} />

                    {/* ─────────────────────────────────────────────────────
                       Conteúdo profundo dos módulos ativos
                       Mostrado abaixo da vitrine para que o roteirista
                       valide o conteúdo que o comprador acessará após
                       a aprovação/compra.
                    ───────────────────────────────────────────────────── */}

                    {(hasActiveItinerary || hasActiveAcc || hasActiveAttr || hasActiveRest || hasActiveTrans || hasActiveFlight || hasActiveTips || hasActiveCheck) && (
                        <View style={styles.deepContentHeader}>
                            <Ionicons name="lock-open-outline" size={16} color={theme.colors.text.secondary} />
                            <Text style={styles.deepContentHeaderText}>
                                Content unlocked after purchase
                            </Text>
                        </View>
                    )}

                    {/* Roteiro dia a dia */}
                    {hasActiveItinerary && (
                        <CollapsibleSection title={`Day-by-day plan (${form.days.length})`}>
                            {form.days.map((day: Day, i) => (
                                <View key={i} style={styles.dayCard}>
                                    <View style={styles.dayHeader}>
                                        <View style={styles.dayBadge}>
                                            <Text style={styles.dayBadgeText}>Dia {day.dayNumber || i + 1}</Text>
                                        </View>
                                        <Text style={styles.dayTitle} numberOfLines={2}>
                                            {day.title || `Day ${i + 1}`}
                                        </Text>
                                    </View>
                                    {day.summary ? <Text style={styles.daySummary}>{day.summary}</Text> : null}
                                    {day.description ? <Text style={styles.dayDesc}>{day.description}</Text> : null}
                                    {day.activities && day.activities.length > 0 && (
                                        <View style={styles.activitiesList}>
                                            {day.activities.map((a: Activity, j) => (
                                                <View key={j} style={styles.activityItem}>
                                                    <Text style={styles.activityIcon}>{a.icon || '📍'}</Text>
                                                    <View style={{ flex: 1 }}>
                                                        <Text style={styles.activityTitle}>{a.title || 'Activity'}</Text>
                                                        {a.time ? (
                                                            <Text style={styles.activityMeta}>
                                                                {formatTimeForDisplay(a.time)}{a.duration ? ` · ${a.duration}` : ''}
                                                            </Text>
                                                        ) : null}
                                                        {a.location ? <Text style={styles.activityMeta}>📍 {a.location}</Text> : null}
                                                        {a.description ? <Text style={styles.activityDesc}>{a.description}</Text> : null}
                                                    </View>
                                                </View>
                                            ))}
                                        </View>
                                    )}
                                </View>
                            ))}
                        </CollapsibleSection>
                    )}

                    {/* Voo */}
                    {hasActiveFlight && (
                        <CollapsibleSection title="About the flight">
                            {form.flightOutbound?.airline || form.flightOutbound?.originCity ? (
                                <View style={styles.subCard}>
                                    <Text style={styles.subCardTitle}>
                                        Ida{form.flightOutbound.airline ? ` — ${form.flightOutbound.airline}` : ''}
                                    </Text>
                                    {form.flightOutbound.originAirport && form.flightOutbound.destinationAirport ? (
                                        <Text style={styles.subCardMeta}>
                                            {form.flightOutbound.originAirport} → {form.flightOutbound.destinationAirport}
                                        </Text>
                                    ) : null}
                                    {form.flightOutbound.departureDate ? (
                                        <Text style={styles.subCardMeta}>{form.flightOutbound.departureDate}</Text>
                                    ) : null}
                                </View>
                            ) : null}
                            {form.flightReturn?.airline || form.flightReturn?.originCity ? (
                                <View style={styles.subCard}>
                                    <Text style={styles.subCardTitle}>
                                        Volta{form.flightReturn.airline ? ` — ${form.flightReturn.airline}` : ''}
                                    </Text>
                                    {form.flightReturn.originAirport && form.flightReturn.destinationAirport ? (
                                        <Text style={styles.subCardMeta}>
                                            {form.flightReturn.originAirport} → {form.flightReturn.destinationAirport}
                                        </Text>
                                    ) : null}
                                    {form.flightReturn.departureDate ? (
                                        <Text style={styles.subCardMeta}>{form.flightReturn.departureDate}</Text>
                                    ) : null}
                                </View>
                            ) : null}
                        </CollapsibleSection>
                    )}

                    {/* Hospedagens */}
                    {hasActiveAcc && (
                        <CollapsibleSection title={`Lodging (${form.accommodations.length})`}>
                            {form.accommodations.map((acc: Accommodation, i) => (
                                <View key={i} style={styles.subCard}>
                                    <Text style={styles.subCardTitle}>{acc.name || `Lodging ${i + 1}`}</Text>
                                    {acc.address ? <Text style={styles.subCardMeta}>📍 {acc.address}</Text> : null}
                                    {acc.nights ? <Text style={styles.subCardMeta}>🌙 {acc.nights} noite(s)</Text> : null}
                                    {acc.description ? <Text style={styles.subCardDesc}>{acc.description}</Text> : null}
                                </View>
                            ))}
                        </CollapsibleSection>
                    )}

                    {/* Atrações */}
                    {hasActiveAttr && (
                        <CollapsibleSection title={`Tours & Attractions (${form.attractions.length})`}>
                            {form.attractions.map((a: AttractionItem, i) => (
                                <View key={i} style={styles.subCard}>
                                    <Text style={styles.subCardTitle}>{a.name || `Attraction ${i + 1}`}</Text>
                                    {a.duration ? <Text style={styles.subCardMeta}>{a.duration}</Text> : null}
                                    {a.location ? <Text style={styles.subCardMeta}>📍 {a.location}</Text> : null}
                                    {a.description ? <Text style={styles.subCardDesc}>{a.description}</Text> : null}
                                </View>
                            ))}
                        </CollapsibleSection>
                    )}

                    {/* Restaurantes */}
                    {hasActiveRest && (
                        <CollapsibleSection title={`Restaurants (${form.restaurants.length})`}>
                            {form.restaurants.map((r: RestaurantItem, i) => (
                                <View key={i} style={styles.subCard}>
                                    <Text style={styles.subCardTitle}>{r.name || `Restaurant ${i + 1}`}</Text>
                                    {r.cuisine ? <Text style={styles.subCardMeta}>{getCuisineLabel(r.cuisine)}</Text> : null}
                                    {r.location ? <Text style={styles.subCardMeta}>📍 {r.location}</Text> : null}
                                    {r.description ? <Text style={styles.subCardDesc}>{r.description}</Text> : null}
                                </View>
                            ))}
                        </CollapsibleSection>
                    )}

                    {/* Transporte */}
                    {hasActiveTrans && (
                        <CollapsibleSection title="Transportation">
                            {form.transports.map((t: Transport, i) => (
                                <View key={i} style={styles.subCard}>
                                    {t.description ? <Text style={styles.subCardDesc}>{t.description}</Text> : null}
                                    {t.passTypes ? <Text style={styles.subCardMeta}>🎫 {t.passTypes}</Text> : null}
                                    {t.notes ? <Text style={styles.subCardMeta}>{t.notes}</Text> : null}
                                </View>
                            ))}
                        </CollapsibleSection>
                    )}

                    {/* Dicas */}
                    {hasActiveTips && (
                        <CollapsibleSection title="Insider tips">
                            {form.generalTips.filter(t => t.trim()).map((t, i) => (
                                <View key={i} style={styles.bulletRow}>
                                    <Ionicons name="bulb-outline" size={16} color={theme.colors.primary} />
                                    <Text style={styles.bulletText}>{t}</Text>
                                </View>
                            ))}
                        </CollapsibleSection>
                    )}

                    {/* Checklist */}
                    {hasActiveCheck && (
                        <CollapsibleSection title="Traveler checklist">
                            {form.checklistItems.filter(c => c.item?.trim()).map((c: ChecklistItem, i) => (
                                <View key={i} style={styles.bulletRow}>
                                    <Ionicons name="square-outline" size={16} color={theme.colors.text.secondary} />
                                    <Text style={styles.bulletText}>
                                        {c.item}
                                        {c.category ? <Text style={styles.subCardMeta}>  · {getChecklistCategoryLabel(c.category)}</Text> : null}
                                    </Text>
                                </View>
                            ))}
                        </CollapsibleSection>
                    )}

                    {/* Trust */}
                    <View style={styles.trustBox}>
                        <Ionicons name="shield-checkmark" size={24} color={theme.colors.verified} />
                        <View style={styles.trustContent}>
                            <Text style={styles.trustTitle}>{creatorReputation.label}</Text>
                            <Text style={styles.trustText}>
                                {creatorName} has {creatorReputation.description.toLowerCase()}.
                            </Text>
                        </View>
                    </View>

                    {/* Disclaimer */}
                    <View style={styles.disclaimerBox}>
                        <View style={styles.disclaimerHeader}>
                            <Ionicons name="document-text-outline" size={18} color={theme.colors.text.tertiary} />
                            <Text style={styles.disclaimerTitle}>Important Information</Text>
                        </View>
                        <View style={styles.disclaimerItems}>
                            <View style={styles.disclaimerItem}>
                                <Ionicons name="document-text-outline" size={16} color={theme.colors.text.secondary} style={{ marginTop: 2, marginRight: 8 }} />
                                <Text style={styles.disclaimerItemText}>
                                    <Text style={styles.disclaimerItemBold}>Digital product:</Text> You're buying access to an itinerary with information, tips and travel planning written by an experienced traveler.
                                </Text>
                            </View>
                            <View style={styles.disclaimerItem}>
                                <Ionicons name="bulb-outline" size={16} color={theme.colors.text.secondary} style={{ marginTop: 2, marginRight: 8 }} />
                                <Text style={styles.disclaimerItemText}>
                                    <Text style={styles.disclaimerItemBold}>Informational content:</Text> Payment is for access to the information itself. VAMO does not sell or guarantee the services, tours or experiences described in the itinerary.
                                </Text>
                            </View>
                            <View style={styles.disclaimerItem}>
                                <Ionicons name="lock-closed-outline" size={16} color={theme.colors.text.secondary} style={{ marginTop: 2, marginRight: 8 }} />
                                <Text style={styles.disclaimerItemText}>
                                    <Text style={styles.disclaimerItemBold}>Lifetime access:</Text> After purchase, the content stays available in your account to open at any time.
                                </Text>
                            </View>
                            <View style={styles.disclaimerItem}>
                                <Ionicons name="warning-outline" size={16} color={theme.colors.warning || '#F59E0B'} style={{ marginTop: 2, marginRight: 8 }} />
                                <Text style={styles.disclaimerItemText}>
                                    Prices, hours and availability of the places mentioned may change. We recommend confirming the information before your trip.
                                </Text>
                            </View>
                        </View>
                    </View>

                    <View style={{ height: 120 }} />
                </View>
            </ScrollView>

            {/* Footer fixo: voltar para edição */}
            <View style={styles.footer}>
                <TouchableOpacity
                    style={[styles.actionBtnPrimary, isDesktop && { width: 320, alignSelf: 'center' }]}
                    onPress={() => safeBack(router, '/created-itineraries')}
                    activeOpacity={0.85}
                >
                    <Ionicons name="arrow-back" size={18} color="#fff" />
                    <Text style={styles.actionBtnPrimaryText}>Back to editing</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.colors.background },
    scrollView: { flex: 1 },

    // ── Hero (espelha (tabs)/itinerary/[id].tsx)
    heroDesktop: { marginTop: 24, borderRadius: 24, overflow: 'hidden' },
    sheetDesktop: { marginTop: 0, backgroundColor: 'transparent' },
    heroContainer: { height: 420, position: 'relative' },
    navBlur: {
        position: 'absolute', top: 0, left: 0, right: 0,
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        paddingTop: Platform.OS === 'ios' ? 50 : 20, paddingBottom: 12,
        paddingHorizontal: 16,
        overflow: 'hidden',
        borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)',
    },
    backButton: {
        width: 40, height: 40, borderRadius: 20,
        backgroundColor: 'rgba(0,0,0,0.3)',
        alignItems: 'center', justifyContent: 'center',
    },
    navActions: { flexDirection: 'row', gap: 8 },
    navIconButton: {
        width: 40, height: 40, borderRadius: 20,
        backgroundColor: 'rgba(0,0,0,0.3)',
        alignItems: 'center', justifyContent: 'center',
    },
    navIconDisabled: { opacity: 0.55 },

    previewBadgeWrap: {
        position: 'absolute', bottom: 96, left: 16,
    },
    previewBadge: {
        flexDirection: 'row', alignItems: 'center', gap: 5,
        backgroundColor: '#FBBF24',
        paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14,
        ...theme.shadows.small,
    },
    previewBadgeText: { fontSize: 12, fontWeight: '700', color: '#102e37' },

    // ── Content sheet
    contentSheet: {
        backgroundColor: theme.colors.background,
        borderTopLeftRadius: 24, borderTopRightRadius: 24,
        marginTop: -24, paddingTop: 24, paddingHorizontal: 20,
    },

    previewNotice: {
        flexDirection: 'row', alignItems: 'flex-start', gap: 8,
        backgroundColor: `${theme.colors.primary}0F`,
        borderRadius: 10, padding: 10, marginBottom: 16,
        borderLeftWidth: 3, borderLeftColor: theme.colors.primary,
    },
    previewNoticeText: { flex: 1, fontSize: 12, color: theme.colors.text.secondary, lineHeight: 17 },

    // ── Creator
    creatorRow: { marginBottom: 20 },
    creatorBadge: {
        flexDirection: 'row', alignItems: 'center',
        backgroundColor: theme.colors.surface,
        paddingHorizontal: 16, paddingVertical: 12, borderRadius: 16,
        alignSelf: 'flex-start', gap: 12,
        ...theme.shadows.small,
    },
    creatorAvatarCircle: {
        width: 44, height: 44, borderRadius: 22,
        backgroundColor: theme.colors.primary + '15',
        alignItems: 'center', justifyContent: 'center',
    },
    creatorNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    creatorName: { fontSize: 15, fontWeight: '600', color: theme.colors.text.primary },
    creatorStats: { fontSize: 12, color: theme.colors.text.secondary, marginTop: 2 },
    creatorStatsRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
    verificationLink: {
        flexDirection: 'row', alignItems: 'center', gap: 8,
        paddingVertical: 12, paddingHorizontal: 4, marginTop: 12,
    },
    verificationLinkText: {
        flex: 1, fontSize: 13, color: theme.colors.verified, fontWeight: '500',
    },

    title: {
        fontFamily: 'VamoDisplay', fontSize: 32, fontWeight: '400', color: theme.colors.text.primary,
        marginBottom: 8, lineHeight: 37,
    },
    locationRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 16 },
    location: { fontSize: 16, color: theme.colors.text.secondary },

    statsCard: {
        flexDirection: 'row', alignItems: 'center',
        backgroundColor: theme.colors.surfaceLight,
        borderRadius: 14, paddingVertical: 14, paddingHorizontal: 20,
        marginBottom: 20, gap: 0,
        borderWidth: 1, borderColor: theme.colors.borderLight,
    },
    statDivider: { width: 1, height: 28, backgroundColor: theme.colors.border, marginHorizontal: 16 },
    statItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    statText: { fontSize: 14, fontWeight: '600', color: theme.colors.text.primary },
    statLabel: { fontSize: 13, color: theme.colors.text.secondary },

    // ── Price section
    priceSection: {
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        backgroundColor: theme.colors.surface, padding: 20,
        borderRadius: 16, marginBottom: 8,
        ...theme.shadows.small,
    },
    priceLabel: { fontSize: 12, color: theme.colors.text.secondary, marginBottom: 4 },
    priceRow: { flexDirection: 'row', alignItems: 'baseline', marginBottom: 4 },
    priceSymbol: { fontSize: 16, fontWeight: '600', marginRight: 4 },
    priceValue: { fontSize: 32, fontWeight: '700' },
    priceStrikethrough: {
        fontSize: 12, color: 'rgba(255,255,255,0.55)',
        textDecorationLine: 'line-through', marginTop: 2,
    },
    priceNote: { fontSize: 11, color: theme.colors.text.tertiary, marginTop: 2 },
    priceCtas: { flexDirection: 'column', gap: 10, alignItems: 'flex-end' },
    cartCta: {
        width: 44, height: 44, borderRadius: 22,
        borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.3)',
        backgroundColor: 'rgba(255,255,255,0.1)',
        alignItems: 'center', justifyContent: 'center',
    },
    buyButton: {
        flexDirection: 'row', alignItems: 'center', gap: 6,
        backgroundColor: theme.colors.primary,
        paddingHorizontal: 18, paddingVertical: 12, borderRadius: 28,
        ...theme.shadows.button,
    },
    buyButtonText: { fontSize: 13, fontWeight: '700', color: '#fff' },
    ctaDisabled: { opacity: 0.55 },
    disabledHint: {
        fontSize: 11, color: theme.colors.text.tertiary,
        textAlign: 'center', fontStyle: 'italic',
        marginBottom: 16, marginTop: 4,
    },

    // ── Notices
    productNotice: {
        flexDirection: 'row', alignItems: 'flex-start', gap: 10,
        backgroundColor: `${theme.colors.primary}08`,
        borderWidth: 1, borderColor: `${theme.colors.primary}20`,
        borderRadius: 10, padding: 14, marginTop: 12,
    },
    productNoticeText: { flex: 1, fontSize: 13, color: theme.colors.text.secondary, lineHeight: 19 },
    productNoticeBold: { fontWeight: '700', color: theme.colors.text.primary },
    offlineNotice: {
        flexDirection: 'row', alignItems: 'center', gap: 10,
        backgroundColor: 'rgba(0,110,101, 0.08)', borderRadius: 12,
        padding: 14, marginBottom: 16, marginTop: 12,
        borderLeftWidth: 3, borderLeftColor: theme.colors.primary,
    },
    offlineNoticeText: { flex: 1, fontSize: 13, color: theme.colors.text.primary, lineHeight: 18 },
    offlineNoticeBold: { fontWeight: '700', color: theme.colors.primary },

    description: { fontSize: 15, color: theme.colors.text.primary, lineHeight: 22 },

    // ── Inclusions
    inclusionsIntro: { fontSize: 14, color: theme.colors.text.secondary, lineHeight: 20, marginBottom: 20 },
    inclusionsList: { gap: 16 },
    inclusionItem: { flexDirection: 'row', gap: 12 },
    inclusionIcon: { width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    inclusionContent: { flex: 1 },
    inclusionTitle: { fontSize: 15, fontWeight: '600', color: theme.colors.text.primary, marginBottom: 4 },
    inclusionDesc: { fontSize: 13, color: theme.colors.text.secondary, lineHeight: 18 },

    // ── Spending
    spendingTotalCard: { borderRadius: 16, padding: 20, marginBottom: 16 },
    spendingTotalLabel: {
        fontSize: 12, color: 'rgba(255,255,255,0.65)', fontWeight: '500',
        marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5,
    },
    spendingTotalRange: { fontSize: 26, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.5 },
    flightDepartureRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 8 },
    flightDepartureText: { fontSize: 12, color: 'rgba(255,255,255,0.75)', fontWeight: '500' },
    spendingTotalNote: { fontSize: 11, color: 'rgba(255,255,255,0.4)', marginTop: 10, fontStyle: 'italic' },
    spendingBreakdown: { gap: 10, marginBottom: 16 },
    breakdownItem: {
        flexDirection: 'row', alignItems: 'center', gap: 12,
        backgroundColor: theme.colors.surfaceLight,
        borderRadius: 12, padding: 14,
        borderWidth: 1, borderColor: theme.colors.borderLight,
    },
    breakdownIconWrap: {
        width: 40, height: 40, borderRadius: 10,
        backgroundColor: theme.colors.primary + '12',
        alignItems: 'center', justifyContent: 'center',
    },
    breakdownContent: { flex: 1 },
    breakdownCategory: { fontSize: 14, fontWeight: '700', color: theme.colors.text.primary, marginBottom: 2 },
    breakdownDescription: { fontSize: 13, color: theme.colors.text.secondary, lineHeight: 18 },
    breakdownAmountBadge: {
        backgroundColor: theme.colors.primary + '15',
        paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8,
    },
    breakdownAmount: { fontSize: 13, fontWeight: '700', color: theme.colors.primary },
    spendingDisclaimer: {
        flexDirection: 'row', gap: 8, alignItems: 'flex-start',
        backgroundColor: theme.colors.surfaceLight,
        padding: 12, borderRadius: 10, marginTop: 4,
    },
    disclaimerText: { flex: 1, fontSize: 12, color: theme.colors.text.tertiary, lineHeight: 17 },

    // ── Highlights
    highlightsContainer: { gap: 12, paddingVertical: 8 },
    highlightRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    checkIcon: {
        width: 24, height: 24, borderRadius: 12,
        backgroundColor: theme.colors.success,
        alignItems: 'center', justifyContent: 'center',
    },
    highlightText: { fontSize: 15, color: theme.colors.text.primary, flex: 1 },

    // ── How receive
    howReceiveContainer: { paddingVertical: 4 },
    howReceiveStep: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
    howReceiveIconBox: {
        width: 44, height: 44, borderRadius: 12,
        backgroundColor: theme.colors.primary + '12',
        alignItems: 'center', justifyContent: 'center',
    },
    howReceiveContent: { flex: 1, paddingTop: 2 },
    howReceiveStepTitle: { fontSize: 14, fontWeight: '700', color: theme.colors.text.primary, marginBottom: 2 },
    howReceiveStepDesc: { fontSize: 13, color: theme.colors.text.secondary, lineHeight: 19 },
    howReceiveLine: { width: 2, height: 16, backgroundColor: theme.colors.primary + '25', marginLeft: 21 },

    // ── Deep content header
    deepContentHeader: {
        flexDirection: 'row', alignItems: 'center', gap: 8,
        marginTop: 24, marginBottom: 8,
        paddingHorizontal: 4,
    },
    deepContentHeaderText: {
        fontSize: 12, fontWeight: '600',
        color: theme.colors.text.secondary,
        textTransform: 'uppercase', letterSpacing: 0.5,
    },

    // ── Deep content cards
    dayCard: {
        padding: 14, marginBottom: 12, borderRadius: 14,
        borderWidth: 1, borderColor: theme.colors.borderLight,
        backgroundColor: '#fff',
    },
    dayHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    dayBadge: {
        backgroundColor: theme.colors.primary,
        paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8,
    },
    dayBadgeText: { fontSize: 12, fontWeight: '700', color: '#fff' },
    dayTitle: { flex: 1, fontSize: 14, fontWeight: '700', color: theme.colors.text.primary },
    daySummary: { fontSize: 13, color: theme.colors.text.secondary, marginTop: 8 },
    dayDesc: { fontSize: 13, color: theme.colors.text.primary, marginTop: 6, lineHeight: 20 },
    activitiesList: { marginTop: 12, gap: 10 },
    activityItem: {
        flexDirection: 'row', gap: 10,
        padding: 10, backgroundColor: theme.colors.surface, borderRadius: 10,
    },
    activityIcon: { fontSize: 18 },
    activityTitle: { fontSize: 13, fontWeight: '600', color: theme.colors.text.primary },
    activityMeta: { fontSize: 11, color: theme.colors.text.secondary, marginTop: 2 },
    activityDesc: { fontSize: 12, color: theme.colors.text.secondary, marginTop: 4, lineHeight: 18 },

    subCard: {
        padding: 12, marginBottom: 8,
        borderRadius: 12, borderWidth: 1, borderColor: theme.colors.borderLight,
        backgroundColor: '#fff',
    },
    subCardTitle: { fontSize: 14, fontWeight: '700', color: theme.colors.text.primary },
    subCardMeta: { fontSize: 12, color: theme.colors.text.secondary, marginTop: 2 },
    subCardDesc: { fontSize: 13, color: theme.colors.text.primary, marginTop: 4, lineHeight: 20 },

    bulletRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 6 },
    bulletText: { flex: 1, fontSize: 14, color: theme.colors.text.primary, lineHeight: 22 },

    // ── Trust + disclaimer
    trustBox: {
        flexDirection: 'row', gap: 12,
        backgroundColor: `${theme.colors.primary}08`,
        padding: 16, borderRadius: 12, marginTop: 16,
        borderWidth: 1, borderColor: `${theme.colors.primary}20`,
        borderLeftWidth: 3, borderLeftColor: theme.colors.primary,
    },
    trustContent: { flex: 1 },
    trustTitle: { fontSize: 14, fontWeight: '600', color: theme.colors.text.primary, marginBottom: 4 },
    trustText: { fontSize: 13, color: theme.colors.text.secondary, lineHeight: 18 },
    disclaimerBox: {
        backgroundColor: theme.colors.surfaceLight,
        borderRadius: 12, padding: 16, marginTop: 20,
        borderWidth: 1, borderColor: theme.colors.borderLight,
    },
    disclaimerHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 },
    disclaimerTitle: { fontSize: 14, fontWeight: '600', color: theme.colors.text.secondary },
    disclaimerItems: { gap: 12 },
    disclaimerItem: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    disclaimerItemText: { flex: 1, fontSize: 13, color: theme.colors.text.secondary, lineHeight: 19 },
    disclaimerItemBold: { fontWeight: '600', color: theme.colors.text.primary },

    // ── Footer
    footer: {
        position: 'absolute', bottom: 0, left: 0, right: 0,
        paddingHorizontal: 16, paddingTop: 10,
        paddingBottom: Platform.OS === 'ios' ? 28 : 16,
        backgroundColor: '#fff',
        borderTopWidth: 1, borderTopColor: theme.colors.borderLight,
    },
    actionBtnPrimary: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
        backgroundColor: theme.colors.primary,
        height: 52, borderRadius: 14,
    },
    actionBtnPrimaryText: { color: '#fff', fontWeight: '700', fontSize: 15 },
    ghostBtn: {
        paddingHorizontal: 18, paddingVertical: 12, borderRadius: 12,
        borderWidth: 1, borderColor: theme.colors.borderLight,
    },
    ghostBtnText: { color: theme.colors.text.primary, fontWeight: '600' },
});
