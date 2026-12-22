import React from 'react';
import { View, Text, StyleSheet, useWindowDimensions } from 'react-native';
import { theme } from '../../theme/theme';
import { Icon, IconName } from './Icons';

interface EditorialPillar {
    number: string;
    icon: IconName;
    title: string;
    description: string;
}

const PILLARS: EditorialPillar[] = [
    {
        number: '01',
        icon: 'compass',
        title: 'No fluff',
        description: 'Every hotel, route, restaurant, and timing note lived firsthand — organized in one calm place.',
    },
    {
        number: '02',
        icon: 'wallet',
        title: 'No surprises',
        description: 'Transparent real-world cost breakdowns with verified receipts and one final price.',
    },
    {
        number: '03',
        icon: 'shield-check',
        title: 'No risk',
        description: 'Human-reviewed itineraries, community ratings, and instant interactive access via secure checkout.',
    },
];

export default function WhyDifferent() {
    const { width } = useWindowDimensions();
    const isWide = width >= 780;

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.eyebrow}>THE VAMO STANDARD</Text>
                <Text style={[styles.title, isWide && styles.titleWide]}>
                    Why is VAMO different?
                </Text>
                <Text style={styles.subtitle}>
                    Built for travelers who want field-tested precision instead of recycled listicles.
                </Text>
            </View>

            <View style={[styles.grid, isWide && styles.gridWide]}>
                {PILLARS.map((pillar) => (
                    <View key={pillar.number} style={[styles.pillarCard, isWide && styles.pillarCardWide]}>
                        <View style={styles.pillarTop}>
                            <View style={styles.iconVessel}>
                                <Icon name={pillar.icon} size={18} color={theme.colors.primary} strokeWidth={2} />
                            </View>
                            <Text style={styles.pillarNumber}>{pillar.number}</Text>
                        </View>
                        <Text style={styles.featureTitle}>{pillar.title}</Text>
                        <Text style={styles.featureDescription}>{pillar.description}</Text>
                    </View>
                ))}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        marginHorizontal: 20,
        marginTop: 12,
        marginBottom: 16,
        padding: 28,
        backgroundColor: theme.colors.sage,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: 'rgba(11, 110, 102, 0.14)',
    },
    header: {
        marginBottom: 24,
    },
    eyebrow: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 11,
        fontWeight: '700',
        letterSpacing: 1.8,
        color: theme.colors.primary,
        marginBottom: 8,
    },
    title: {
        fontFamily: theme.typography.fontFamily.display,
        fontSize: 32,
        lineHeight: 36,
        color: theme.colors.secondary,
        letterSpacing: -0.5,
        marginBottom: 8,
    },
    titleWide: {
        fontSize: 38,
        lineHeight: 42,
    },
    subtitle: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 14.5,
        lineHeight: 21,
        color: theme.colors.text.secondary,
        maxWidth: 520,
    },
    grid: {
        gap: 14,
    },
    gridWide: {
        flexDirection: 'row',
        gap: 16,
    },
    pillarCard: {
        backgroundColor: 'rgba(255, 255, 255, 0.82)',
        borderRadius: 18,
        padding: 20,
        borderWidth: 1,
        borderColor: 'rgba(15, 45, 54, 0.08)',
    },
    pillarCardWide: {
        flex: 1,
    },
    pillarTop: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 14,
    },
    iconVessel: {
        width: 38,
        height: 38,
        borderRadius: 12,
        backgroundColor: theme.colors.sage,
        alignItems: 'center',
        justifyContent: 'center',
    },
    pillarNumber: {
        fontFamily: theme.typography.fontFamily.display,
        fontSize: 20,
        color: 'rgba(15, 45, 54, 0.35)',
    },
    featureTitle: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 16,
        fontWeight: '700',
        color: theme.colors.secondary,
        marginBottom: 6,
    },
    featureDescription: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 13.5,
        color: theme.colors.text.secondary,
        lineHeight: 20,
    },
});
