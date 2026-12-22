import React, { useState } from 'react';
import {
    View,
    Text,
    StyleSheet,
    Modal,
    TouchableOpacity,
    useWindowDimensions,
    Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { BlurView } from 'expo-blur';
import { theme } from '../../theme/theme';
import { Icon, IconName } from '../common/Icons';

interface DecisionAssistantProps {
    visible: boolean;
    onClose: () => void;
}

interface QuizOption {
    icon: IconName;
    label: string;
    subtitle: string;
    value: string;
    param: { category?: string; intent?: string };
}

const QUESTIONS: Array<{
    id: number;
    eyebrow: string;
    question: string;
    options: QuizOption[];
}> = [
    {
        id: 1,
        eyebrow: 'STEP 01 OF 03',
        question: 'What rhythm fits your next trip?',
        options: [
            {
                icon: 'backpack',
                label: 'Backpacking & adventure',
                subtitle: 'Flexible routes, trails, and local movement',
                value: 'aventura',
                param: { category: 'mochilao', intent: 'mochilao' },
            },
            {
                icon: 'hotel',
                label: 'Comfort & calm',
                subtitle: 'Unrushed pacing, boutique stays, effortless logistics',
                value: 'conforto',
                param: { intent: 'conforto' },
            },
        ],
    },
    {
        id: 2,
        eyebrow: 'STEP 02 OF 03',
        question: 'What draws you to a destination?',
        options: [
            {
                icon: 'utensils',
                label: 'Food & local culture',
                subtitle: 'Neighborhood bistros, markets, architecture, art',
                value: 'gastronomia',
                param: { category: 'gastronomia' },
            },
            {
                icon: 'mountain',
                label: 'Scenery & experiences',
                subtitle: 'Coastlines, viewpoints, once-in-a-lifetime stops',
                value: 'experiencias',
                param: { category: 'natureza' },
            },
        ],
    },
    {
        id: 3,
        eyebrow: 'STEP 03 OF 03',
        question: 'Who are you traveling with?',
        options: [
            {
                icon: 'heart',
                label: 'Partner or friends',
                subtitle: 'Curated evenings, shared tables, memorable stays',
                value: 'casal',
                param: { category: 'romantico' },
            },
            {
                icon: 'users',
                label: 'Family with kids',
                subtitle: 'Practical transit, thoughtful pacing, zero stress',
                value: 'familia',
                param: { category: 'familia' },
            },
        ],
    },
];

export default function DecisionAssistant({ visible, onClose }: DecisionAssistantProps) {
    const router = useRouter();
    const { width } = useWindowDimensions();
    const [currentQuestion, setCurrentQuestion] = useState(0);
    const [answers, setAnswers] = useState<QuizOption[]>([]);

    const handleAnswer = (option: QuizOption) => {
        const nextAnswers = [...answers, option];
        setAnswers(nextAnswers);

        if (currentQuestion < QUESTIONS.length - 1) {
            setCurrentQuestion(currentQuestion + 1);
        } else {
            const firstCategory = nextAnswers.find((a) => a.param.category)?.param.category;
            const firstIntent = nextAnswers.find((a) => a.param.intent)?.param.intent;
            onClose();
            setCurrentQuestion(0);
            setAnswers([]);

            router.push({
                pathname: '/(tabs)/itineraries',
                params: {
                    ...(firstCategory ? { category: firstCategory } : {}),
                    ...(firstIntent ? { intent: firstIntent } : {}),
                },
            } as any);
        }
    };

    const handleClose = () => {
        setCurrentQuestion(0);
        setAnswers([]);
        onClose();
    };

    const step = QUESTIONS[currentQuestion];
    const progress = ((currentQuestion + 1) / QUESTIONS.length) * 100;
    const cardWidth = Math.min(440, Math.max(280, width - 36));

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
            <BlurView intensity={35} tint="dark" style={styles.overlay}>
                <View style={[styles.container, { width: cardWidth }]}>
                    {/* Close Button */}
                    <TouchableOpacity
                        style={styles.closeButton}
                        onPress={handleClose}
                        accessibilityRole="button"
                        accessibilityLabel="Close itinerary finder"
                    >
                        <Icon name="close" size={18} color={theme.colors.text.secondary} />
                    </TouchableOpacity>

                    {/* Progress Bar */}
                    <View style={styles.progressContainer}>
                        <View style={[styles.progressBar, { width: `${progress}%` }]} />
                    </View>

                    {/* Question */}
                    <View style={styles.content}>
                        <Text style={styles.step}>{step.eyebrow}</Text>
                        <Text style={styles.question}>{step.question}</Text>

                        {/* Options */}
                        <View style={styles.optionsContainer}>
                            {step.options.map((option) => (
                                <TouchableOpacity
                                    key={option.value}
                                    style={styles.optionButton}
                                    onPress={() => handleAnswer(option)}
                                    activeOpacity={0.85}
                                    accessibilityRole="button"
                                    accessibilityLabel={option.label}
                                >
                                    <View style={styles.optionIconWrap}>
                                        <Icon name={option.icon} size={20} color={theme.colors.primary} strokeWidth={1.9} />
                                    </View>
                                    <View style={styles.optionBody}>
                                        <Text style={styles.optionText}>{option.label}</Text>
                                        <Text style={styles.optionSubtitle}>{option.subtitle}</Text>
                                    </View>
                                    <Icon name="chevron-right" size={18} color={theme.colors.text.tertiary} />
                                </TouchableOpacity>
                            ))}
                        </View>
                    </View>

                    {/* Footer hint */}
                    <Text style={styles.hint}>
                        Matched against real traveler-authored itineraries on VAMO
                    </Text>
                </View>
            </BlurView>
        </Modal>
    );
}

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(9, 30, 36, 0.56)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 18,
    },
    container: {
        backgroundColor: theme.colors.background,
        borderRadius: 26,
        padding: 28,
        borderWidth: 1,
        borderColor: theme.colors.border,
        ...theme.shadows.elevated,
    },
    closeButton: {
        position: 'absolute',
        top: 18,
        right: 18,
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: theme.colors.surfaceLight,
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 10,
        ...Platform.select({ web: { cursor: 'pointer' } as object, default: {} }),
    },
    progressContainer: {
        height: 3,
        backgroundColor: theme.colors.border,
        borderRadius: 2,
        marginBottom: 26,
        marginRight: 44,
        overflow: 'hidden',
    },
    progressBar: {
        height: '100%',
        backgroundColor: theme.colors.primary,
        borderRadius: 2,
    },
    content: {
        marginBottom: 18,
    },
    step: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 11,
        fontWeight: '700',
        color: theme.colors.primary,
        marginBottom: 8,
        letterSpacing: 1.6,
    },
    question: {
        fontFamily: theme.typography.fontFamily.display,
        fontSize: 28,
        color: theme.colors.secondary,
        marginBottom: 22,
        lineHeight: 33,
        letterSpacing: -0.4,
    },
    optionsContainer: {
        gap: 12,
    },
    optionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        backgroundColor: theme.colors.surface,
        padding: 16,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: theme.colors.border,
        ...theme.shadows.xs,
        ...Platform.select({ web: { cursor: 'pointer' } as object, default: {} }),
    },
    optionIconWrap: {
        width: 44,
        height: 44,
        borderRadius: 14,
        backgroundColor: theme.colors.sage,
        alignItems: 'center',
        justifyContent: 'center',
    },
    optionBody: {
        flex: 1,
    },
    optionText: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 15.5,
        fontWeight: '700',
        color: theme.colors.secondary,
        marginBottom: 2,
    },
    optionSubtitle: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 12.5,
        color: theme.colors.text.secondary,
        lineHeight: 17,
    },
    hint: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 12,
        color: theme.colors.text.tertiary,
        textAlign: 'center',
    },
});
