/**
 * VAMO — Redefinir senha
 * Aberta pelo link do e-mail: /reset-password?token=...
 * Não faz login automático: o usuário entra depois com a senha nova.
 */
import React, { useRef, useState } from 'react';
import { TextInput } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { haptics } from '../src/services/haptics';
import { resetPassword } from '../src/services/auth';
import { AuthPage, PasswordField } from '../src/components/auth/AuthPage';
import { Actions, Btn, LinkRow } from '../src/components/v6';

const MIN_PASSWORD_LENGTH = 6;

type Status = 'form' | 'success' | 'invalid';

export default function ResetPasswordScreen() {
    const router = useRouter();
    const params = useLocalSearchParams<{ token?: string | string[] }>();
    const token = ((Array.isArray(params.token) ? params.token[0] : params.token) ?? '').trim();

    const [password, setPassword] = useState('');
    const [confirm, setConfirm] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [status, setStatus] = useState<Status>(token ? 'form' : 'invalid');
    const confirmRef = useRef<TextInput | null>(null);

    const submit = async () => {
        if (loading) return;
        setError(null);
        if (password.length < MIN_PASSWORD_LENGTH) {
            setError(`Your password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
            return;
        }
        if (password !== confirm) {
            setError('The passwords don\'t match.');
            return;
        }
        haptics.light();
        setLoading(true);
        try {
            await resetPassword(token, password);
            haptics.success();
            setStatus('success');
        } catch (err: any) {
            haptics.error?.();
            if (err?.status === 400) {
                setStatus('invalid');
            } else {
                setError(err?.message || 'We couldn\'t reset your password. Please try again.');
            }
        } finally {
            setLoading(false);
        }
    };

    if (status === 'success') {
        return (
            <AuthPage title="Password changed" text="You can now sign in to VAMO with your new password.">
                <Actions><Btn label="Sign in" onPress={() => router.replace('/login')} /></Actions>
            </AuthPage>
        );
    }

    if (status === 'invalid') {
        return (
            <AuthPage
                title="This link has expired"
                text="Reset links are valid for 1 hour and can only be used once. Request a new link to continue."
            >
                <Actions><Btn label="Request a new link" onPress={() => router.replace('/forgot-password')} /></Actions>
                <LinkRow title="Back to sign in" onPress={() => router.replace('/login')} />
            </AuthPage>
        );
    }

    return (
        <AuthPage title="Choose a password" text="Choose a new password for your VAMO account." error={error}>
            <PasswordField
                label="New password"
                hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
                autoComplete="new-password"
                textContentType="newPassword"
                value={password}
                onChangeText={setPassword}
                editable={!loading}
                returnKeyType="next"
                onSubmitEditing={() => confirmRef.current?.focus()}
            />
            <PasswordField
                ref={confirmRef}
                label="Confirm new password"
                autoComplete="new-password"
                textContentType="newPassword"
                value={confirm}
                onChangeText={setConfirm}
                editable={!loading}
                returnKeyType="done"
                onSubmitEditing={submit}
            />
            <Actions><Btn label="Reset password" onPress={submit} loading={loading} /></Actions>
            <LinkRow title="Back to sign in" onPress={() => router.replace('/login')} />
        </AuthPage>
    );
}
