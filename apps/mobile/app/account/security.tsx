/**
 * VAMO Mobile — Segurança da conta.
 *
 * Tela honesta: não há 2FA no backend, então NÃO exibimos botões falsos. A
 * troca de senha usa o fluxo de redefinição por e-mail (/forgot-password). A
 * exclusão de conta é real (POST /auth/traveler/delete-account, com senha).
 */
import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { haptics } from '../../src/services/haptics';
import { useAuth } from '../../src/contexts/AuthContext';
import { confirm } from '../../src/utils/confirm';
import { notify } from '../../src/utils/notify';
import { deleteAccount } from '../../src/services/auth';
import { PasswordField } from '../../src/components/auth/AuthPage';
import { Actions, Box, Btn, H3, Head, LinkRow, P, Page, T } from '../../src/components/v6';

export default function SecurityScreen() {
    const router = useRouter();
    const { user, accessToken, logout } = useAuth();
    const [password, setPassword] = useState('');
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);

    async function handleDelete() {
        setDeleteError(null);
        if (!password) {
            setDeleteError('Enter your password to confirm.');
            return;
        }
        const ok = await confirm({
            title: 'Delete account?',
            message: 'This is permanent. Your profile, saved items and trip files will be deleted. Purchase records are kept without your name or email, as required for accounting.',
            confirmText: 'Delete account',
            action: 'deleteAccount',
        });
        if (!ok || !accessToken) return;
        setDeleting(true);
        const result = await deleteAccount(accessToken, password);
        setDeleting(false);
        if (!result.ok) {
            setDeleteError(result.error);
            return;
        }
        haptics.success();
        await logout();
        notify({ title: 'Account deleted', message: 'Your account and personal data were deleted.', variant: 'success' });
        router.replace('/(tabs)/profile');
    }

    return (
        <Page fallback="/profile">
            <Head title="Security" eyebrow="Account" />
            <Box>
                <H3 first>Sign-in and password</H3>
                <T>{user?.email || '—'}</T>
                <P>
                    Your account is protected by the sign-in method you used to register. Keep
                    your email secure — it's the key to your VAMO account.
                </P>
                <LinkRow
                    title="Change password"
                    sub="We send a reset link to your email. The link is valid for 1 hour."
                    onPress={() => {
                        haptics.light();
                        router.push({ pathname: '/forgot-password', params: user?.email ? { email: user.email } : {} });
                    }}
                    last
                />
            </Box>
            {/* Excluir conta (real, com senha) */}
            <Box>
                <H3 first>Delete account</H3>
                <P>
                    Deletes your profile and personal data. Purchase records are kept
                    without your name or email. Creator accounts are closed by our support team.
                </P>
                <PasswordField label="Your password" value={password} onChangeText={setPassword} editable={!deleting} accessibilityLabel="Password to confirm account deletion" />
                {!!deleteError && <T style={{ color: '#a83a2f' }}>{deleteError}</T>}
                <Actions><Btn soft label="Delete my account" onPress={handleDelete} loading={deleting} /></Actions>
            </Box>
            <Box>
                <H3 first>Unauthorized access?</H3>
                <LinkRow title="Contact support" sub="If you suspect unauthorized access to your account, sign out and contact support right away." onPress={() => router.push('/help/contact-support')} last />
            </Box>
        </Page>
    );
}
