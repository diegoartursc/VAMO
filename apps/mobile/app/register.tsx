/** VAMO Mobile — Tela de Cadastro real */
import React, { useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../src/contexts/AuthContext';
import { haptics } from '../src/services/haptics';
import { AuthPage, PasswordField } from '../src/components/auth/AuthPage';
import { Actions, Btn, C, Field, Ic, LinkRow, T } from '../src/components/v6';

export default function RegisterScreen() {
    const router = useRouter();
    const { register } = useAuth();

    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [acceptedTerms, setAcceptedTerms] = useState(false);

    const handleRegister = async () => {
        setError(null);

        if (!name.trim() || !email.trim() || !password.trim()) {
            setError('Fill in all required fields.');
            return;
        }
        if (password !== confirmPassword) {
            setError('The passwords don\'t match.');
            return;
        }
        if (password.length < 6) {
            setError('Your password must be at least 6 characters.');
            return;
        }

        if (!acceptedTerms) {
            setError('Please accept the Terms of Use, Privacy Policy and Refund Policy to continue.');
            return;
        }

        haptics.light();
        setLoading(true);

        try {
            await register({
                name: name.trim(),
                email: email.trim().toLowerCase(),
                password,
                acceptTerms: true,
            });
            haptics.success();
            router.replace('/(tabs)/profile');
        } catch (err: any) {
            const msg = err?.message || 'Couldn\'t create your account.';
            setError(msg);
        } finally {
            setLoading(false);
        }
    };

    const openLegal = (doc: string) => router.push({ pathname: '/legal/[doc]', params: { doc } });

    return (
        <AuthPage title="Create an account" text="Create your account and start exploring." error={error}>
            <Field label="Full name" autoComplete="name" value={name} onChangeText={setName} editable={!loading} />
            <Field
                label="Email"
                placeholder="you@email.com"
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
                value={email}
                onChangeText={setEmail}
                editable={!loading}
            />
            <PasswordField label="Password" hint="At least 6 characters" autoComplete="new-password" value={password} onChangeText={setPassword} editable={!loading} />
            <PasswordField label="Confirm password" autoComplete="new-password" value={confirmPassword} onChangeText={setConfirmPassword} onSubmitEditing={handleRegister} editable={!loading} />

            <View style={styles.terms}>
                <TouchableOpacity
                    style={[styles.checkbox, acceptedTerms && styles.checkboxOn]}
                    onPress={() => setAcceptedTerms(v => !v)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: acceptedTerms }}
                    accessibilityLabel="I agree to the Terms of Use, Privacy Policy and Refund Policy"
                    hitSlop={12}
                >
                    {acceptedTerms && <Ic name="Check" size={14} color="#fff" />}
                </TouchableOpacity>
                <T style={{ flex: 1, lineHeight: 22 }}>
                    <T onPress={() => setAcceptedTerms(v => !v)}>I agree to the </T>
                    <T style={styles.link} onPress={() => openLegal('terms')}>Terms of Use</T>{', '}
                    <T style={styles.link} onPress={() => openLegal('privacy')}>Privacy Policy</T>{' and '}
                    <T style={styles.link} onPress={() => openLegal('refunds')}>Refund Policy</T>.
                </T>
            </View>

            <Actions><Btn label="Create account" onPress={handleRegister} loading={loading} /></Actions>
            <LinkRow title="Back to sign in" onPress={() => router.push('/login')} />
        </AuthPage>
    );
}

const styles = StyleSheet.create({
    terms: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginVertical: 8 },
    checkbox: {
        width: 20, height: 20, borderRadius: 5, borderWidth: 1, borderColor: '#8aa39f', marginTop: 1,
        alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff',
    },
    checkboxOn: { backgroundColor: C.green, borderColor: C.green },
    link: { color: C.green, textDecorationLine: 'underline' },
});
