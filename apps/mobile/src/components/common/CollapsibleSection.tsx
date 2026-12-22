import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, LayoutAnimation, Platform, UIManager } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../theme/theme';

// Enable LayoutAnimation on Android
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
}

interface CollapsibleSectionProps {
    title: string;
    children: React.ReactNode;
    defaultExpanded?: boolean;
}

export default function CollapsibleSection({
    title,
    children,
    defaultExpanded = false,
}: CollapsibleSectionProps) {
    const [expanded, setExpanded] = useState(defaultExpanded);

    const toggleExpanded = () => {
        if (Platform.OS !== 'web') {
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        }
        setExpanded(!expanded);
    };

    return (
        <View style={styles.container}>
            <TouchableOpacity
                style={styles.header}
                onPress={toggleExpanded}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityState={{ expanded }}
            >
                <Text style={styles.title}>{title}</Text>
                <View style={[styles.chevronWrap, expanded && styles.chevronWrapExpanded]}>
                    <Ionicons
                        name={expanded ? 'chevron-up' : 'chevron-down'}
                        size={16}
                        color={expanded ? theme.colors.primary : theme.colors.text.secondary}
                    />
                </View>
            </TouchableOpacity>

            {expanded && (
                <View style={styles.content}>
                    {children}
                </View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
        marginBottom: 8,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 18,
        ...Platform.select({ web: { cursor: 'pointer' } as object, default: {} }),
    },
    title: {
        fontFamily: theme.typography.fontFamily.display,
        fontSize: 22,
        color: theme.colors.text.primary,
        letterSpacing: -0.3,
        flex: 1,
    },
    chevronWrap: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: theme.colors.surfaceLight,
        borderWidth: 1,
        borderColor: theme.colors.border,
        alignItems: 'center',
        justifyContent: 'center',
        marginLeft: theme.spacing.sm,
    },
    chevronWrapExpanded: {
        backgroundColor: theme.colors.glass.primary,
        borderColor: 'rgba(11, 110, 102, 0.25)',
    },
    content: {
        paddingBottom: 20,
    },
});
