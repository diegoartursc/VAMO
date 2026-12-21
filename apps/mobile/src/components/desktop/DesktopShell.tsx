/**
 * Moldura do computador: cabeçalho fixo com o menu, acima das rotas.
 * No celular e no app nativo devolve os filhos sem nenhuma mudança visual.
 */
import React, { ReactNode } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { useFonts } from 'expo-font';
import VamoLogo from '../common/VamoLogo';
import { Icon } from '../common/Icons';
import { DesktopNav, showNotificationsInfo } from './DesktopNav';
import { useDesktop } from '../../hooks/useDesktop';
import { hasOwnDesktopHeader } from '../../utils/desktopRoutes';

export function DesktopShell({ children }: { children: ReactNode }) {
    const { isDesktop } = useDesktop();
    const pathname = usePathname();
    useFonts({
        VamoDisplay: require('../../../assets/editorial/display.ttf'),
        VamoSans: require('../../../assets/editorial/sans.ttf'),
    });
    // A árvore é sempre a mesma: só o cabeçalho entra e sai. Assim, redimensionar
    // a janela não desmonta a tela nem apaga o que a pessoa estava digitando.
    return (
        <View style={styles.root}>
            {isDesktop && !hasOwnDesktopHeader(pathname) && <DesktopHeader />}
            <View style={styles.body}>{children}</View>
        </View>
    );
}

function DesktopHeader() {
    const router = useRouter();
    return (
        <View style={styles.header}>
            <View style={styles.inner}>
                <TouchableOpacity
                    onPress={() => router.push('/')}
                    accessibilityRole="link"
                    accessibilityLabel="VAMO home"
                >
                    <VamoLogo size={119} />
                </TouchableOpacity>
                <DesktopNav />
                <TouchableOpacity
                    style={styles.bell}
                    onPress={showNotificationsInfo}
                    accessibilityRole="button"
                    accessibilityLabel="Notifications"
                >
                    <Icon name="bell" size={22} color="#FFF" />
                </TouchableOpacity>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1 },
    body: { flex: 1 },
    header: { backgroundColor: '#11323b', width: '100%' },
    inner: {
        width: '100%', maxWidth: 1410, alignSelf: 'center', height: 72, paddingHorizontal: 20,
        flexDirection: 'row', alignItems: 'center',
    },
    bell: {
        width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.1)',
        alignItems: 'center', justifyContent: 'center',
    },
});
