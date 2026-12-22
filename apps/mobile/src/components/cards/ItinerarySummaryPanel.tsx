/**
 * ItinerarySummaryPanel — resumo compacto do roteiro dentro do card.
 *
 * Painel editorial de duas linhas fixas (Style + Includes) sobre Warm Travertine Sand,
 * sem flexWrap e sem rolagem horizontal.
 */
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { theme } from '../../theme/theme';
import { Icon, IconName } from '../common/Icons';
import { fitSummaryItems, buildSummaryAccessibilityLabel } from '../../utils/itineraryCardSummary';

export interface SummaryItem {
    key: string;
    label: string;
    icon: IconName;
}

export interface ItinerarySummaryPanelProps {
    categories: SummaryItem[];
    modules: SummaryItem[];
    availableWidth: number;
    maxCategories?: number;
    maxModules?: number;
}

const DEFAULT_MAX_CATEGORIES = 2;
const DEFAULT_MAX_MODULES = 3;

export const PANEL_PADDING_HORIZONTAL = 10;
const LABEL_COLUMN_WIDTH = 46;
const LABEL_GAP = 8;

export function ItinerarySummaryPanel({
    categories,
    modules,
    availableWidth,
    maxCategories = DEFAULT_MAX_CATEGORIES,
    maxModules = DEFAULT_MAX_MODULES,
}: ItinerarySummaryPanelProps) {
    const hasCategories = categories.length > 0;
    const hasModules = modules.length > 0;

    if (!hasCategories && !hasModules) return null;

    const itemsWidth = availableWidth - PANEL_PADDING_HORIZONTAL * 2 - LABEL_COLUMN_WIDTH - LABEL_GAP;

    return (
        <View
            style={styles.panel}
            accessible
            accessibilityLabel={buildSummaryAccessibilityLabel(categories, modules)}
        >
            {hasCategories && (
                <CompactInfoRow
                    label="Style"
                    items={categories}
                    itemsWidth={itemsWidth}
                    maxItems={maxCategories}
                    tone="category"
                />
            )}

            {hasCategories && hasModules && <View style={styles.divider} />}

            {hasModules && (
                <CompactInfoRow
                    label="Includes"
                    items={modules}
                    itemsWidth={itemsWidth}
                    maxItems={maxModules}
                    tone="included"
                />
            )}
        </View>
    );
}

interface CompactInfoRowProps {
    label: string;
    items: SummaryItem[];
    itemsWidth: number;
    maxItems: number;
    tone: 'category' | 'included';
}

function CompactInfoRow({ label, items, itemsWidth, maxItems, tone }: CompactInfoRowProps) {
    const { visible, hidden } = fitSummaryItems(items, itemsWidth, maxItems);
    const isCategory = tone === 'category';

    return (
        <View style={styles.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Text style={styles.rowLabel} numberOfLines={1}>{label}</Text>
            <View style={styles.rowItems}>
                {visible.map(item => (
                    <View
                        key={item.key}
                        style={[styles.pill, isCategory ? styles.pillCategory : styles.pillIncluded]}
                    >
                        <Icon
                            name={item.icon}
                            size={12}
                            color={isCategory ? theme.colors.secondary : theme.colors.primaryDark}
                        />
                        <Text
                            style={[styles.pillText, isCategory ? styles.pillTextCategory : styles.pillTextIncluded]}
                            numberOfLines={1}
                        >
                            {item.label}
                        </Text>
                    </View>
                ))}
                {hidden > 0 && (
                    <View style={[styles.pill, styles.pillOverflow, isCategory ? styles.pillCategory : styles.pillIncluded]}>
                        <Text
                            style={[styles.pillText, isCategory ? styles.pillTextCategory : styles.pillTextIncluded]}
                            numberOfLines={1}
                        >
                            +{hidden}
                        </Text>
                    </View>
                )}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    panel: {
        backgroundColor: theme.colors.surfaceLight,
        borderRadius: theme.borderRadius.md,
        borderWidth: 1,
        borderColor: theme.colors.borderLight,
        paddingHorizontal: PANEL_PADDING_HORIZONTAL,
        paddingVertical: 9,
        gap: 7,
    },
    divider: {
        height: 1,
        backgroundColor: theme.colors.border,
        marginHorizontal: -PANEL_PADDING_HORIZONTAL,
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: LABEL_GAP,
    },
    rowLabel: {
        width: LABEL_COLUMN_WIDTH,
        flexShrink: 0,
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 11,
        fontWeight: '700',
        color: theme.colors.text.tertiary,
    },
    rowItems: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        overflow: 'hidden',
    },
    pill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 8,
        height: 24,
        borderRadius: 999,
        flexShrink: 1,
    },
    pillCategory: {
        backgroundColor: 'rgba(15, 45, 54, 0.08)',
    },
    pillIncluded: {
        backgroundColor: 'rgba(11, 110, 102, 0.12)',
    },
    pillOverflow: {
        flexShrink: 0,
        paddingHorizontal: 7,
    },
    pillText: {
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 11,
        fontWeight: '600',
        flexShrink: 1,
    },
    pillTextCategory: {
        color: theme.colors.secondary,
    },
    pillTextIncluded: {
        color: theme.colors.primaryDark,
    },
});

export default ItinerarySummaryPanel;
