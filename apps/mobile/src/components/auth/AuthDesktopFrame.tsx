/**
 * Moldura de login, cadastro e senha no computador: foto e marca à esquerda,
 * formulário em coluna confortável à direita.
 */
import React, { ReactNode } from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import VamoLogo from '../common/VamoLogo';
import { DESKTOP_BACKGROUND } from '../../hooks/useDesktop';

export default function AuthDesktopFrame({ children, tagline = "Itineraries created by people who've been there" }: {
    children: ReactNode;
    tagline?: string;
}) {
    const router = useRouter();
    return (
        <View style={styles.root}>
            <View style={styles.aside}>
                <Image
                    source={require('../../../assets/editorial/0.webp')}
                    style={styles.photo}
                    resizeMode="cover"
                    accessibilityIgnoresInvertColors
                />
                <LinearGradient
                    colors={['rgba(6,31,45,.72)', 'rgba(6,34,45,.30)', 'rgba(6,31,45,.88)']}
                    style={StyleSheet.absoluteFill}
                />
                <TouchableOpacity
                    onPress={() => router.replace('/')}
                    accessibilityRole="link"
                    accessibilityLabel="VAMO home"
                    style={styles.logo}
                >
                    <VamoLogo size={140} />
                </TouchableOpacity>
                <View>
                    <Text style={styles.headline}>
                        Where will your{'\n'}next <Text style={styles.accent}>adventure</Text> be?
                    </Text>
                    <Text style={styles.tagline}>{tagline}</Text>
                </View>
            </View>
            <ScrollView style={styles.main} contentContainerStyle={styles.mainContent} keyboardShouldPersistTaps="handled">
                <View style={styles.form}>{children}</View>
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, flexDirection: 'row', backgroundColor: DESKTOP_BACKGROUND },
    aside: { width: '46%', maxWidth: 820, padding: 48, justifyContent: 'space-between', overflow: 'hidden', backgroundColor: '#11323b' },
    photo: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
    logo: { alignSelf: 'flex-start' },
    headline: { fontFamily: 'VamoDisplay', fontSize: 56, lineHeight: 60, letterSpacing: -1.8, color: '#fff' },
    accent: { fontFamily: 'Georgia', fontStyle: 'italic', fontSize: 49, color: '#adf3de' },
    tagline: { fontFamily: 'VamoSans', fontSize: 17, color: '#f2f6f4', marginTop: 16 },
    main: { flex: 1 },
    mainContent: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 48 },
    form: { width: '100%', maxWidth: 440 },
});
