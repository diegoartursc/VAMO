/** Quiz "Not sure where to go?": três perguntas numa janela, como no V6 (quiz() em app.js). */
import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { C, Dialog, DialogTitle, SANS, Small } from '../v6';

const QUESTIONS = [
    { question: 'What\'s your travel style?', options: [['Backpacking and adventure', 'aventura'], ['Comfort and calm', 'conforto']] },
    { question: 'What moves you to travel?', options: [['Food and culture', 'gastronomia'], ['Scenery and experiences', 'experiencias']] },
    { question: 'Who are you traveling with?', options: [['Partner or friends', 'casal'], ['Family with kids', 'familia']] },
];

export default function DecisionAssistant({ visible, onClose }: { visible: boolean; onClose: () => void }) {
    const router = useRouter();
    const [answers, setAnswers] = useState<string[]>([]);
    const step = Math.min(answers.length, QUESTIONS.length - 1);
    const { question, options } = QUESTIONS[step];

    const close = () => { setAnswers([]); onClose(); };
    const answer = (value: string) => {
        const next = [...answers, value];
        if (next.length < QUESTIONS.length) return setAnswers(next);
        close();
        router.push({ pathname: '/(tabs)/itineraries', params: { quiz: next.join(','), run: String(Date.now()) } });
    };

    return (
        <Dialog visible={visible} onClose={close}>
            <Small>{`Step ${step + 1} of ${QUESTIONS.length}`}</Small>
            <DialogTitle>{question}</DialogTitle>
            <View style={styles.options}>
                {options.map(([label, value]) => (
                    <TouchableOpacity key={value} style={styles.option} onPress={() => answer(value)} accessibilityRole="button">
                        <Text style={styles.text}>{label}</Text>
                    </TouchableOpacity>
                ))}
            </View>
        </Dialog>
    );
}

const styles = StyleSheet.create({
    options: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 10 },
    option: { padding: 14, borderRadius: 14, backgroundColor: '#e3efea' },
    text: { fontFamily: SANS, fontSize: 15, color: C.ink },
});
