/** Seção de roteiros da Home: título, ação verde e a grade de cards do V6. */
import React, { ReactNode } from 'react';
import { View } from 'react-native';
import { ItineraryGrid } from '../cards/ItineraryCard';
import { ListHead } from '../v6';

export interface HomeItinerarySectionProps {
    title: string;
    /** Roteiros já selecionados pela regra da seção (selectNew, selectFeatured...). */
    itineraries: any[];
    seeAllLabel?: string;
    onSeeAll: () => void;
    onOpenItinerary: (itineraryId: string) => void;
    /** O que mostrar sem roteiros (carregando, erro). Sem isso, a seção some. */
    fallback?: ReactNode;
}

export function HomeItinerarySection({ title, itineraries, seeAllLabel = 'Explore all', onSeeAll, onOpenItinerary, fallback }: HomeItinerarySectionProps) {
    if (itineraries.length === 0 && !fallback) return null;
    return (
        <View style={{ marginBottom: 38 }}>
            <ListHead title={title} action={seeAllLabel} onPress={onSeeAll} />
            {itineraries.length > 0 ? <ItineraryGrid itineraries={itineraries} onOpen={onOpenItinerary} /> : fallback}
        </View>
    );
}
