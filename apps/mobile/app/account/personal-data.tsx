/**
 * VAMO Mobile — Dados pessoais.
 * Visualizar e editar dados básicos do usuário logado (nome, telefone).
 * E-mail é read-only (não há fluxo de troca de e-mail confirmado).
 * Persiste via PATCH /api/auth/traveler/me e atualiza o AuthContext.
 */
import React, { useState, useEffect } from 'react';
import { Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { haptics } from '../../src/services/haptics';
import { useAuth } from '../../src/contexts/AuthContext';
import { getMyProfile, updateMyProfile } from '../../src/services/api';
import { notify } from '../../src/utils/notify';
import { Actions, Box, Btn, Field, Head, LinkRow, Loading, P, Page } from '../../src/components/v6';

export default function PersonalDataScreen() {
    const router = useRouter();
    const { user, accessToken, isAuthenticated, isLoading, updateUser } = useAuth();

    const [name, setName] = useState(user?.name ?? '');
    const [phone, setPhone] = useState(user?.phone ?? '');
    const [initialName, setInitialName] = useState(user?.name ?? '');
    const [initialPhone, setInitialPhone] = useState(user?.phone ?? '');
    const [hydrating, setHydrating] = useState(true);
    const [saving, setSaving] = useState(false);

    // Hidrata os campos com o backend (phone vem de TravelerPersonalData, que
    // não está no payload de login — só em GET /me).
    useEffect(() => {
        if (!accessToken) { setHydrating(false); return; }
        let alive = true;
        getMyProfile(accessToken)
            .then((me) => {
                if (!alive) return;
                setName(me.name ?? '');
                setPhone(me.phone ?? '');
                setInitialName(me.name ?? '');
                setInitialPhone(me.phone ?? '');
            })
            .catch(() => { /* mantém valores do contexto */ })
            .finally(() => { if (alive) setHydrating(false); });
        return () => { alive = false; };
    }, [accessToken]);

    const trimmedName = name.trim();
    const nameValid = trimmedName.length >= 2;
    const dirty = trimmedName !== initialName.trim() || phone.trim() !== initialPhone.trim();
    const canSave = nameValid && dirty && !saving;

    const handleSave = async () => {
        if (!accessToken || !canSave) return;
        haptics.light();
        setSaving(true);
        try {
            const updated = await updateMyProfile(
                { name: trimmedName, phone: phone.trim() || null },
                accessToken,
            );
            updateUser({ name: updated.name, phone: updated.phone });
            setInitialName(updated.name ?? '');
            setInitialPhone(updated.phone ?? '');
            haptics.success();
            notify({ title: 'Details updated', message: 'Your information was saved.', variant: 'success' });
        } catch (err: any) {
            haptics.error?.();
            notify({
                title: 'Couldn\'t save',
                message: typeof err?.message === 'string' ? err.message : 'Please try again in a moment.',
                variant: 'error',
            });
        } finally {
            setSaving(false);
        }
    };

    const signedOut = !isLoading && !isAuthenticated;
    return (
        <Page fallback="/profile">
            <Head title="Personal details" eyebrow="Account" />
            {signedOut ? (
                <Box>
                    <P>Sign in to your account to view and edit your details.</P>
                    <Btn label="Sign in" onPress={() => router.push('/login')} />
                </Box>
            ) : hydrating ? <Loading /> : (
                <Box>
                    <Field
                        label="Display name"
                        value={name}
                        onChangeText={setName}
                        autoCapitalize="words"
                        maxLength={80}
                        error={!nameValid && name.length > 0 ? 'Your name must be at least 2 characters.' : null}
                    />
                    <Field label="Email" value={user?.email || ''} editable={false} hint="Your account email can't be changed here." style={{ backgroundColor: '#f1f4f1' }} />
                    <Field
                        label="Phone"
                        value={phone}
                        onChangeText={setPhone}
                        placeholder="(optional)"
                        keyboardType={Platform.OS === 'web' ? 'default' : 'phone-pad'}
                        maxLength={40}
                    />
                    <Actions><Btn label="Save profile" onPress={handleSave} disabled={!canSave} loading={saving} /></Actions>
                    <LinkRow title="Change profile and cover photo" onPress={() => { haptics.light(); router.push('/profile'); }} last />
                </Box>
            )}
        </Page>
    );
}
