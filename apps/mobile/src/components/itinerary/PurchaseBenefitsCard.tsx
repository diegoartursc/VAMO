/** "What you get" da página de venda: o que acompanha o roteiro e o aviso de produto digital. */
import React from 'react';
import { Fold, Perk, Small, T } from '../v6';

const BENEFITS = [
    'Instant access to the digital itinerary',
    'The original itinerary and your personalized version in My Itineraries',
    'Documents, tickets and bookings organized in one place',
    'Your own checklist to track trip preparation',
];

export function PurchaseBenefits() {
    return (
        <Fold open title="What comes with your purchase">
            <T style={{ lineHeight: 24 }}>
                Buy once, access it on VAMO and organize your own version of the trip in My Itineraries.
            </T>
            {BENEFITS.map((text) => <Perk key={text}>{text}</Perk>)}
            <Small>
                Digital product: payment is for the itinerary's informational content: tips, information and travel
                planning. It doesn't include flights, lodging, bookings or other tourism services.
            </Small>
        </Fold>
    );
}
