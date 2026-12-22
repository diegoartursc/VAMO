import React, { useState, useEffect, useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SearchFilters } from '../../contexts/SearchContext';
import { CATEGORIES, INTENT_CATEGORIES, INTENT_FEEDBACK } from '../../constants/categories';
import {
    DURATION_PRESETS,
    DurationPresetId,
    DEFAULT_DURATION_PRESET,
    getDurationRange,
    resolveDurationPresetFromRange,
} from '../../constants/durationPresets';
import { useSearch } from '../../hooks/useSearch';
import { Icon, IconName } from '../common/Icons';
import { DestinationAutocomplete } from './DestinationAutocomplete';
import { countMatchingItineraries, DestinationSuggestion } from '../../utils/searchUtils';
import { Actions, Btn, C, Dialog, DialogTitle, P, SANS, Small, T } from '../v6';

/** Opção da janela (dialog button do V6): pílula verde-clara, com contorno quando escolhida. */
function Option({ label, icon, selected, onPress, accessibilityLabel, testID }: {
    label: string; icon?: IconName; selected: boolean; onPress: () => void; accessibilityLabel?: string; testID?: string;
}) {
    return (
        <TouchableOpacity
            style={[styles.option, selected && styles.optionSelected]}
            onPress={onPress}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={accessibilityLabel ?? label}
            testID={testID}
        >
            {icon && <Icon name={icon} size={16} color={selected ? C.green : C.ink} strokeWidth={1.7} />}
            <Text style={[styles.optionText, selected && { color: C.green, fontWeight: '600' }]}>{label}</Text>
        </TouchableOpacity>
    );
}

interface SearchModalProps {
    visible: boolean;
    onClose: () => void;
    onSearch: (filters: SearchFilters) => void;
    context: 'home' | 'itineraries';
    initialFilters?: Partial<SearchFilters>;
}

export function SearchModal({
    visible,
    onClose,
    onSearch,
    context,
    initialFilters,
}: SearchModalProps) {
    const {
        travelIntent: appliedIntent, setTravelIntent,
        selectedCategories: appliedCategories, setSelectedCategories,
        allItineraries,
        destinationSuggestions,
    } = useSearch();

    // ── Filtros LOCAIS ────────────────────────────────────────────────────
    // Nada aqui toca o SearchContext até o usuário apertar "Buscar": é o que
    // permite a contagem do rodapé reagir na hora sem alterar a listagem por
    // trás do modal (e faz o "Limpar" não deixar filtro invisível aplicado).
    const [destination, setDestination] = useState('');
    const [durationPreset, setDurationPreset] = useState<DurationPresetId>(DEFAULT_DURATION_PRESET);
    const [travelIntent, setLocalIntent] = useState<string | null>(null);
    const [selectedCategories, setLocalCategories] = useState<string[]>([]);

    // Títulos por contexto
    const contextTitles = {
        home: 'Search Itineraries',
        itineraries: 'Search Itineraries',
    };

    /**
     * Hidrata o estado local a cada abertura, a partir do que está realmente
     * aplicado. Reabrir o modal mostra os filtros vigentes marcados.
     */
    useEffect(() => {
        if (!visible) return;
        setDestination(initialFilters?.destination || '');
        setDurationPreset(
            initialFilters?.durationPreset
            ?? resolveDurationPresetFromRange(initialFilters?.durationMin, initialFilters?.durationMax)
            ?? DEFAULT_DURATION_PRESET,
        );
        setLocalIntent(appliedIntent);
        setLocalCategories(appliedCategories);
    }, [visible]);

    /** Faixa derivada do preset — única fonte de durationMin/durationMax. */
    const durationRange = useMemo(() => getDurationRange(durationPreset), [durationPreset]);

    /**
     * Prévia de resultados: mesma função pura da listagem, alimentada pelos
     * filtros LOCAIS. Por isso o número muda antes de tocar em "Buscar".
     */
    const resultCount = useMemo(() => countMatchingItineraries(allItineraries, {
        destination,
        durationMin: durationRange.durationMin,
        durationMax: durationRange.durationMax,
        selectedCategories,
        travelIntent,
    }), [allItineraries, destination, durationRange, selectedCategories, travelIntent]);

    // Contagem de filtros locais ativos
    const localActiveCount = useMemo(() => {
        let count = 0;
        if (destination) count++;
        if (durationPreset !== DEFAULT_DURATION_PRESET) count++;
        if (travelIntent) count++;
        if (selectedCategories.length > 0) count++;
        return count;
    }, [destination, durationPreset, travelIntent, selectedCategories]);

    const handleClearFilters = () => {
        setDestination('');
        setDurationPreset(DEFAULT_DURATION_PRESET); // "Qualquer" volta a ficar aceso
        setLocalIntent(null);
        setLocalCategories([]);
    };

    const handleApplyFilters = () => {
        // Intenção e categorias vivem em outro pedaço do contexto — precisam ser
        // empurradas junto para o estado aplicado bater com o que o modal mostra.
        setTravelIntent(travelIntent);
        setSelectedCategories(selectedCategories);
        const filters: SearchFilters = { destination, ...durationRange };
        onSearch(filters);
        onClose();
    };

    const handleIntentSelect = (intentId: string) => {
        setLocalIntent(prev => (prev === intentId ? null : intentId));
    };

    const handleToggleCategory = (categoryId: string) => {
        setLocalCategories(prev =>
            prev.includes(categoryId)
                ? prev.filter(item => item !== categoryId)
                : [...prev, categoryId],
        );
    };

    /** Seleção única e sempre definida: reapertar o chip ativo volta a "Qualquer". */
    const handleDurationPreset = (presetId: DurationPresetId) => {
        setDurationPreset(prev => (prev === presetId ? DEFAULT_DURATION_PRESET : presetId));
    };

    const handleSelectDestination = (suggestion: DestinationSuggestion) => {
        // Grava o termo buscável ("Tóquio"), nunca um label composto.
        setDestination(suggestion.searchValue);
    };

    return (
        <Dialog visible={visible} onClose={onClose} sheet>
            <DialogTitle>{contextTitles[context]}</DialogTitle>
            <P>Use only the filters you want to refine your search.</P>

            <T style={styles.label}>Destination</T>
            <DestinationAutocomplete
                value={destination}
                suggestions={destinationSuggestions}
                onChangeText={setDestination}
                onSelect={handleSelectDestination}
            />

            <T style={styles.label}>Trip length</T>
            <View style={styles.options}>
                {DURATION_PRESETS.map((preset) => (
                    <Option
                        key={preset.id}
                        label={preset.label}
                        selected={durationPreset === preset.id}
                        onPress={() => handleDurationPreset(preset.id)}
                        accessibilityLabel={preset.accessibilityLabel}
                        testID={`duration-preset-${preset.id}`}
                    />
                ))}
            </View>

            <T style={styles.label}>How do you want to travel?</T>
            <View style={styles.options}>
                {INTENT_CATEGORIES.map((intent) => (
                    <Option
                        key={intent.id}
                        label={intent.label}
                        icon={intent.icon as IconName}
                        selected={travelIntent === intent.id}
                        onPress={() => handleIntentSelect(intent.id)}
                        accessibilityLabel={`Filter ${intent.label} style itineraries`}
                    />
                ))}
            </View>
            {!!travelIntent && <Small>{INTENT_FEEDBACK[travelIntent]}</Small>}

            <T style={styles.label}>Categories</T>
            <View style={styles.options}>
                {CATEGORIES.map((cat) => (
                    <Option
                        key={cat.id}
                        label={cat.label}
                        icon={cat.icon as IconName}
                        selected={selectedCategories.includes(cat.id)}
                        onPress={() => handleToggleCategory(cat.id)}
                        accessibilityLabel={`Filter ${cat.label} category itineraries`}
                    />
                ))}
            </View>

            <Small style={{ marginTop: 22 }}>
                {localActiveCount > 0
                    ? `${resultCount} ${resultCount !== 1 ? 'itineraries' : 'itinerary'} found`
                    : 'Showing all available itineraries'}
            </Small>
            <Actions style={{ marginBottom: 0 }}>
                <Btn label="Search" onPress={handleApplyFilters} />
                <Btn soft label={`Clear${localActiveCount > 0 ? ` (${localActiveCount})` : ''}`} onPress={handleClearFilters} />
            </Actions>
        </Dialog>
    );
}

const styles = StyleSheet.create({
    label: { marginTop: 22, marginBottom: 9 },
    options: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
    option: {
        flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 44, paddingHorizontal: 14,
        borderRadius: 14, backgroundColor: '#e3efea', borderWidth: 1, borderColor: '#e3efea',
    },
    optionSelected: { backgroundColor: C.chosen, borderColor: C.green },
    optionText: { fontFamily: SANS, fontSize: 15, color: C.ink },
});
