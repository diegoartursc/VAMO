import { Small, T, C, DISPLAY } from '../../../components/v6';
/**
 * Card de métrica do dashboard do roteirista. Clicável (drill-down), com
 * ícone contextual, valor em destaque, label, microcopy e estado vazio
 * elegante (quando o valor é zero / sem dados).
 */
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../../theme/theme';

export interface CreatorMetric {
    key: string;
    icon: string;
    /** Cor do ícone/realce. Default: primary. */
    tone?: string;
    value: string;
    label: string;
    /** Microcopy curta abaixo do valor. */
    hint: string;
    /** Microcopy alternativa para o estado vazio (valor zero). */
    emptyHint?: string;
    /** true ⇒ estado "vazio" (sem dados ainda) — desaturado. */
    empty?: boolean;
    onPress?: () => void;
}

export function CreatorMetricCard({ metric, style }: { metric: CreatorMetric; style?: any }) {
    const body = (
        <>
            <T style={{ fontSize: 29, lineHeight: 34, fontFamily: DISPLAY }}>{metric.value}</T>
            <T style={{ fontSize: 14 }}>{metric.label}</T>
            <Small>{metric.empty && metric.emptyHint ? metric.emptyHint : metric.hint}</Small>
        </>
    );
    const card = [s.card, style];
    return metric.onPress ? (
        <TouchableOpacity style={card} onPress={metric.onPress}>
            {body}
        </TouchableOpacity>
    ) : (
        <View style={card}>{body}</View>
    );
}
const s = StyleSheet.create({
    card: {
        backgroundColor: 'white',
        borderRadius: 16,
        borderWidth: 1,
        borderColor: C.line,
        padding: 16,
        minWidth: 0,
    },
});
