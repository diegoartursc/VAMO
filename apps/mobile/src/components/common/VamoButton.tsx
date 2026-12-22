/**
 * VamoButton — botão reutilizável do app.
 *
 * - Texto SEMPRE centralizado horizontal e verticalmente, INCLUSIVE multiline.
 * - Altura mínima confortável para mobile (44pt+).
 * - Suporta ícone + texto sem desalinhar o centro, e loading inline.
 * - 4 variantes (primary, secondary, danger, ghost) e 3 tamanhos (sm/md/lg).
 */

import React from 'react';
import {
    ActivityIndicator,
    Platform,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
    type StyleProp,
    type TextStyle,
    type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { theme } from '../../theme/theme';

export type VamoButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
export type VamoButtonSize = 'sm' | 'md' | 'lg';

export interface VamoButtonProps {
    label: string;
    onPress: () => void;
    variant?: VamoButtonVariant;
    size?: VamoButtonSize;
    loading?: boolean;
    disabled?: boolean;
    fullWidth?: boolean;
    numberOfLines?: number;
    iconStart?: React.ComponentProps<typeof Ionicons>['name'];
    style?: StyleProp<ViewStyle>;
    labelStyle?: StyleProp<TextStyle>;
    accessibilityLabel?: string;
    testID?: string;
}

export default function VamoButton({
    label,
    onPress,
    variant = 'primary',
    size = 'md',
    loading = false,
    disabled = false,
    fullWidth = false,
    numberOfLines = 2,
    iconStart,
    style,
    labelStyle,
    accessibilityLabel,
    testID,
}: VamoButtonProps) {
    const palette = VARIANTS[variant];
    const sz = SIZES[size];
    const blocked = loading || disabled;

    return (
        <TouchableOpacity
            onPress={onPress}
            disabled={blocked}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel || label}
            accessibilityState={{ disabled: blocked, busy: loading }}
            testID={testID}
            style={[
                styles.base,
                {
                    minHeight: sz.minHeight,
                    paddingVertical: sz.padV,
                    paddingHorizontal: sz.padH,
                    borderRadius: sz.radius,
                    backgroundColor: palette.bg,
                    borderColor: palette.border ?? undefined,
                    borderWidth: palette.border ? 1 : 0,
                },
                variant === 'primary' && theme.shadows.button,
                fullWidth && styles.fullWidth,
                blocked && styles.blocked,
                style,
            ]}
        >
            {loading ? (
                <ActivityIndicator size="small" color={palette.fg} />
            ) : (
                <View style={styles.content}>
                    {iconStart ? (
                        <Ionicons name={iconStart} size={sz.icon} color={palette.fg} />
                    ) : null}
                    <Text
                        style={[
                            styles.label,
                            { color: palette.fg, fontSize: sz.font, lineHeight: sz.font + 4 },
                            labelStyle,
                        ]}
                        numberOfLines={numberOfLines}
                        ellipsizeMode="tail"
                    >
                        {label}
                    </Text>
                </View>
            )}
        </TouchableOpacity>
    );
}

const VARIANTS: Record<VamoButtonVariant, { bg: string; fg: string; border: string | null }> = {
    primary:   { bg: theme.colors.primary,      fg: '#FFFFFF',                 border: null },
    secondary: { bg: theme.colors.surfaceLight, fg: theme.colors.text.primary, border: theme.colors.border },
    danger:    { bg: theme.colors.error,        fg: '#FFFFFF',                 border: null },
    ghost:     { bg: 'transparent',             fg: theme.colors.primary,      border: theme.colors.primary },
};

const SIZES: Record<VamoButtonSize, {
    minHeight: number;
    padV: number;
    padH: number;
    radius: number;
    font: number;
    icon: number;
}> = {
    sm: { minHeight: 38, padV: 8,  padH: 16, radius: 999, font: 13, icon: 14 },
    md: { minHeight: 48, padV: 12, padH: 20, radius: 14,  font: 15, icon: 16 },
    lg: { minHeight: 54, padV: 14, padH: 24, radius: 16,  font: 16, icon: 18 },
};

const styles = StyleSheet.create({
    base: {
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        ...Platform.select({ web: { cursor: 'pointer', transitionDuration: '160ms' } as object, default: {} }),
    },
    content: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        flexShrink: 1,
    },
    label: {
        fontFamily: theme.typography.fontFamily.sans,
        fontWeight: '700',
        textAlign: 'center',
        flexShrink: 1,
        letterSpacing: 0.15,
    },
    fullWidth: {
        alignSelf: 'stretch',
    },
    blocked: {
        opacity: 0.55,
    },
});
