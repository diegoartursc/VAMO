import React from 'react';
import { View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import {
    PAGE_CONTAINER_MAX_WIDTH,
    type PageContainerWidth,
} from '../../layout/breakpoints';
import { useIsDesktop } from '../../hooks/useIsDesktop';

interface PageContainerProps {
    children: React.ReactNode;
    /** page = 1160, reading = 720, form = 440. */
    width?: PageContainerWidth;
    style?: StyleProp<ViewStyle>;
}

/**
 * Centraliza o conteúdo no desktop. Abaixo de 900px não altera o layout:
 * o filho ocupa a largura que já ocupava.
 */
export function PageContainer({
    children,
    width = 'page',
    style,
}: PageContainerProps) {
    const isDesktop = useIsDesktop();
    if (!isDesktop) {
        return <View style={style}>{children}</View>;
    }
    return (
        <View
            style={[
                styles.desktop,
                { maxWidth: PAGE_CONTAINER_MAX_WIDTH[width] },
                style,
            ]}
        >
            {children}
        </View>
    );
}

const styles = StyleSheet.create({
    desktop: {
        width: '100%',
        alignSelf: 'center',
        paddingHorizontal: 24,
    },
});
