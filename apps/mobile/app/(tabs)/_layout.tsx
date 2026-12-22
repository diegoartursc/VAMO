import { Tabs } from 'expo-router';
import { SearchProvider } from '../../src/contexts/SearchContext';

/** As cinco abas do menu (barra em components/v6/BottomNav, para valer em todas as telas) e as telas que elas abrem. */
const SCREENS: Array<[name: string, title: string]> = [
    ['index', 'Search'],
    ['saved', 'Favorites'],
    ['my-trips', 'My Itineraries'],
    ['cart', 'Cart'],
    ['profile', 'Profile'],
    ['itineraries', 'Itineraries'],
    ['packages', 'Itineraries'],
    ['itinerary/[id]', 'Itinerary'],
    ['package/[id]', 'Itinerary'],
    ['creator/[id]', 'Creator Profile'],
];

export default function TabsLayout() {
    return (
        <SearchProvider>
            <Tabs screenOptions={{ headerShown: false, tabBarStyle: { display: 'none' } }}>
                {SCREENS.map(([name, title]) => <Tabs.Screen key={name} name={name} options={{ title }} />)}
            </Tabs>
        </SearchProvider>
    );
}
