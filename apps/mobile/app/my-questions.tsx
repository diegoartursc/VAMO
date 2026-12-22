import {
    Page,
    Head,
    H3,
    Box,
    Btn,
    LinkRow,
    Fold,
    Blank,
    P,
    Small,
    Loading,
    Field,
    Actions,
    Ic,
    C,
    Perk,
    Split,
} from '../src/components/v6';
import React, { useState, useEffect, useCallback } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../src/contexts/AuthContext';
import { getMyQuestions, type ItineraryQuestion } from '../src/services/api';
export default function MyQuestionsScreen() {
    const router = useRouter();

    const { accessToken, isAuthenticated, isLoading: authLoading } = useAuth();
    const [questions, setQuestions] = useState<ItineraryQuestion[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);

    const load = useCallback(async () => {
        if (!accessToken) {
            setQuestions([]);
            setLoading(false);
            return;
        }
        setLoading(true);
        setLoadError(null);
        try {
            const { questions } = await getMyQuestions(accessToken);
            setQuestions(questions);
        } catch (err: unknown) {
            setQuestions([]);
            setLoadError(err instanceof Error ? err.message : "We couldn't load your questions.");
        } finally {
            setLoading(false);
        }
    }, [accessToken]);

    useEffect(() => {
        if (authLoading) return;
        if (!isAuthenticated) {
            router.replace({ pathname: '/login' as any, params: { next: '/my-questions' } });
            return;
        }
        load();
    }, [authLoading, isAuthenticated, load, router]);

    const answered = questions.filter((q) => q.answer !== null);
    const pending = questions.filter((q) => q.answer === null);

    const group = (name: string, items: ItineraryQuestion[]) =>
        !!items.length && (
            <Box style={{ marginBottom: 20 }}>
                <H3 first>
                    {name} ({items.length})
                </H3>
                {items.map((q) => (
                    <View key={q.id}>
                        <LinkRow
                            title={q.itinerary?.title || 'Itinerary'}
                            image={q.itinerary?.image}
                            sub={[q.itinerary?.destination, q.itinerary?.country].filter(Boolean).join(', ')}
                            onPress={
                                q.itinerary?.id
                                    ? () => router.push(('/itinerary/' + q.itinerary?.id) as any)
                                    : undefined
                            }
                        />
                        <Small>{new Date(q.createdAt).toLocaleDateString('en-US')}</Small>
                        {q.answer ? (
                            <Fold open title={q.question}>
                                <Small>
                                    Answer from {q.itinerary?.creatorName || 'the creator'} ·{' '}
                                    {new Date(q.answer.createdAt).toLocaleDateString('en-US')}
                                </Small>
                                <P>{q.answer.text}</P>
                            </Fold>
                        ) : (
                            <P>{q.question}</P>
                        )}
                    </View>
                ))}
            </Box>
        );
    return (
        <Page fallback="/profile" narrow>
            <Head title="My questions" eyebrow={questions.length + ' questions · ' + pending.length + ' awaiting'} />
            {authLoading || loading ? (
                <Loading label="Loading questions…" />
            ) : loadError ? (
                <Blank
                    icon="Compass"
                    title="Questions unavailable"
                    text={loadError}
                    action="Try again"
                    onPress={load}
                />
            ) : (
                <>
                    {!questions.length && (
                        <P>Questions you ask on itineraries will show up here, along with the creators’ answers.</P>
                    )}
                    {group('Awaiting answer', pending)}
                    {group('Answered', answered)}
                    <Btn label="Explore itineraries" onPress={() => router.push('/itineraries')} />
                </>
            )}
        </Page>
    );
}
