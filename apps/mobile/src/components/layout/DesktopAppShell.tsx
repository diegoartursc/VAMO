import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useIsDesktop } from '../../hooks/useIsDesktop';
import { DESKTOP_HEADER_HEIGHT } from '../../layout/breakpoints';
import { DesktopHeader } from './DesktopHeader';

/**
 * No desktop (>= 900px) coloca o header fixo e empurra o conteúdo para baixo.
 * Abaixo disso devolve os filhos intactos — a barra inferior continua igual.
 */
export function DesktopAppShell({ children }: { children: React.ReactNode }) {
    const isDesktop = useIsDesktop();
    if (!isDesktop) {
        return <>{children}</>;
    }
    return (
        <View style={styles.root}>
            <DesktopHeader />
            <View style={styles.body}>{children}</View>
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
    },
    body: {
        flex: 1,
        paddingTop: DESKTOP_HEADER_HEIGHT,
    },
});
