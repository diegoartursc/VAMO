/**
 * VAMO Mobile — Falar com o suporte.
 *
 * NÃO existe (ainda) backend de tickets de suporte. Em vez de fingir um
 * envio, montamos a solicitação e abrimos o cliente de e-mail do usuário
 * (mailto) já preenchido. Isso é honesto e funcional em mobile e web.
 *
 * O endereço vem de @vamo/shared/legal (SUPPORT_EMAIL), a fonte única do contato.
 * TODO(backend): quando houver POST /api/support/requests, enviar por lá.
 */
import React, { useState } from 'react';
import { Platform } from 'react-native';
import * as Linking from 'expo-linking';
import { SUPPORT_EMAIL } from '@vamo/shared/legal';
import { haptics } from '../../src/services/haptics';
import { useAuth } from '../../src/contexts/AuthContext';
import { notify } from '../../src/utils/notify';
import { Actions, Box, Btn, Field, Head, P, Page, Small, T } from '../../src/components/v6';

const CATEGORIES = [
    'Account', 'Purchase', 'Purchased itinerary', 'Creator', 'Payment', 'Technical issue', 'Other',
];

export default function ContactSupportScreen() {
    const { user } = useAuth();

    const [category, setCategory] = useState<string>(CATEGORIES[0]);
    const [subject, setSubject] = useState('');
    const [message, setMessage] = useState('');
    const [contactEmail, setContactEmail] = useState(user?.email ?? '');

    const canSend = subject.trim().length >= 3 && message.trim().length >= 10;

    const handleSend = async () => {
        if (!canSend) return;
        haptics.light();

        const body = [
            `Category: ${category}`,
            `Contact email: ${contactEmail || '—'}`,
            '',
            message.trim(),
            '',
            '—',
            `Sent from the VAMO app${user?.travelerId ? ` (id: ${user.travelerId})` : ''}`,
        ].join('\n');

        const mailto = `mailto:${SUPPORT_EMAIL}`
            + `?subject=${encodeURIComponent(`[${category}] ${subject.trim()}`)}`
            + `&body=${encodeURIComponent(body)}`;

        try {
            if (Platform.OS === 'web' && typeof window !== 'undefined') {
                window.location.href = mailto;
            } else {
                await Linking.openURL(mailto);
            }
        } catch {
            notify({
                title: 'Couldn\'t open email',
                message: `Send your request to ${SUPPORT_EMAIL}.`,
                variant: 'warning',
            });
        }
    };

    return (
        <Page fallback="/help">
            <Head title="Contact support" eyebrow="VAMO" />
            <Box>
                <P>Tell us what happened and our team will help.</P>
                <T style={{ fontSize: 14 }}>Category</T>
                <Actions style={{ marginTop: 9 }}>
                    {CATEGORIES.map((cat) => (
                        <Btn key={cat} soft={cat !== category} label={cat} onPress={() => { haptics.selection(); setCategory(cat); }} />
                    ))}
                </Actions>
                <Field label="Subject" value={subject} onChangeText={setSubject} placeholder="Summarize your problem" maxLength={120} />
                <Field label="Message" value={message} onChangeText={setMessage} placeholder="Describe in detail what happened." multiline maxLength={2000} />
                <Field label="Email for reply" value={contactEmail} onChangeText={setContactEmail} placeholder="you@email.com" keyboardType="email-address" autoCapitalize="none" />
                <Actions><Btn label="Send request" onPress={handleSend} disabled={!canSend} /></Actions>
                <Small>
                    When you send, we open your email app with the message ready for {SUPPORT_EMAIL}. You confirm sending there.
                </Small>
            </Box>
        </Page>
    );
}
