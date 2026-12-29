/**
 * Barreira de re-aceite quando LEGAL_VERSION mudou.
 * Cobre o app inteiro, inclusive o checkout. Sem Alert.alert.
 * Modal nativo: fica acima de outros modais e prende o foco no web.
 * confirm()/notify() desenham dentro deste Modal, porque no iOS um segundo
 * Modal irmão não aparece por cima do que já está aberto.
 */
import React, { useContext, useEffect, useRef, useState } from 'react';
import { Modal, View, Text, StyleSheet, ScrollView, TouchableOpacity, Platform } from 'react-native';
import { ConfirmNestContext } from '../common/VamoConfirmHost';
import { usePathname, useRouter } from 'expo-router';
import { LEGAL_VERSION, LEGAL_LAST_UPDATED } from '@vamo/shared/legal';
import { theme } from '../../theme/theme';
import VamoButton from '../common/VamoButton';
import { confirm } from '../../utils/confirm';
import { notify } from '../../utils/notify';
import { acceptTravelerTerms } from '../../services/api';

export function TermsReacceptGate({
    visible,
    accessToken,
    onAccepted,
    onLogout,
}: {
    visible: boolean;
    accessToken: string | null;
    onAccepted: (termsVersion: string) => void;
    onLogout: () => Promise<void>;
}) {
    const router = useRouter();
    const pathname = usePathname();
    const [saving, setSaving] = useState(false);
    const decliningRef = useRef(false);
    const readingLegal = typeof pathname === 'string' && pathname.startsWith('/legal');
    const showing = visible && !readingLegal;
    const nest = useContext(ConfirmNestContext);
    const setNested = nest?.setNested;

    useEffect(() => {
        if (!showing || !setNested) return;
        setNested(true);
        return () => setNested(false);
    }, [showing, setNested]);

    const openDoc = (doc: 'terms' | 'privacy' | 'refunds') => {
        router.push({ pathname: '/legal/[doc]', params: { doc } });
    };

    const accept = async () => {
        if (!accessToken) return;
        setSaving(true);
        try {
            const result = await acceptTravelerTerms(accessToken);
            onAccepted(result.termsVersion || LEGAL_VERSION);
        } catch (err: any) {
            await notify({
                title: 'Couldn\'t save your acceptance',
                message: err?.message || 'Please try again.',
                variant: 'error',
            });
        } finally {
            setSaving(false);
        }
    };

    const decline = async () => {
        if (saving || decliningRef.current) return;
        decliningRef.current = true;
        try {
            const ok = await confirm({
                title: 'Sign out?',
                message: 'You need to accept the updated terms to keep using VAMO.',
                confirmText: 'Sign out',
                cancelText: 'Stay',
                action: 'logout',
            });
            if (ok) await onLogout();
        } finally {
            decliningRef.current = false;
        }
    };

    return (
        <Modal
            visible={showing}
            animationType="fade"
            transparent
            onRequestClose={() => {
                if (nest?.dialogOpen) nest.dismissDialog();
                else void decline();
            }}
        >
            <View style={s.backdrop}>
                <View style={s.card} accessibilityViewIsModal>
                    <Text style={s.kicker}>Updated {LEGAL_LAST_UPDATED}</Text>
                    <Text style={s.title}>Please review the updated terms</Text>
                    <ScrollView style={s.scroll} contentContainerStyle={s.scrollContent}>
                        <Text style={s.body}>
                            We updated the Terms of Use, Privacy Policy and Refund Policy
                            (version {LEGAL_VERSION}). Accept them to keep browsing, buying
                            and using itineraries you already own.
                        </Text>
                        <TouchableOpacity onPress={() => openDoc('terms')} accessibilityRole="link" style={s.linkHit} focusable={false}>
                            <Text style={s.link}>Terms of Use</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => openDoc('privacy')} accessibilityRole="link" style={s.linkHit} focusable={false}>
                            <Text style={s.link}>Privacy Policy</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => openDoc('refunds')} accessibilityRole="link" style={s.linkHit} focusable={false}>
                            <Text style={s.link}>Refund Policy</Text>
                        </TouchableOpacity>
                    </ScrollView>
                    <VamoButton
                        label="I accept the updated terms"
                        onPress={accept}
                        loading={saving}
                        fullWidth
                    />
                    <VamoButton
                        label="Sign out"
                        onPress={decline}
                        variant="ghost"
                        fullWidth
                        disabled={saving}
                    />
                </View>
            </View>
            {nest?.dialog}
        </Modal>
    );
}

const s = StyleSheet.create({
    backdrop: {
        flex: 1,
        backgroundColor: 'rgba(16,32,64,0.55)',
        justifyContent: 'center',
        padding: 20,
    },
    card: {
        backgroundColor: theme.colors.surface,
        borderRadius: 16,
        padding: 20,
        maxHeight: '88%',
        width: '100%',
        maxWidth: 440,
        alignSelf: 'center',
        gap: 12,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    kicker: {
        fontSize: 12,
        fontWeight: '700',
        color: theme.colors.primaryDark,
        textTransform: 'uppercase',
        letterSpacing: 0.4,
    },
    title: {
        fontSize: 20,
        fontWeight: '800',
        color: theme.colors.text.primary,
        lineHeight: 26,
    },
    scroll: { maxHeight: 240 },
    scrollContent: { gap: 8, paddingBottom: 8, paddingTop: 2 },
    body: {
        fontSize: 15,
        lineHeight: 22,
        color: theme.colors.text.secondary,
    },
    linkHit: {
        alignSelf: 'flex-start',
        paddingVertical: 4,
        ...(Platform.OS === 'web' ? ({ outlineStyle: 'none', outlineWidth: 0 } as object) : null),
    },
    link: {
        fontSize: 15,
        fontWeight: '700',
        color: theme.colors.primaryDark,
        textDecorationLine: 'underline',
    },
});
