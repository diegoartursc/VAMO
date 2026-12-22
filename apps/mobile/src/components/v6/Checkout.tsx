import React from 'react';
import { View } from 'react-native';
import { C, Head, Small, Page, Box, LinkRow, H3, Perk } from './index';
import { getCoverImages } from '../../utils/itineraryMedia';

export function Checkout({ step, children }: { step: number; children: React.ReactNode }) {
    const labels = ['Contact', 'Payment', 'Confirmation'];
    return (
        <Page fallback="/cart">
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 24 }}>
                {labels.map((label, i) => (
                    <View key={label} style={{ flex: 1, borderTopWidth: 3, paddingTop: 8, borderColor: i <= step ? '#17816b' : C.line }}>
                        <Small style={{ fontSize: 13, fontWeight: i === step ? '700' : '400', color: i <= step ? '#086658' : '#53656a' }}>
                            {i < step ? '✓ ' : ''}
                            {label}
                        </Small>
                    </View>
                ))}
            </View>
            <Head title={step === 0 ? 'Contact details' : labels[step]} eyebrow={'Checkout · 0' + (step + 1)} />
            {children}
        </Page>
    );
}
export function Summary({ trip, total }: { trip: any; total: string }) {
    return (
        <Box>
            <H3 first>Order summary</H3>
            <LinkRow
                title={trip.title}
                image={getCoverImages(trip)[0]}
                sub={[trip.destination, trip.country, trip.duration && trip.duration + ' days'].filter(Boolean).join(' · ')}
            />
            <LinkRow
                title={trip.creator?.name || 'VAMO Creator'}
                sub={Number(trip.reviewCount) > 0 ? trip.rating + ' · ' + trip.reviewCount + ' reviews' : 'Itinerary creator'}
            />
            <LinkRow title="Total" right={total} last />
            <Small>All taxes and fees included</Small>
            <Perk>Digital itinerary · Instant access after confirmation</Perk>
        </Box>
    );
}
