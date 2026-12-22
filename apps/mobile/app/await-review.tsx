import {
    Page,
    Head,
    H3,
    Box,
    Btn,
    LinkRow,
    Fold,
    Blank,
    P,
    Small,
    Loading,
    Field,
    Actions,
    Ic,
    C,
    Perk,
    Split,
} from '../src/components/v6';
import React, { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { haptics } from '../src/services/haptics';
export default function AwaitReview() {
    const router = useRouter();
    useEffect(() => {
        haptics.success();
    }, []);
    return (
        <Page narrow fallback="/created-itineraries">
            <Head title="In review" eyebrow="Itinerary submitted" />
            <Box>
                <H3 first>Track the status</H3>
                <Perk>Itinerary submitted</Perk>
                <LinkRow
                    title="Under team review"
                    sub="Our team will review your itinerary within 48 hours. You’ll be notified as soon as it’s approved."
                />
                <LinkRow
                    title="Published in the marketplace"
                    sub="Once approved, your itinerary automatically appears in the marketplace for purchase."
                    right="Next"
                />
                <Actions>
                    <Btn label="View my itineraries" onPress={() => router.replace('/created-itineraries')} />
                    <Btn soft label="Back to profile" onPress={() => router.replace('/profile')} />
                </Actions>
            </Box>
        </Page>
    );
}
