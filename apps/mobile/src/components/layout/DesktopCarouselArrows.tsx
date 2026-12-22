import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Icon } from '../common/Icons';
import { theme } from '../../theme/theme';
import { useIsDesktop } from '../../hooks/useIsDesktop';

interface DesktopCarouselArrowsProps {
    onPrev: () => void;
    onNext: () => void;
    canPrev?: boolean;
    canNext?: boolean;
}

/** Setas de carrossel só no desktop. No mobile o gesto de arrastar permanece. */
export function DesktopCarouselArrows({
    onPrev,
    onNext,
    canPrev = true,
    canNext = true,
}: DesktopCarouselArrowsProps) {
    const isDesktop = useIsDesktop();
    if (!isDesktop) return null;

    return (
        <View style={styles.row} pointerEvents="box-none">
            <TouchableOpacity
                style={[styles.arrow, !canPrev && styles.arrowDisabled]}
                onPress={onPrev}
                disabled={!canPrev}
                accessibilityRole="button"
                accessibilityLabel="Previous"
            >
                <Icon name="chevron-left" size={20} color={theme.colors.text.primary} />
            </TouchableOpacity>
            <TouchableOpacity
                style={[styles.arrow, !canNext && styles.arrowDisabled]}
                onPress={onNext}
                disabled={!canNext}
                accessibilityRole="button"
                accessibilityLabel="Next"
            >
                <Icon name="chevron-right" size={20} color={theme.colors.text.primary} />
            </TouchableOpacity>
        </View>
    );
}

const styles = StyleSheet.create({
    row: {
        flexDirection: 'row',
        gap: 8,
        alignItems: 'center',
    },
    arrow: {
        width: 36,
        height: 36,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.background,
        alignItems: 'center',
        justifyContent: 'center',
    },
    arrowDisabled: {
        opacity: 0.35,
    },
});
