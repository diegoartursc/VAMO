/**
 * Header padrão para telas internas (conta, ajuda, sobre).
 * Botão voltar + título + subtítulo opcional, sobre fundo claro.
 * Usa safeBack para nunca deixar o usuário preso quando não há histórico.
 */
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, StatusBar } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { safeBack } from '../../utils/navigation';
import { haptics } from '../../services/haptics';
import { theme } from '../../theme/theme';
import { DESKTOP_WIDTH, desktopStyles, useDesktop } from '../../hooks/useDesktop';

export function ScreenHeader({
    title,
    subtitle,
    fallback = '/(tabs)/profile',
    size = 'reading',
}: {
    title: string;
    subtitle?: string;
    /** Rota de retorno quando não há histórico de navegação. */
    fallback?: string;
    /** Largura do conteúdo da tela no computador (o título alinha com ela). */
    size?: keyof typeof DESKTOP_WIDTH;
}) {
    const router = useRouter();
    const { isDesktop, content } = useDesktop(size);

    if (isDesktop) {
        return (
            <View style={[content, s.desktopWrap]}>
                <TouchableOpacity
                    style={s.desktopBack}
                    onPress={() => safeBack(router, fallback)}
                    accessibilityRole="button"
                    accessibilityLabel="Back"
                >
                    <Ionicons name="arrow-back" size={18} color="#006e65" />
                    <Text style={s.desktopBackText}>Back</Text>
                </TouchableOpacity>
                <Text style={desktopStyles.title} accessibilityRole="header">{title}</Text>
                {!!subtitle && <Text style={s.desktopSubtitle}>{subtitle}</Text>}
            </View>
        );
    }

    return (
        <View style={s.wrap}>
            <StatusBar barStyle="dark-content" />
            <View style={s.row}>
                <TouchableOpacity
                    style={s.backBtn}
                    onPress={() => { haptics.light(); safeBack(router, fallback); }}
                    accessibilityLabel="Back"
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                    <Ionicons name="arrow-back" size={22} color={theme.colors.text.primary} />
                </TouchableOpacity>
                <Text style={s.title} numberOfLines={1}>{title}</Text>
                <View style={s.backBtn} />
            </View>
            {!!subtitle && <Text style={s.subtitle}>{subtitle}</Text>}
        </View>
    );
}

const s = StyleSheet.create({
    desktopWrap: { paddingHorizontal: 20, paddingTop: 28, paddingBottom: 12 },
    desktopBack: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingVertical: 8, marginBottom: 8 },
    desktopBackText: { fontSize: 14, fontWeight: '600', color: '#006e65' },
    desktopSubtitle: { fontSize: 16, lineHeight: 24, color: '#496466', marginTop: 6 },
    wrap: {
        paddingTop: 56, paddingHorizontal: 16, paddingBottom: 12,
        backgroundColor: theme.colors.background,
        borderBottomWidth: 1, borderBottomColor: theme.colors.borderLight,
    },
    row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    backBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
    title: { flex: 1, textAlign: 'center', fontFamily: 'VamoDisplay', fontSize: 21, fontWeight: '400', color: theme.colors.text.primary },
    subtitle: { fontSize: 13, color: theme.colors.text.secondary, marginTop: 6, lineHeight: 18, paddingHorizontal: 4 },
});

export default ScreenHeader;
