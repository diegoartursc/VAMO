/**
 * VAMO Mobile — Tela de Login real
 * Conecta com /api/auth/traveler/login via AuthContext.
 */
import React, { useState } from 'react';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../src/contexts/AuthContext';
import { haptics } from '../src/services/haptics';
import { AuthPage, PasswordField } from '../src/components/auth/AuthPage';
import { Actions, Btn, Field, LinkRow } from '../src/components/v6';

export default function LoginScreen() {
    const router = useRouter();
    const params = useLocalSearchParams<{
        next?: string;
        itineraryId?: string;
        price?: string;
        fullName?: string;
        email?: string;
        countryCode?: string;
        phone?: string;
        source?: string;
        session_id?: string;
    }>();
    const nextRoute = Array.isArray(params.next) ? params.next[0] : params.next;
    const nextItineraryId = Array.isArray(params.itineraryId) ? params.itineraryId[0] : params.itineraryId;
    const nextPrice = Array.isArray(params.price) ? params.price[0] : params.price;
    const nextFullName = Array.isArray(params.fullName) ? params.fullName[0] : params.fullName;
    const nextEmail = Array.isArray(params.email) ? params.email[0] : params.email;
    const nextCountryCode = Array.isArray(params.countryCode) ? params.countryCode[0] : params.countryCode;
    const nextPhone = Array.isArray(params.phone) ? params.phone[0] : params.phone;
    const nextSource = Array.isArray(params.source) ? params.source[0] : params.source;
    // Retorno do Stripe Checkout (/checkout/itinerary-confirm) com sessão expirada
    const nextSessionId = Array.isArray(params.session_id) ? params.session_id[0] : params.session_id;
    const { login } = useAuth();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleLogin = async () => {
        setError(null);
        if (!email.trim() || !password.trim()) {
            setError('Enter your email and password.');
            return;
        }

        haptics.light();
        setLoading(true);

        try {
            await login(email.trim().toLowerCase(), password);
            console.log('[login screen] login ok — redirecionando');
            haptics.success();
            if (nextRoute) {
                // Retorna pro fluxo que disparou o login (ex.: checkout de roteiro)
                router.replace({
                    pathname: nextRoute as any,
                    params: {
                        ...(nextItineraryId ? { itineraryId: nextItineraryId } : {}),
                        ...(nextPrice ? { price: nextPrice } : {}),
                        ...(nextFullName ? { fullName: nextFullName } : {}),
                        ...(nextEmail ? { email: nextEmail } : {}),
                        ...(nextCountryCode ? { countryCode: nextCountryCode } : {}),
                        ...(nextPhone ? { phone: nextPhone } : {}),
                        ...(nextSource ? { source: nextSource } : {}),
                        ...(nextSessionId ? { session_id: nextSessionId } : {}),
                    },
                });
            } else {
                router.replace('/(tabs)/profile');
            }
        } catch (err: any) {
            haptics.error?.();
            const msg = err?.message || 'Couldn\'t sign in. Check your email and password.';
            setError(msg);
            console.warn('[login screen] erro:', msg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthPage title="Welcome back" text="Access your itineraries, favorites and profile." error={error}>
            <Field
                label="Email"
                placeholder="you@email.com"
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
                value={email}
                onChangeText={setEmail}
                returnKeyType="next"
                editable={!loading}
            />
            <PasswordField
                label="Password"
                autoComplete="password"
                value={password}
                onChangeText={setPassword}
                returnKeyType="done"
                onSubmitEditing={handleLogin}
                editable={!loading}
            />
            <Actions><Btn label="Sign in" onPress={handleLogin} loading={loading} /></Actions>
            <LinkRow title="Create an account" onPress={() => router.push('/register')} />
            <LinkRow
                title="Forgot your password?"
                onPress={() => router.push({
                    pathname: '/forgot-password',
                    params: email.trim() ? { email: email.trim().toLowerCase() } : {},
                })}
            />
            <LinkRow title="Continue without signing in" onPress={() => router.replace('/(tabs)')} />
        </AuthPage>
    );
}
