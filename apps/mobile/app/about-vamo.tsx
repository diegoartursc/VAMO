/**
 * VAMO Mobile — Sobre a VAMO.
 * Texto institucional + versão do app. Conteúdo estático e seguro.
 */
import React from 'react';
import { useRouter } from 'expo-router';
import { Actions, Btn, Fold, Head, P, Page, Small, Story } from '../src/components/v6';

const HIGHLIGHTS = [
    { title: 'Itineraries from people who\'ve lived it', text: 'A marketplace of digital travel itineraries created by real travelers who have been to the destination.' },
    { title: 'Practical experiences', text: 'A focus on useful, detailed itineraries: what to do, where to stay, how much to spend and how to make the most of it.' },
    { title: 'Safety and community', text: 'Verified creators, and reviews written only by travelers who bought the itinerary.' },
];

export default function AboutVamoScreen() {
    const router = useRouter();
    return (
        <Page fallback="/profile">
            <Story image={require('../assets/editorial/4.webp')}>
                <Head title="Travel, told firsthand." eyebrow="VAMO" />
                <P>Travelers turn their own journeys into detailed plans you can use.</P>
                {HIGHLIGHTS.map((item) => <Fold key={item.title} open title={item.title}>{item.text}</Fold>)}
                <Actions>
                    <Btn label="How it works" onPress={() => router.push('/how-it-works')} />
                    <Btn soft label="Help" onPress={() => router.push('/help')} />
                </Actions>
                <Small>VAMO v1.0.0 · © 2026 VAMO. All rights reserved.</Small>
            </Story>
        </Page>
    );
}
