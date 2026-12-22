/**
 * VAMO Mobile — Como funciona.
 * Explica o fluxo do app em passos. Conteúdo estático e seguro.
 */
import React from 'react';
import { useRouter } from 'expo-router';
import { Actions, Btn, Fold, Head, P, Page, Story } from '../src/components/v6';

const STEPS = [
    { title: 'Search itineraries', text: 'Explore complete itineraries created by travelers who have been to the destination.' },
    { title: 'Buy securely', text: 'Pick the ideal itinerary, review the details and complete your purchase with secure payment.' },
    { title: 'Open it in My Itineraries', text: 'After you buy, the itinerary is saved to your account, available whenever you need it.' },
    { title: 'Personalize your version', text: 'Adapt the purchased itinerary to your dates and preferences without losing the original.' },
    { title: 'Review the experience', text: 'Share your opinion and help other travelers with reviews and photos.' },
    { title: 'Create as a creator', text: 'Any traveler can become a creator and publish their own itineraries to sell on VAMO.' },
];

export default function HowItWorksScreen() {
    const router = useRouter();
    return (
        <Page fallback="/profile">
            <Story image={require('../assets/editorial/4.webp')}>
                <Head title="Make the trip yours" eyebrow="VAMO" />
                <P>Find an itinerary, check what it includes and open the daily plan in your library.</P>
                {STEPS.map((step, index) => <Fold key={step.title} open title={`${index + 1}. ${step.title}`}>{step.text}</Fold>)}
                <Actions>
                    <Btn label="All itineraries" onPress={() => router.push('/itineraries')} />
                    <Btn soft label="Help" onPress={() => router.push('/help')} />
                </Actions>
            </Story>
        </Page>
    );
}
