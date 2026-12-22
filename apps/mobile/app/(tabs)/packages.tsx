import { Redirect } from 'expo-router';

/** Endereço antigo dos pacotes: leva para a lista de roteiros. */
export default function LegacyPackagesRedirect() {
    return <Redirect href="/(tabs)/itineraries" />;
}
