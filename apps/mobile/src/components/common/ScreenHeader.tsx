/**
 * Header padrão para telas internas (conta, ajuda, sobre).
 * Botão voltar + título editorial + subtítulo opcional, sobre papel Ivory Linen.
 */
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, StatusBar, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { safeBack } from '../../utils/navigation';
import { haptics } from '../../services/haptics';
import { theme } from '../../theme/theme';

export function ScreenHeader({
    title,
    subtitle,
    fallback = '/(tabs)/profile',
}: {
    title: string;
    subtitle?: string;
    fallback?: string;
}) {
    const router = useRouter();
    return (
        <View style={s.wrap}>
            <StatusBar barStyle="dark-content" />
            <View style={s.inner}>
                <View style={s.row}>
                    <TouchableOpacity
                        style={s.backBtn}
                        onPress={() => { haptics.light(); safeBack(router, fallback); }}
                        accessibilityLabel="Back"
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                        <Ionicons name="arrow-back" size={20} color={theme.colors.text.primary} />
                    </TouchableOpacity>
                    <Text style={s.title} numberOfLines={1}>{title}</Text>
                    <View style={s.backSpacer} />
                </View>
                {!!subtitle && <Text style={s.subtitle}>{subtitle}</Text>}
            </View>
        </View>
    );
}

const s = StyleSheet.create({
    wrap: {
        paddingTop: Platform.OS === 'web' ? 18 : 54,
        paddingHorizontal: 16,
        paddingBottom: 14,
        backgroundColor: theme.colors.background,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
    },
    inner: {
        width: '100%',
        maxWidth: theme.layout.maxDetailWidth,
        alignSelf: 'center',
    },
    row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    backBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        alignItems: 'center',
        justifyContent: 'center',
        ...Platform.select({ web: { cursor: 'pointer' } as object, default: {} }),
    },
    backSpacer: { width: 40, height: 40 },
    title: {
        flex: 1,
        textAlign: 'center',
        fontFamily: theme.typography.fontFamily.display,
        fontSize: 22,
        color: theme.colors.text.primary,
        letterSpacing: -0.3,
    },
    subtitle: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 13.5,
        color: theme.colors.text.secondary,
        marginTop: 8,
        lineHeight: 19,
        textAlign: 'center',
        paddingHorizontal: 12,
    },
});

export default ScreenHeader;
