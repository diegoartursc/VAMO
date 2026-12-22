import React, { useEffect, useMemo, useState } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    SafeAreaView,
    TextInput,
    ActivityIndicator,
    Image,
    KeyboardAvoidingView,
    Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { safeBack } from '../../src/utils/navigation';
import { Ionicons } from '@expo/vector-icons';
import { getItineraryById } from '../../src/services/api';
import { theme } from '../../src/theme/theme';
import { ScreenHeader } from '../../src/components/common/ScreenHeader';
import { useDesktop } from '../../src/hooks/useDesktop';
import { useAuth } from '../../src/contexts/AuthContext';
import { getCoverImages } from '../../src/utils/itineraryMedia';
import { formatMoney } from '@vamo/shared/itinerary';

// Formats US phone (xxx) xxx-xxxx and BR (xx) xxxxx-xxxx; other countries: groups in blocks.
function formatPhone(digits: string, countryCode: string): string {
    const d = digits.replace(/\D/g, '').slice(0, 13);
    if (countryCode === '+1') {
        const n = d.slice(0, 10);
        if (n.length <= 3) return n.length ? `(${n}` : '';
        if (n.length <= 6) return `(${n.slice(0, 3)}) ${n.slice(3)}`;
        return `(${n.slice(0, 3)}) ${n.slice(3, 6)}-${n.slice(6)}`;
    }
    if (countryCode === '+55') {
        if (d.length <= 2) return d.length ? `(${d}` : '';
        if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
        if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
        return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7, 11)}`;
    }
    return d.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
}

function digitsOnly(s: string) {
    return (s || '').replace(/\D/g, '');
}

export default function ItineraryContactScreen() {
    const router = useRouter();
    const { isDesktop, content, page } = useDesktop('detail');
    const { user, isAuthenticated, isLoading: authLoading } = useAuth();

    const params = useLocalSearchParams<{ itineraryId: string; price: string; source?: string }>();
    const itineraryId = Array.isArray(params.itineraryId) ? params.itineraryId[0] : params.itineraryId;
    const receivedPrice = Array.isArray(params.price) ? params.price[0] : params.price;
    const source = Array.isArray(params.source) ? params.source[0] : params.source;

    // ─── Auth gate: usuário precisa estar logado para comprar ──────
    useEffect(() => {
        if (authLoading) return;
        if (!isAuthenticated) {
            router.replace({
                pathname: '/login' as any,
                params: {
                    next: '/checkout/itinerary-contact',
                    ...(itineraryId ? { itineraryId } : {}),
                    ...(receivedPrice ? { price: receivedPrice } : {}),
                    ...(source === 'cart' ? { source } : {}),
                },
            });
        }
    }, [authLoading, isAuthenticated, itineraryId, receivedPrice, router, source]);

    // ─── Carregamento do roteiro ───────────────────────────────────
    const [itinerary, setItinerary] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);

    useEffect(() => {
        let mounted = true;
        const load = async () => {
            if (!itineraryId) {
                setLoadError('Invalid itinerary.');
                setLoading(false);
                return;
            }
            setLoading(true);
            setLoadError(null);
            try {
                const data = await getItineraryById(itineraryId);
                if (!mounted) return;
                if (!data) {
                    setItinerary(null);
                    setLoadError('Itinerary not found or unavailable.');
                    return;
                }
                setItinerary(data);
            } catch (error) {
                console.error('Error loading checkout itinerary:', error);
                if (!mounted) return;
                setItinerary(null);
                setLoadError('We couldn\'t load the purchase summary.');
            } finally {
                if (mounted) setLoading(false);
            }
        };
        load();
        return () => { mounted = false; };
    }, [itineraryId]);

    // ─── Form state ────────────────────────────────────────────────
    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');
    const [countryCode, setCountryCode] = useState('+1');
    const [phone, setPhone] = useState('');
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [submitting, setSubmitting] = useState(false);
    const [hydrated, setHydrated] = useState(false);

    // Pré-preenche com dados do usuário logado (editável)
    useEffect(() => {
        if (hydrated || !user) return;
        if (user.name) setFullName(user.name);
        if (user.email) setEmail(user.email);
        if (user.phone) {
            // Heuristic: if the phone starts with +, split off the country code; otherwise assume +1
            const raw = user.phone.trim();
            if (raw.startsWith('+')) {
                // separa +<1-3 dígitos> do resto
                const match = raw.match(/^\+(\d{1,3})\D*(.*)$/);
                if (match) {
                    setCountryCode(`+${match[1]}`);
                    setPhone(formatPhone(match[2], `+${match[1]}`));
                } else {
                    setPhone(formatPhone(raw, countryCode));
                }
            } else {
                setPhone(formatPhone(raw, countryCode));
            }
        }
        setHydrated(true);
    }, [user, hydrated, countryCode]);

    // ─── Cálculos derivados ────────────────────────────────────────
    const itineraryPrice = Number(itinerary?.price);
    const routePrice = Number(receivedPrice);
    const checkoutPrice =
        Number.isFinite(itineraryPrice) && itineraryPrice >= 0
            ? itineraryPrice
            : Number.isFinite(routePrice) && routePrice >= 0
            ? routePrice
            : 0;

    const destinationLabel = useMemo(() => {
        return [itinerary?.destination, itinerary?.country].filter(Boolean).join(', ') || 'Destination to be confirmed';
    }, [itinerary]);

    const duration = Number(itinerary?.duration) || 0;
    const creatorName = itinerary?.creator?.name || 'VAMO Creator';

    const formattedPrice = checkoutPrice > 0
        ? formatMoney(checkoutPrice, itinerary?.currency || undefined)
        : 'Free';

    const coverImage = useMemo(() => {
        if (!itinerary) return null;
        try {
            const covers = getCoverImages(itinerary);
            return covers?.[0] ?? null;
        } catch {
            return null;
        }
    }, [itinerary]);

    // ─── Validação ─────────────────────────────────────────────────
    const validateForm = () => {
        const nextErrors: Record<string, string> = {};
        const cleanName = fullName.trim().replace(/\s+/g, ' ');
        const cleanEmail = email.trim().toLowerCase();
        const phoneDigits = digitsOnly(phone);
        const countryDigits = digitsOnly(countryCode);

        if (cleanName.length < 5 || cleanName.split(' ').length < 2) {
            nextErrors.fullName = 'Enter your first and last name.';
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
            nextErrors.email = 'Enter a valid email address.';
        }
        if (!countryDigits || countryDigits.length < 1 || countryDigits.length > 4) {
            nextErrors.countryCode = 'Invalid code.';
        }
        if (phoneDigits.length < 8) {
            nextErrors.phone = 'Enter a valid phone number.';
        }

        setErrors(nextErrors);
        if (Object.keys(nextErrors).length > 0) return null;

        return {
            fullName: cleanName,
            email: cleanEmail,
            countryCode: countryCode.startsWith('+') ? countryCode : `+${countryDigits}`,
            phone: phoneDigits,
        };
    };

    const handleContinue = () => {
        if (submitting) return;
        const validated = validateForm();
        if (!validated || !itineraryId || !itinerary) return;

        setSubmitting(true);
        // Pequena espera pra dar feedback visual; o navegador remove a tela.
        router.push({
            pathname: `/checkout/itinerary-payment` as any,
            params: {
                itineraryId,
                price: checkoutPrice.toString(),
                fullName: validated.fullName,
                email: validated.email,
                countryCode: validated.countryCode,
                phone: validated.phone,
                ...(source === 'cart' ? { source } : {}),
            },
        });
        // garante reset caso o usuário volte
        setTimeout(() => setSubmitting(false), 600);
    };

    const cycleCountryCode = () => {
        // Toggle simples entre os códigos mais comuns. Sem modal extra agora.
        const cycle = ['+1', '+55', '+44', '+34', '+351', '+54'];
        const idx = cycle.indexOf(countryCode);
        const nextCC = cycle[(idx + 1) % cycle.length];
        setCountryCode(nextCC);
        // Re-formata o telefone com o novo país
        setPhone(formatPhone(digitsOnly(phone), nextCC));
        if (errors.countryCode) setErrors((prev) => ({ ...prev, countryCode: '' }));
    };

    // ─── Loading / error states ────────────────────────────────────
    if (authLoading || (!isAuthenticated && !user)) {
        return (
            <View style={styles.stateContainer}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
            </View>
        );
    }

    if (loading) {
        return (
            <View style={styles.stateContainer}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
                <Text style={styles.stateTitle}>Loading checkout...</Text>
                <Text style={styles.stateText}>Fetching the details of the itinerary you chose.</Text>
            </View>
        );
    }

    if (!itinerary) {
        return (
            <View style={styles.stateContainer}>
                <Ionicons name="alert-circle-outline" size={42} color={theme.colors.text.tertiary} />
                <Text style={styles.stateTitle}>{loadError || 'Itinerary unavailable'}</Text>
                <Text style={styles.stateText}>
                    We can't continue the purchase without a valid itinerary.
                </Text>
                <TouchableOpacity style={styles.stateButton} onPress={() => router.replace('/(tabs)/itineraries' as any)}>
                    <Text style={styles.stateButtonText}>Explore itineraries</Text>
                </TouchableOpacity>
            </View>
        );
    }

    const purchaseBar = (
        <View style={[styles.footer, isDesktop && styles.footerDesktop]}>
            <View style={styles.footerInfo}>
                <Text style={styles.footerLabel}>Total</Text>
                <Text style={styles.footerPrice}>{formattedPrice}</Text>
            </View>
            <TouchableOpacity
                style={[styles.continueButton, submitting && styles.continueButtonDisabled]}
                onPress={handleContinue}
                activeOpacity={0.85}
                disabled={submitting}
            >
                {submitting ? (
                    <ActivityIndicator size="small" color="#fff" />
                ) : (
                    <>
                        <Text style={styles.continueButtonText}>Go to payment</Text>
                        <Ionicons name="arrow-forward" size={18} color="#fff" />
                    </>
                )}
            </TouchableOpacity>
        </View>
    );

    return (
        <SafeAreaView style={[styles.container, page]}>
            {/* Header */}
            {isDesktop ? (
                <ScreenHeader title="Itinerary Purchase" subtitle="Step 1 of 2 · Details" fallback="/(tabs)/cart" size="detail" />
            ) : (
                <View style={styles.header}>
                    <TouchableOpacity onPress={() => safeBack(router, '/(tabs)/cart')} style={styles.backButton} hitSlop={8}>
                        <Ionicons name="chevron-back" size={24} color={theme.colors.text.primary} />
                    </TouchableOpacity>
                    <View style={styles.headerCenter}>
                        <Text style={styles.headerTitle}>Itinerary Purchase</Text>
                        <Text style={styles.headerSubtitle}>Step 1 of 2 · Details</Text>
                    </View>
                    <View style={{ width: 40 }} />
                </View>
            )}

            <KeyboardAvoidingView
                style={{ flex: 1 }}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
            >
                <ScrollView
                    style={styles.scrollView}
                    contentContainerStyle={[{ paddingBottom: isDesktop ? 48 : 140 }, content]}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                    {/* Stepper compacto */}
                    <View style={styles.stepper}>
                        <View style={[styles.stepPill, styles.stepPillActive]}>
                            <View style={[styles.stepDot, styles.stepDotActive]}>
                                <Text style={styles.stepDotTextActive}>1</Text>
                            </View>
                            <Text style={styles.stepPillTextActive}>Details</Text>
                        </View>
                        <View style={styles.stepConnector} />
                        <View style={styles.stepPill}>
                            <View style={styles.stepDot}>
                                <Text style={styles.stepDotText}>2</Text>
                            </View>
                            <Text style={styles.stepPillText}>Payment</Text>
                        </View>
                    </View>

                    {/* No computador: formulário à esquerda e resumo da compra à direita */}
                    <View style={isDesktop && styles.columnsDesktop}>
                    <View style={isDesktop && styles.summaryDesktop}>
                    {/* Card resumo do roteiro */}
                    <View style={styles.productCard}>
                        <View style={styles.productCover}>
                            {coverImage ? (
                                <Image source={{ uri: coverImage }} style={styles.productCoverImage} />
                            ) : (
                                <View style={[styles.productCoverImage, styles.productCoverFallback]}>
                                    <Ionicons name="image-outline" size={28} color={theme.colors.text.tertiary} />
                                </View>
                            )}
                        </View>
                        <View style={styles.productInfo}>
                            <View style={styles.digitalChip}>
                                <Ionicons name="cloud-download-outline" size={11} color={theme.colors.primaryDark} />
                                <Text style={styles.digitalChipText}>Digital product</Text>
                            </View>
                            <Text style={styles.productTitle} numberOfLines={2}>
                                {itinerary.title}
                            </Text>
                            <Text style={styles.productCreator} numberOfLines={1}>by {creatorName}</Text>
                            <View style={styles.productMetaRow}>
                                <View style={styles.productMetaItem}>
                                    <Ionicons name="location-outline" size={12} color={theme.colors.text.secondary} />
                                    <Text style={styles.productMetaText} numberOfLines={1}>{destinationLabel}</Text>
                                </View>
                                {duration > 0 && (
                                    <View style={styles.productMetaItem}>
                                        <Ionicons name="calendar-outline" size={12} color={theme.colors.text.secondary} />
                                        <Text style={styles.productMetaText}>{duration} {duration === 1 ? 'day' : 'days'}</Text>
                                    </View>
                                )}
                            </View>
                            <Text style={styles.productPrice}>{formattedPrice}</Text>
                        </View>
                    </View>

                    {/* Aviso produto digital */}
                    <View style={styles.digitalBadge}>
                        <View style={styles.digitalBadgeIcon}>
                            <Ionicons name="lock-closed-outline" size={16} color={theme.colors.primary} />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.digitalBadgeTitle}>Instant access after confirmation</Text>
                            <Text style={styles.digitalBadgeDesc}>
                                The itinerary is available in <Text style={{ fontWeight: '700' }}>My Itineraries</Text> as soon as payment is approved.
                            </Text>
                        </View>
                    </View>

                    </View>

                    <View style={isDesktop && styles.formDesktop}>
                    {/* Formulário */}
                    <View style={styles.formCard}>
                        <Text style={styles.formTitle}>Details to unlock your itinerary</Text>
                        <Text style={styles.formSubtitle}>
                            We use your details only to identify the purchase and unlock the itinerary.
                        </Text>

                        {/* Nome */}
                        <View style={styles.inputGroup}>
                            <Text style={styles.inputLabel}>Full name</Text>
                            <View style={[styles.inputWrapper, Boolean(errors.fullName) && styles.inputWrapperError]}>
                                <Ionicons name="person-outline" size={18} color={theme.colors.text.tertiary} style={styles.inputIcon} />
                                <TextInput
                                    style={styles.input}
                                    placeholder="Your full name"
                                    placeholderTextColor={theme.colors.text.tertiary}
                                    value={fullName}
                                    onChangeText={(value) => {
                                        setFullName(value);
                                        if (errors.fullName) setErrors((prev) => ({ ...prev, fullName: '' }));
                                    }}
                                    autoCapitalize="words"
                                    textContentType="name"
                                />
                            </View>
                            {errors.fullName ? <Text style={styles.errorMessage}>{errors.fullName}</Text> : null}
                        </View>

                        {/* Email */}
                        <View style={styles.inputGroup}>
                            <Text style={styles.inputLabel}>Email</Text>
                            <View style={[styles.inputWrapper, Boolean(errors.email) && styles.inputWrapperError]}>
                                <Ionicons name="mail-outline" size={18} color={theme.colors.text.tertiary} style={styles.inputIcon} />
                                <TextInput
                                    style={styles.input}
                                    placeholder="you@email.com"
                                    placeholderTextColor={theme.colors.text.tertiary}
                                    value={email}
                                    onChangeText={(value) => {
                                        setEmail(value);
                                        if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
                                    }}
                                    keyboardType="email-address"
                                    autoCapitalize="none"
                                    autoCorrect={false}
                                    textContentType="emailAddress"
                                />
                            </View>
                            {errors.email ? (
                                <Text style={styles.errorMessage}>{errors.email}</Text>
                            ) : (
                                <Text style={styles.inputHint}>We'll send your confirmation and receipt to this email.</Text>
                            )}
                        </View>

                        {/* Telefone (código + número) */}
                        <View style={styles.inputGroup}>
                            <Text style={styles.inputLabel}>Phone</Text>
                            <View style={styles.phoneRow}>
                                <TouchableOpacity
                                    style={[styles.countrySelector, Boolean(errors.countryCode) && styles.inputWrapperError]}
                                    onPress={cycleCountryCode}
                                    activeOpacity={0.7}
                                >
                                    <Text style={styles.countryFlag}>{countryCode === '+55' ? '🇧🇷' : countryCode === '+1' ? '🇺🇸' : countryCode === '+44' ? '🇬🇧' : countryCode === '+34' ? '🇪🇸' : countryCode === '+351' ? '🇵🇹' : countryCode === '+54' ? '🇦🇷' : '🌎'}</Text>
                                    <Text style={styles.countryCodeText}>{countryCode}</Text>
                                    <Ionicons name="chevron-down" size={14} color={theme.colors.text.secondary} />
                                </TouchableOpacity>
                                <View style={[styles.phoneInputWrapper, Boolean(errors.phone) && styles.inputWrapperError]}>
                                    <TextInput
                                        style={styles.input}
                                        placeholder={countryCode === '+1' ? '(555) 123-4567' : countryCode === '+55' ? '(48) 99999-9999' : 'Phone number'}
                                        placeholderTextColor={theme.colors.text.tertiary}
                                        value={phone}
                                        onChangeText={(value) => {
                                            setPhone(formatPhone(value, countryCode));
                                            if (errors.phone) setErrors((prev) => ({ ...prev, phone: '' }));
                                        }}
                                        keyboardType="phone-pad"
                                        textContentType="telephoneNumber"
                                    />
                                </View>
                            </View>
                            {(errors.phone || errors.countryCode) ? (
                                <Text style={styles.errorMessage}>{errors.phone || errors.countryCode}</Text>
                            ) : null}
                        </View>
                    </View>

                    {/* Aviso sobre escopo do que está sendo comprado */}
                    <View style={styles.scopeNotice}>
                        <Ionicons name="information-circle-outline" size={14} color={theme.colors.text.secondary} />
                        <Text style={styles.scopeNoticeText}>
                            This amount is for the digital itinerary only. It doesn't include flights, lodging, tours or bookings — the travel costs shown in the itinerary are for reference only.
                        </Text>
                    </View>
                    {isDesktop && purchaseBar}
                    </View>
                    </View>
                </ScrollView>

                {/* Rodapé fixo; no computador ele fica logo abaixo do formulário */}
                {!isDesktop && purchaseBar}
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    columnsDesktop: { flexDirection: 'row-reverse', alignItems: 'flex-start' },
    summaryDesktop: { width: 400 },
    formDesktop: { flex: 1, minWidth: 0 },
    footerDesktop: {
        marginHorizontal: 16, marginTop: 16, padding: 16, paddingBottom: 16, position: 'relative',
        borderWidth: 1, borderColor: theme.colors.borderLight, borderRadius: 16,
    },
    container: {
        flex: 1,
        backgroundColor: theme.colors.background,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 12,
        paddingTop: 4,
        paddingBottom: 10,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.borderLight,
    },
    backButton: {
        width: 40,
        height: 40,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerCenter: {
        flex: 1,
        alignItems: 'center',
    },
    headerTitle: {
        fontFamily: 'VamoDisplay',
        fontSize: 21,
        fontWeight: '400',
        color: theme.colors.text.primary,
    },
    headerSubtitle: {
        fontSize: 11,
        color: theme.colors.text.secondary,
        marginTop: 2,
    },
    scrollView: {
        flex: 1,
    },

    // Stepper
    stepper: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 16,
        paddingVertical: 16,
        gap: 8,
    },
    stepPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 999,
        backgroundColor: theme.colors.surfaceLight,
        borderWidth: 1,
        borderColor: theme.colors.borderLight,
    },
    stepPillActive: {
        backgroundColor: `${theme.colors.primary}14`,
        borderColor: `${theme.colors.primary}55`,
    },
    stepDot: {
        width: 20,
        height: 20,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.border,
    },
    stepDotActive: {
        backgroundColor: theme.colors.primary,
    },
    stepDotText: {
        fontSize: 11,
        fontWeight: '700',
        color: theme.colors.text.secondary,
    },
    stepDotTextActive: {
        fontSize: 11,
        fontWeight: '700',
        color: '#fff',
    },
    stepPillText: {
        fontSize: 13,
        fontWeight: '600',
        color: theme.colors.text.secondary,
    },
    stepPillTextActive: {
        fontSize: 13,
        fontWeight: '700',
        color: theme.colors.primaryDark,
    },
    stepConnector: {
        width: 16,
        height: 1.5,
        backgroundColor: theme.colors.border,
    },

    // Product card
    productCard: {
        flexDirection: 'row',
        marginHorizontal: 16,
        backgroundColor: theme.colors.surface,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.borderLight,
        padding: 12,
        marginBottom: 12,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 6,
        elevation: 1,
    },
    productCover: {
        width: 92,
        height: 92,
        borderRadius: 12,
        overflow: 'hidden',
        backgroundColor: theme.colors.surfaceLight,
        marginRight: 12,
    },
    productCoverImage: {
        width: '100%',
        height: '100%',
    },
    productCoverFallback: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    productInfo: {
        flex: 1,
        minWidth: 0,
    },
    digitalChip: {
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 999,
        backgroundColor: `${theme.colors.primary}1A`,
        marginBottom: 6,
    },
    digitalChipText: {
        fontSize: 10,
        fontWeight: '700',
        color: theme.colors.primaryDark,
        letterSpacing: 0.2,
    },
    productTitle: {
        fontSize: 15,
        fontWeight: '700',
        color: theme.colors.text.primary,
        marginBottom: 2,
    },
    productCreator: {
        fontSize: 12,
        color: theme.colors.text.secondary,
        marginBottom: 6,
    },
    productMetaRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
        marginBottom: 6,
    },
    productMetaItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
    },
    productMetaText: {
        fontSize: 11,
        color: theme.colors.text.secondary,
    },
    productPrice: {
        fontSize: 16,
        fontWeight: '800',
        color: theme.colors.text.primary,
        marginTop: 2,
    },

    // Digital badge
    digitalBadge: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 10,
        marginHorizontal: 16,
        marginBottom: 16,
        padding: 12,
        backgroundColor: `${theme.colors.primary}0F`,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: `${theme.colors.primary}33`,
    },
    digitalBadgeIcon: {
        width: 28,
        height: 28,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#fff',
    },
    digitalBadgeTitle: {
        fontSize: 13,
        fontWeight: '700',
        color: theme.colors.text.primary,
        marginBottom: 2,
    },
    digitalBadgeDesc: {
        fontSize: 12,
        color: theme.colors.text.secondary,
        lineHeight: 17,
    },

    // Form
    formCard: {
        marginHorizontal: 16,
        backgroundColor: theme.colors.surface,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.borderLight,
        padding: 16,
        marginBottom: 14,
    },
    formTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: theme.colors.text.primary,
        marginBottom: 4,
    },
    formSubtitle: {
        fontSize: 12,
        color: theme.colors.text.secondary,
        marginBottom: 16,
        lineHeight: 17,
    },
    inputGroup: {
        marginBottom: 14,
    },
    inputLabel: {
        fontSize: 13,
        fontWeight: '600',
        color: theme.colors.text.primary,
        marginBottom: 6,
    },
    inputWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: theme.colors.surfaceLight,
        borderRadius: 12,
        borderWidth: 1.5,
        borderColor: theme.colors.borderLight,
        paddingHorizontal: 12,
        height: 48,
    },
    inputWrapperError: {
        borderColor: theme.colors.error,
        backgroundColor: `${theme.colors.error}08`,
    },
    inputIcon: {
        marginRight: 8,
    },
    input: {
        flex: 1,
        fontSize: 15,
        color: theme.colors.text.primary,
        height: '100%',
        paddingVertical: 0,
    },
    inputHint: {
        marginTop: 5,
        fontSize: 11,
        color: theme.colors.text.tertiary,
    },
    errorMessage: {
        marginTop: 5,
        fontSize: 11.5,
        color: theme.colors.error,
        fontWeight: '600',
    },

    // Phone
    phoneRow: {
        flexDirection: 'row',
        gap: 8,
    },
    countrySelector: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 10,
        height: 48,
        borderRadius: 12,
        borderWidth: 1.5,
        borderColor: theme.colors.borderLight,
        backgroundColor: theme.colors.surfaceLight,
    },
    countryFlag: {
        fontSize: 16,
    },
    countryCodeText: {
        fontSize: 14,
        fontWeight: '700',
        color: theme.colors.text.primary,
    },
    phoneInputWrapper: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: theme.colors.surfaceLight,
        borderRadius: 12,
        borderWidth: 1.5,
        borderColor: theme.colors.borderLight,
        paddingHorizontal: 12,
        height: 48,
    },

    // Scope notice
    scopeNotice: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 6,
        marginHorizontal: 16,
        paddingHorizontal: 4,
        marginBottom: 8,
    },
    scopeNoticeText: {
        flex: 1,
        fontSize: 11,
        color: theme.colors.text.secondary,
        lineHeight: 15,
    },

    // Footer
    footer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: Platform.OS === 'ios' ? 24 : 14,
        backgroundColor: theme.colors.surface,
        borderTopWidth: 1,
        borderTopColor: theme.colors.borderLight,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
        elevation: 6,
    },
    footerInfo: {
        flex: 1,
        minWidth: 0,
    },
    footerLabel: {
        fontSize: 11,
        color: theme.colors.text.secondary,
        fontWeight: '600',
        textTransform: 'uppercase',
        letterSpacing: 0.4,
    },
    footerPrice: {
        fontSize: 22,
        fontWeight: '800',
        color: theme.colors.text.primary,
        marginTop: 1,
    },
    continueButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        backgroundColor: theme.colors.primary,
        paddingHorizontal: 22,
        height: 52,
        borderRadius: 14,
        shadowColor: theme.colors.primary,
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 4,
        minWidth: 170,
    },
    continueButtonDisabled: {
        opacity: 0.7,
    },
    continueButtonText: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '700',
    },

    // State screens
    stateContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 28,
        backgroundColor: theme.colors.background,
    },
    stateTitle: {
        marginTop: 14,
        fontFamily: 'VamoDisplay', fontSize: 22,
        fontWeight: '400',
        color: theme.colors.text.primary,
        textAlign: 'center',
    },
    stateText: {
        marginTop: 8,
        fontSize: 14,
        lineHeight: 20,
        color: theme.colors.text.secondary,
        textAlign: 'center',
    },
    stateButton: {
        marginTop: 22,
        minHeight: 44,
        paddingHorizontal: 18,
        borderRadius: 999,
        backgroundColor: theme.colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
    },
    stateButtonText: {
        fontSize: 14,
        fontWeight: '800',
        color: '#fff',
    },
});
