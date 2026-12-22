/** Moldura de login, cadastro e senha (.split.auth do V6): foto de um lado, formulário do outro. */
import React, { ReactNode, forwardRef, useState } from 'react';
import { Image, StyleSheet, Text, TextInput, TextInputProps, TouchableOpacity, View } from 'react-native';
import { C, Field, Head, P, Page, SANS, useV6 } from '../v6';

export function AuthPage({ title, text, error, children }: {
    title: string; text?: ReactNode; error?: string | null; children: ReactNode;
}) {
    const { mobile, stacked } = useV6();
    return (
        <Page fallback="/" section="Account">
            <View style={[styles.auth, stacked && { flexDirection: 'column', alignItems: 'stretch', gap: 14 }]}>
                <Image
                    source={require('../../../assets/editorial/1.webp')}
                    style={[styles.portrait, stacked ? { width: '100%', height: mobile ? 165 : 200 } : { flex: 1, height: 520 }]}
                    resizeMode="cover"
                    accessibilityIgnoresInvertColors
                />
                <View style={stacked ? undefined : { flex: 1, minWidth: 0 }}>
                    <Head title={title} eyebrow="VAMO" />
                    {!!text && <P>{text}</P>}
                    {!!error && <View style={styles.error} accessibilityRole="alert"><Text style={styles.errorText}>{error}</Text></View>}
                    {children}
                </View>
            </View>
        </Page>
    );
}

/** Campo de senha com "Show"/"Hide". */
export const PasswordField = forwardRef<TextInput, TextInputProps & { label: string; hint?: string }>(
    function PasswordField(props, ref) {
        const [visible, setVisible] = useState(false);
        return (
            <Field
                ref={ref}
                autoCapitalize="none"
                autoCorrect={false}
                {...props}
                secureTextEntry={!visible}
                trailing={(
                    <TouchableOpacity
                        style={styles.toggle}
                        onPress={() => setVisible((v) => !v)}
                        accessibilityRole="button"
                        accessibilityLabel={visible ? 'Hide password' : 'Show password'}
                    >
                        <Text style={styles.toggleText}>{visible ? 'Hide' : 'Show'}</Text>
                    </TouchableOpacity>
                )}
            />
        );
    },
);

const styles = StyleSheet.create({
    auth: { flexDirection: 'row', alignItems: 'center', gap: 60, width: '100%', maxWidth: 960, alignSelf: 'center' },
    portrait: { borderRadius: 20 },
    error: { backgroundColor: '#fbeeea', borderRadius: 11, padding: 14, marginTop: 10 },
    errorText: { fontFamily: SANS, fontSize: 14, lineHeight: 20, color: '#a83a2f' },
    toggle: { minWidth: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    toggleText: { fontFamily: SANS, fontSize: 13, color: C.green },
});
