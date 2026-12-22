/**
 * Seção "Perguntas sobre este roteiro" exibida em Detalhes do Roteiro.
 *
 * Antes era estática (mockFAQ.ts). Agora:
 *  - Lista perguntas reais do backend (respondidas públicas + pendentes do
 *    próprio usuário).
 *  - Permite ao usuário logado enviar nova pergunta (POST /api/questions).
 *  - Bloqueia o próprio criador de perguntar no seu roteiro.
 *  - Deslogado: mostra CTA "Entre para fazer uma pergunta" → /login.
 *  - Validações + estado de loading + feedback (notify cross-platform).
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, TextInput,
    LayoutAnimation, Platform, UIManager, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { theme } from '../theme/theme';
import { Btn, H3 } from './v6';
import { ErrorState } from './common/ErrorState';
import { useAuth } from '../contexts/AuthContext';
import { notify } from '../utils/notify';
import {
    createItineraryQuestion,
    getItineraryQuestions,
    type ItineraryQuestion,
} from '../services/api';
import { haptics } from '../services/haptics';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
}

const MIN_LEN = 5;
const MAX_LEN = 500;

/**
 * Dúvidas padrão fixas em TODOS os roteiros — perguntas sobre o produto
 * digital em si (recebimento, atualização) que se aplicam universalmente.
 * Aparecem sempre no topo, separadas das perguntas enviadas pelos viajantes.
 */
const DEFAULT_FAQ: ReadonlyArray<{ id: string; question: string; answer: string }> = [
    {
        id: '__default_recebimento',
        question: 'How do I get the itinerary after I buy it?',
        answer: 'As soon as your payment is confirmed, the itinerary is available in "My Itineraries" in the app, with lifetime access. You can also export the itinerary as a PDF to use outside VAMO.',
    },
    {
        id: '__default_atualizacoes',
        question: 'Does the itinerary get updates?',
        answer: 'Yes. VAMO creators keep itineraries up to date with recent prices, hours and tips. You\'ll always have access to the latest version in "My Itineraries".',
    },
];

interface FAQSectionProps {
    /** ID do roteiro — quando ausente, cai num modo "estático" passivo. */
    itineraryId?: string;
    /** Nome do criador exibido no subtítulo. */
    creatorName?: string;
    /** creatorId do roteiro, para bloquear self-question (compara com user.creatorId). */
    creatorId?: string;
}

export default function FAQSection({
    itineraryId,
    creatorName,
    creatorId,
}: FAQSectionProps) {
    const router = useRouter();
    const { user, accessToken, isAuthenticated } = useAuth();

    const [questions, setQuestions] = useState<ItineraryQuestion[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [expandedId, setExpandedId] = useState<string | null>(null);
    const [draft, setDraft] = useState('');
    const [sending, setSending] = useState(false);

    const isOwnCreator = !!(creatorId && user?.creatorId === creatorId);
    const itineraryPath = itineraryId ? `/itinerary/${itineraryId}` : undefined;

    const loadQuestions = useCallback(async () => {
        if (!itineraryId) { setLoading(false); return; }
        setLoading(true);
        setLoadError(null);
        try {
            const { questions } = await getItineraryQuestions(itineraryId, accessToken);
            setQuestions(questions);
        } catch (err: unknown) {
            setQuestions([]);
            setLoadError(err instanceof Error
                ? err.message
                : 'We couldn\'t load the questions for this itinerary.');
        } finally {
            setLoading(false);
        }
    }, [itineraryId, accessToken]);

    useEffect(() => { loadQuestions(); }, [loadQuestions]);

    const toggleItem = (id: string) => {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setExpandedId(expandedId === id ? null : id);
    };

    const handleSend = async () => {
        if (sending || !itineraryId) return;
        const text = draft.trim();
        if (!text) {
            notify({ title: 'Question', message: 'Type your question before sending.' });
            return;
        }
        if (text.length < MIN_LEN) {
            notify({ title: 'Question', message: 'Please write a slightly more detailed question.' });
            return;
        }
        if (text.length > MAX_LEN) {
            notify({ title: 'Question', message: `Questions can be at most ${MAX_LEN} characters.` });
            return;
        }
        if (!isAuthenticated || !accessToken) {
            // Deslogado: encaminha para login mantendo a intenção.
            router.push({
                pathname: '/login' as any,
                params: { next: itineraryPath },
            });
            return;
        }
        if (isOwnCreator) {
            notify({ title: 'Question', message: 'You are the creator of this itinerary.' });
            return;
        }

        setSending(true);
        haptics.light();
        try {
            await createItineraryQuestion(itineraryId, text, accessToken);
            haptics.success?.();
            setDraft('');
            notify({
                title: 'Question sent!',
                message: 'The creator will be notified and can answer soon.',
                variant: 'success',
            });
            await loadQuestions();
        } catch (err: any) {
            haptics.error?.();
            notify({
                title: 'Error',
                message: err?.message || 'We couldn\'t send your question right now. Please try again.',
                variant: 'error',
            });
        } finally {
            setSending(false);
        }
    };

    // ─── render ─────────────────────────────────────────────────
    const remaining = MAX_LEN - draft.length;
    const canShowComposer = !!itineraryId && !isOwnCreator;

    return (
        <View style={styles.container}>
            <H3>Traveler questions</H3>
            <Text style={styles.subtitle}>
                {creatorName
                    ? `Ask before you buy. ${creatorName} can answer your question.`
                    : 'Ask before you buy. The creator can answer your question.'}
            </Text>

            {/* Dúvidas padrão (fixas em todos os roteiros) */}
            <View style={styles.defaultBlock}>
                <View style={styles.defaultHeader}>
                    <Ionicons name="information-circle" size={14} color={theme.colors.primary} />
                    <Text style={styles.defaultHeaderText}>Frequently asked questions about digital itineraries</Text>
                </View>
                {DEFAULT_FAQ.map((item) => {
                    const isExpanded = expandedId === item.id;
                    return (
                        <TouchableOpacity
                            key={item.id}
                            style={[styles.item, styles.defaultItem, isExpanded && styles.itemExpanded]}
                            onPress={() => toggleItem(item.id)}
                            activeOpacity={0.7}
                        >
                            <View style={styles.questionRow}>
                                <Text style={[styles.questionText, isExpanded && styles.questionTextExpanded]}>
                                    {item.question}
                                </Text>
                                <Ionicons
                                    name={isExpanded ? 'chevron-up' : 'chevron-down'}
                                    size={20}
                                    color={isExpanded ? theme.colors.primary : theme.colors.text.secondary}
                                />
                            </View>
                            {isExpanded && (
                                <View style={styles.answerBlock}>
                                    <Text style={styles.answerText}>{item.answer}</Text>
                                </View>
                            )}
                        </TouchableOpacity>
                    );
                })}
            </View>

            {/* Lista de perguntas dos viajantes */}
            <View style={styles.list}>
                {loading ? (
                    <View style={styles.loadingBox}>
                        <ActivityIndicator color={theme.colors.primary} size="small" />
                    </View>
                ) : loadError ? (
                    <ErrorState compact message={loadError} onRetry={loadQuestions} />
                ) : questions.length === 0 ? (
                    <View style={styles.emptyBox}>
                        <Text style={styles.emptyText}>No questions from other travelers yet.</Text>
                        {canShowComposer && (
                            <Text style={styles.emptyHint}>Be the first to ask about this itinerary.</Text>
                        )}
                    </View>
                ) : (
                    questions.map((q) => {
                        const isExpanded = expandedId === q.id;
                        const isAnswered = q.status === 'answered' && q.answer;
                        return (
                            <TouchableOpacity
                                key={q.id}
                                style={[styles.item, isExpanded && styles.itemExpanded]}
                                onPress={() => toggleItem(q.id)}
                                activeOpacity={0.7}
                            >
                                <View style={styles.questionRow}>
                                    <View style={{ flex: 1 }}>
                                        <Text style={[styles.questionText, isExpanded && styles.questionTextExpanded]}>
                                            {q.question}
                                        </Text>
                                        {!isAnswered && (
                                            <View style={styles.pendingBadge}>
                                                <Ionicons name="time-outline" size={12} color={theme.colors.text.tertiary} />
                                                <Text style={styles.pendingText}>
                                                    {q.isMine
                                                        ? 'Your question — waiting for the creator\'s answer'
                                                        : 'Waiting for answer'}
                                                </Text>
                                            </View>
                                        )}
                                    </View>
                                    <Ionicons
                                        name={isExpanded ? 'chevron-up' : 'chevron-down'}
                                        size={20}
                                        color={isExpanded ? theme.colors.primary : theme.colors.text.secondary}
                                    />
                                </View>
                                {isExpanded && isAnswered && (
                                    <View style={styles.answerBlock}>
                                        <Text style={styles.answerLabel}>
                                            Answer {creatorName ? `from ${creatorName}` : 'from the creator'}
                                        </Text>
                                        <Text style={styles.answerText}>{q.answer!.text}</Text>
                                    </View>
                                )}
                            </TouchableOpacity>
                        );
                    })
                )}
            </View>

            {/* Composer */}
            {canShowComposer && (
                <View style={styles.composer}>
                    {isAuthenticated ? (
                        <>
                            <TextInput
                                style={styles.input}
                                placeholder="Type your question about this itinerary..."
                                placeholderTextColor={theme.colors.text.tertiary}
                                multiline
                                maxLength={MAX_LEN}
                                value={draft}
                                onChangeText={setDraft}
                                editable={!sending}
                            />
                            <View style={styles.composerFooter}>
                                <Text style={styles.charCount}>{remaining} characters left</Text>
                                <Btn label="Ask a question" onPress={handleSend} loading={sending} disabled={!draft.trim()} />
                            </View>
                        </>
                    ) : (
                        <Btn
                            soft
                            label="Sign in to ask a question"
                            onPress={() => router.push({
                                pathname: '/login',
                                params: itineraryId ? { next: itineraryPath } : undefined,
                            })}
                        />
                    )}
                </View>
            )}

            {isOwnCreator && (
                <View style={styles.ownerNotice}>
                    <Ionicons name="information-circle-outline" size={15} color={theme.colors.text.secondary} />
                    <Text style={styles.ownerNoticeText}>
                        You are the creator of this itinerary. Answer questions in &quot;Received questions&quot;.
                    </Text>
                </View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: { marginTop: 8 },
    subtitle: {
        fontSize: 15,
        color: theme.colors.text.secondary,
        marginBottom: 8,
        lineHeight: 18,
    },
    list: { marginTop: 8 },
    defaultBlock: { marginTop: 12, marginBottom: 4 },
    defaultHeader: {
        flexDirection: 'row', alignItems: 'center', gap: 6,
        paddingHorizontal: 4, marginBottom: 6,
    },
    defaultHeaderText: {
        fontSize: 11, fontWeight: '700', color: theme.colors.primary,
        textTransform: 'uppercase', letterSpacing: 0.5,
    },
    defaultItem: {},
    loadingBox: { paddingVertical: 24, alignItems: 'center' },
    emptyBox: { paddingVertical: 18, paddingHorizontal: 4, alignItems: 'center', gap: 4 },
    emptyText: { fontSize: 14, color: theme.colors.text.secondary, textAlign: 'center' },
    emptyHint: { fontSize: 13, color: theme.colors.text.tertiary, textAlign: 'center' },
    item: { paddingVertical: 18, borderBottomWidth: 1, borderBottomColor: '#d8dfda' },
    itemExpanded: {},
    questionRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        gap: 12,
    },
    questionText: {
        fontSize: 15,
        color: theme.colors.text.primary,
        lineHeight: 21,
        flexShrink: 1,
    },
    questionTextExpanded: { color: theme.colors.primary },
    pendingBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        marginTop: 4,
    },
    pendingText: {
        fontSize: 11,
        color: theme.colors.text.tertiary,
        fontStyle: 'italic',
    },
    answerBlock: {
        marginTop: 10,
        paddingTop: 10,
        borderTopWidth: 1,
        borderTopColor: theme.colors.primary + '20',
    },
    answerLabel: {
        fontSize: 11,
        fontWeight: '700',
        textTransform: 'uppercase',
        color: theme.colors.primary,
        letterSpacing: 0.5,
        marginBottom: 4,
    },
    answerText: {
        fontSize: 14,
        color: theme.colors.text.secondary,
        lineHeight: 21,
    },
    composer: {
        marginTop: 16,
        paddingTop: 16,
        borderTopWidth: 1,
        borderTopColor: theme.colors.borderLight,
    },
    input: {
        backgroundColor: '#fff',
        borderRadius: 11,
        paddingVertical: 13,
        paddingHorizontal: 14,
        fontSize: 16,
        color: theme.colors.text.primary,
        minHeight: 98,
        textAlignVertical: 'top',
        borderWidth: 1,
        borderColor: '#baccc7',
    },
    composerFooter: {
        marginTop: 10,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
    },
    charCount: { fontSize: 11, color: theme.colors.text.tertiary },
    ownerNotice: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginTop: 14,
        paddingTop: 14,
        borderTopWidth: 1,
        borderTopColor: theme.colors.borderLight,
    },
    ownerNoticeText: {
        flex: 1,
        fontSize: 12,
        color: theme.colors.text.secondary,
        fontStyle: 'italic',
    },
});
