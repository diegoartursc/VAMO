import { Redirect, useLocalSearchParams } from 'expo-router';

/** Endereço antigo de um pacote: leva para o roteiro de mesmo id. */
export default function LegacyPackageDetailRedirect() {
    const { id } = useLocalSearchParams<{ id?: string }>();
    return <Redirect href={id ? `/(tabs)/itinerary/${id}` : '/(tabs)/itineraries'} />;
}
