import React from 'react';
import { useRouter } from 'expo-router';
import { Actions, Btn, Fold, H3, Head, P, Page, Story } from '../src/components/v6';

const STEPS = [
    { title: 'Identity Confirmed', text: 'We verify identity, contact details and profile consistency before showing the badge.' },
    { title: 'Experience Reviewed', text: 'We review travel history, portfolio, social profiles and evidence of real experience at the destination.' },
    { title: 'Real Reviews', text: 'Reviews come from verified travelers who bought through VAMO.' },
];

const QUESTIONS = [
    { title: 'What does the price cover?', text: 'The price is for access to the digital itinerary. Travel costs for lodging, transportation and attractions are shown as references when provided.' },
    { title: 'Does the creator run tours or bookings?', text: 'No. VAMO sells digital planning content. Tourism services must be booked directly by the traveler.' },
    { title: 'What if there\'s a problem with the content?', text: 'You can report it through support. The team reviews the case and contacts the creator when information needs to be corrected. See our Refund Policy for eligible refunds.' },
];

export default function VerificationExplainedScreen() {
    const router = useRouter();
    return (
        <Page fallback="/profile">
            <Story image={require('../assets/editorial/4.webp')}>
                <Head title="How verification works" eyebrow="VAMO" />
                <P>Every creator with a badge has gone through a review of identity, experience and content quality.</P>
                {STEPS.map((step, index) => <Fold key={step.title} open title={`${index + 1}. ${step.title}`}>{step.text}</Fold>)}
                <H3>Frequently asked questions</H3>
                {QUESTIONS.map((item) => <Fold key={item.title} title={item.title}>{item.text}</Fold>)}
                <Actions>
                    <Btn label="Help" onPress={() => router.push('/help')} />
                    <Btn soft label="Refund Policy" onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc: 'refunds' } })} />
                </Actions>
            </Story>
        </Page>
    );
}
