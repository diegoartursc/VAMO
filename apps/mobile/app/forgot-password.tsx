/**
 * VAMO — "Esqueci minha senha"
 * Pede o link de redefinição. A resposta é sempre neutra: nunca revela se o
 * e-mail tem conta.
 */
import React, { useEffect, useRef, useState } from 'react';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { haptics } from '../src/services/haptics';
import { requestPasswordReset } from '../src/services/auth';
import { AuthPage } from '../src/components/auth/AuthPage';
import { Actions, Btn, Field, LinkRow, P } from '../src/components/v6';

const RESEND_COOLDOWN_SECONDS = 60;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordScreen() {
    const router = useRouter();
    const params = useLocalSearchParams<{ email?: string | string[] }>();
    const initialEmail = (Array.isArray(params.email) ? params.email[0] : params.email) ?? '';

    const [email, setEmail] = useState(initialEmail);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [sentTo, setSentTo] = useState<string | null>(null);
    const [cooldown, setCooldown] = useState(0);
    const timer = useRef<ReturnType<typeof setInterval> | null>(null);

    useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);

    const startCooldown = () => {
        setCooldown(RESEND_COOLDOWN_SECONDS);
        if (timer.current) clearInterval(timer.current);
        timer.current = setInterval(() => {
            setCooldown((c) => {
                if (c <= 1 && timer.current) { clearInterval(timer.current); timer.current = null; }
                return Math.max(0, c - 1);
            });
        }, 1000);
    };

    const submit = async (target: string) => {
        if (loading) return;
        setError(null);
        const normalized = target.trim().toLowerCase();
        if (!EMAIL_RE.test(normalized)) {
            setError('Enter a valid email address.');
            return;
        }
        haptics.light();
        setLoading(true);
        try {
            await requestPasswordReset(normalized);
            haptics.success();
            setSentTo(normalized);
            startCooldown();
        } catch (err: any) {
            haptics.error?.();
            setError(err?.message || 'We couldn\'t send it right now. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const goToLogin = () => router.replace('/login');

    if (sentTo) {
        return (
            <AuthPage
                title="Check your email"
                text={`If an account exists for ${sentTo}, we'll send a link to reset your password.`}
                error={error}
            >
                <P>The link is valid for 1 hour. Can't find it? Check your spam folder too.</P>
                <Actions>
                    <Btn label="Back to sign in" onPress={goToLogin} />
                    <Btn
                        soft
                        label={cooldown > 0 ? `Resend link in ${cooldown}s` : 'Resend link'}
                        onPress={() => submit(sentTo)}
                        loading={loading}
                        disabled={cooldown > 0 || loading}
                    />
                </Actions>
                <LinkRow title="Use a different email" onPress={() => { setSentTo(null); setError(null); }} />
            </AuthPage>
        );
    }

    return (
        <AuthPage
            title="Recover access"
            text="Enter your account email and we'll send you a link to create a new password."
            error={error}
        >
            <Field
                label="Email"
                placeholder="you@email.com"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                autoComplete="email"
                textContentType="emailAddress"
                value={email}
                onChangeText={setEmail}
                returnKeyType="send"
                onSubmitEditing={() => submit(email)}
                editable={!loading}
            />
            <Actions><Btn label="Send reset link" onPress={() => submit(email)} loading={loading} /></Actions>
            <LinkRow title="Back to sign in" onPress={goToLogin} />
        </AuthPage>
    );
}
