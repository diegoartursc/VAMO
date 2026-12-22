/**
 * Barra "Style / Includes" do card de roteiro.
 *
 * Fechada, tem uma linha por assunto: as fichas que cabem e "+N" com o resto.
 * O primeiro toque expande a barra ali mesmo, com todos os itens; o segundo
 * abre o roteiro. A lista aberta cresce para cima, por cima do próprio card,
 * então nada em volta sai do lugar.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Icon, IconName } from '../common/Icons';
import { buildSummaryAccessibilityLabel, fitSummaryItems } from '../../utils/itineraryCardSummary';
import { hover } from '../../utils/hover';
import { C, SANS } from '../v6';

export interface SummaryItem {
    key: string;
    label: string;
    icon: IconName;
}

const PADDING = 10;
const LABEL_WIDTH = 52;
const LABEL_GAP = 8;
/** Abaixo disso (2 colunas no celular) o nome não cabe: a barra fechada mostra só ícones. */
const ICONS_ONLY_WIDTH = 220;

/** Fecha a barra que estiver aberta: só uma por vez. */
let closeCurrent: (() => void) | null = null;

interface Props {
    categories: SummaryItem[];
    modules: SummaryItem[];
    /** Segundo toque. */
    onOpen: () => void;
}

export function ItinerarySummaryPanel({ categories, modules, onOpen }: Props) {
    const [width, setWidth] = useState(0);
    const [expanded, setExpanded] = useState(false);
    const root = useRef<View>(null);

    useEffect(() => {
        if (!expanded) return;
        const close = () => setExpanded(false);
        closeCurrent?.();
        closeCurrent = close;
        // No navegador, tocar fora também fecha.
        const outside = (event: PointerEvent) => {
            if (!(root.current as unknown as HTMLElement | null)?.contains(event.target as Node)) close();
        };
        if (Platform.OS === 'web') document.addEventListener('pointerdown', outside);
        return () => {
            if (Platform.OS === 'web') document.removeEventListener('pointerdown', outside);
            if (closeCurrent === close) closeCurrent = null;
        };
    }, [expanded]);

    const rows = [
        { label: 'Style', items: categories, max: 2, included: false },
        { label: 'Includes', items: modules, max: 3, included: true },
    ].filter((row) => row.items.length > 0);
    if (rows.length === 0) return null;

    const iconsOnly = width > 0 && width < ICONS_ONLY_WIDTH;
    const itemsWidth = width - PADDING * 2 - LABEL_WIDTH - LABEL_GAP;

    const render = (all: boolean) => rows.map((row, index) => {
        const { visible, hidden } = all
            ? { visible: row.items, hidden: 0 }
            : iconsOnly
                ? { visible: row.items.slice(0, 2), hidden: Math.max(0, row.items.length - 2) }
                : fitSummaryItems(row.items, itemsWidth, row.max);
        const color = row.included ? C.green : C.ink;
        const pill = [styles.pill, { backgroundColor: row.included ? '#dfe9e2' : '#e5e9e4' }, iconsOnly && !all && styles.pillIcon];
        return (
            <View key={row.label} style={[styles.row, index > 0 && styles.divider, all && iconsOnly && styles.rowStacked]}>
                <Text style={styles.label}>{row.label}</Text>
                <View style={[styles.items, all && styles.itemsAll]}>
                    {visible.map((item) => (
                        <View key={item.key} style={pill}>
                            <Icon name={item.icon} size={12} color={color} />
                            {(all || !iconsOnly) && <Text style={[styles.pillText, { color }]} numberOfLines={1}>{item.label}</Text>}
                        </View>
                    ))}
                    {hidden > 0 && <View style={[pill, { flexShrink: 0 }]}><Text style={[styles.pillText, { color }]}>+{hidden}</Text></View>}
                </View>
            </View>
        );
    });

    return (
        <View ref={root} style={styles.root} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
            <TouchableOpacity
                {...hover('card')}
                style={styles.panel}
                activeOpacity={0.9}
                onPress={() => (expanded ? onOpen() : setExpanded(true))}
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                accessibilityLabel={buildSummaryAccessibilityLabel(categories, modules)}
                accessibilityHint={expanded ? 'Opens the itinerary' : 'Shows everything included'}
            >
                {render(false)}
            </TouchableOpacity>
            {expanded && (
                <TouchableOpacity
                    {...hover('card')}
                    style={[styles.panel, styles.expanded]}
                    activeOpacity={1}
                    onPress={onOpen}
                    accessibilityRole="link"
                    accessibilityLabel={`${buildSummaryAccessibilityLabel(categories, modules)} Open itinerary.`}
                >
                    {render(true)}
                </TouchableOpacity>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    root: { marginTop: 12 },
    panel: { backgroundColor: '#f1f2ec', borderRadius: 12, paddingHorizontal: PADDING },
    expanded: {
        position: 'absolute', left: 0, right: 0, bottom: 0,
        shadowColor: C.ink, shadowOpacity: 0.22, shadowRadius: 18, shadowOffset: { width: 0, height: 6 }, elevation: 8,
    },
    row: { flexDirection: 'row', alignItems: 'center', gap: LABEL_GAP, paddingVertical: 8 },
    rowStacked: { flexDirection: 'column', alignItems: 'stretch', gap: 6 },
    divider: { borderTopWidth: 1, borderColor: '#dcdfd8', marginHorizontal: -PADDING, paddingHorizontal: PADDING },
    label: { width: LABEL_WIDTH, flexShrink: 0, fontFamily: SANS, fontSize: 11, fontWeight: '700', color: '#5d7376' },
    items: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, overflow: 'hidden' },
    itemsAll: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', flexWrap: 'wrap' },
    pill: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 24, paddingHorizontal: 8, borderRadius: 7, flexShrink: 1 },
    pillIcon: { paddingHorizontal: 6 },
    pillText: { fontFamily: SANS, fontSize: 11, fontWeight: '600', flexShrink: 1 },
});
