/**
 * Moldura de todas as telas: cabeçalho com o menu no computador e barra de
 * baixo no celular, iguais aos do protótipo V6.
 */
import React, { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { usePathname } from 'expo-router';
import { useFonts } from 'expo-font';
import { DesktopHeader } from '../v6/DesktopHeader';
import { BottomNav } from '../v6/BottomNav';
import { useDesktop } from '../../hooks/useDesktop';
import { hasOwnDesktopHeader } from '../../utils/desktopRoutes';

export function DesktopShell({ children }: { children: ReactNode }) {
    const { isDesktop } = useDesktop();
    const pathname = usePathname();
    useFonts({
        VamoDisplay: require('../../../assets/editorial/display.ttf'),
        VamoSans: require('../../../assets/editorial/sans.ttf'),
    });
    // A árvore é sempre a mesma: só o cabeçalho e a barra entram e saem. Assim,
    // redimensionar a janela não desmonta a tela nem apaga o que se digitava.
    return (
        <View style={styles.root}>
            {isDesktop && !hasOwnDesktopHeader(pathname) && <DesktopHeader />}
            <View style={styles.body}>{children}</View>
            {!isDesktop && <BottomNav />}
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1 },
    body: { flex: 1 },
});
