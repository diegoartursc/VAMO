import { Box, LinkRow } from '../../../components/v6';
/**
 * Atalhos de navegação do Portal do Roteirista. Cada atalho leva a uma área
 * real (tela dedicada), nunca a um popup. Ícones contextuais + microcopy.
 * Web: linha única / grid distribuído. Mobile: grid de 2 colunas.
 */
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../../theme/theme';

export interface QuickAction {
    key: string;
    icon: string;
    label: string;
    hint: string;
    badge?: string;
    onPress: () => void;
}

export function CreatorQuickActions({ actions, isWide }: { actions: QuickAction[]; isWide: boolean }) {
    return (
        <Box>
            {actions.map((a, i) => (
                <LinkRow
                    key={a.key}
                    title={a.label}
                    sub={a.hint}
                    right={a.badge}
                    last={i === actions.length - 1}
                    onPress={a.onPress}
                />
            ))}
        </Box>
    );
}
