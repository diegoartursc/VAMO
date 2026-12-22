/** Cabeçalho do computador (header/nav no style.css do V6). */
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import VamoLogo from '../common/VamoLogo';
import { useCart } from '../../hooks/useCart';
import { getSection, SECTION_PATHS } from '../../utils/navSections';
import { NAV_ITEMS } from './BottomNav';
import { C, Ic, SANS, useV6 } from './index';

/** `overPhoto`: na home o cabeçalho fica sobre a foto, com 80px e linha embaixo. */
export function DesktopHeader({ overPhoto, onSearchPress }: { overPhoto?: boolean; onSearchPress?: () => void }) {
    const router = useRouter();
    const section = getSection(usePathname());
    const { cartCount } = useCart();
    const { pad, w } = useV6();
    const height = overPhoto ? 80 : 72;
    return (
        <View style={[styles.header, { height }, overPhoto ? styles.overPhoto : { backgroundColor: C.header, paddingHorizontal: pad }]}>
            <TouchableOpacity onPress={() => router.push('/')} accessibilityRole="link" accessibilityLabel="VAMO home">
                <VamoLogo size={122} />
            </TouchableOpacity>
            <View style={[styles.nav, { gap: w <= 1040 ? 18 : 32 }]} accessibilityRole="menubar">
                {NAV_ITEMS.map(({ icon, label }, i) => (
                    <TouchableOpacity
                        key={label}
                        style={[styles.item, { height }]}
                        onPress={() => (i === 0 && onSearchPress ? onSearchPress() : router.push(SECTION_PATHS[i] as any))}
                        accessibilityRole="link"
                        aria-current={i === section ? 'page' : undefined}
                    >
                        {w > 1040 && <Ic name={icon} size={18} color="#fff" />}
                        <Text style={styles.text}>{i === 3 && cartCount > 0 ? `${label} (${cartCount})` : label}</Text>
                        {i === section && <View style={styles.bar} />}
                    </TouchableOpacity>
                ))}
            </View>
            <TouchableOpacity style={styles.bell} onPress={() => router.push('/account/notifications')} accessibilityRole="button" accessibilityLabel="Notifications">
                <Ic name="Bell" color="#fff" />
            </TouchableOpacity>
        </View>
    );
}

const styles = StyleSheet.create({
    header: { flexDirection: 'row', alignItems: 'center', gap: 32, width: '100%' },
    overPhoto: { borderBottomWidth: 1, borderBottomColor: '#ffffff42' },
    nav: { flexDirection: 'row', marginLeft: 'auto' },
    item: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    text: { fontFamily: SANS, fontSize: 14, color: '#fff' },
    bar: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 3, backgroundColor: C.bar },
    bell: { height: 24, justifyContent: 'center', borderLeftWidth: 1, borderLeftColor: '#ffffff66', paddingLeft: 26 },
});
