/**
 * VAMO Mobile — "How you get paid" (guia financeiro do roteirista).
 * Comissão e prazo vêm de packages/shared/itinerary/commission.ts (fonte única).
 */
import React from 'react';
import { useRouter } from 'expo-router';
import {
    PLATFORM_COMMISSION_PERCENT,
    CREATOR_SHARE_PERCENT,
    PAYOUT_HOLD_DAYS,
    computeCommission,
    computeCreatorEarning,
    formatMoney,
} from '@vamo/shared/itinerary';
import { Actions, Btn, Fold, Head, LinkRow, P, Page, Story } from '../src/components/v6';

const EXAMPLE_PRICE = 26.9;

interface Block {
    title: string;
    paragraphs: string[];
}

const BLOCKS: Block[] = [
    {
        title: `You keep ${CREATOR_SHARE_PERCENT}% of every sale`,
        paragraphs: [
            `VAMO's commission is ${PLATFORM_COMMISSION_PERCENT}% of the itinerary price. The rest is yours.`,
            `Example: on a ${formatMoney(EXAMPLE_PRICE)} itinerary, VAMO's commission is ${formatMoney(computeCommission(EXAMPLE_PRICE))} and you earn ${formatMoney(computeCreatorEarning(EXAMPLE_PRICE))}. Card processing fees are not taken out of your share.`,
            'Every sale shows its price, commission and your earnings in Creator Portal → My sales.',
        ],
    },
    {
        title: 'When you get paid',
        paragraphs: [
            `Earnings from a sale are released ${PAYOUT_HOLD_DAYS} days after the purchase, which is the length of the refund window in our Refund Policy. This way a refund never takes back money that was already paid out.`,
            'Released earnings are sent to the bank account you connect, through Stripe.',
        ],
    },
    {
        title: 'Set up your payout account',
        paragraphs: [
            'Go to Creator Portal → Settings → Payouts and balance and tap “Set up payouts”, then follow the steps. Stripe, our payment partner, verifies your identity and bank account. It usually takes about 10 minutes.',
            'Stripe may ask for tax information (for example a Form W-9 if you are in the United States, or a W-8 form if you are not).',
            'Until your payout account is set up, your earnings stay on hold and are sent as soon as it is ready. If your country is not supported for automatic payouts yet, contact support and we will arrange it with you.',
        ],
    },
    {
        title: 'Refunds and disputes',
        paragraphs: [
            'If a buyer is refunded under the Refund Policy (for example the itinerary does not match its listing), the earnings from that sale are reversed. If they were not paid out yet, they are removed from your balance.',
            'Complete, accurate itineraries get fewer refunds. Make sure every module you turn on is filled in.',
        ],
    },
    {
        title: 'Fees and taxes',
        paragraphs: [
            'Card processing fees are charged by Stripe and paid by VAMO out of its commission. They are never deducted from your earnings.',
            'You are responsible for reporting and paying your own taxes on what you earn. Stripe may send you tax forms (such as a Form 1099) where required. Talk to a tax professional if you are not sure what applies to you.',
        ],
    },
];

export default function HowYouGetPaidScreen() {
    const router = useRouter();
    return (
        <Page fallback="/creator-settings">
            <Story image={require('../assets/editorial/4.webp')}>
                <Head title="Creator payouts" eyebrow="VAMO" />
                <P>Commission, payouts and taxes for creators.</P>
                {BLOCKS.map((block) => (
                    <Fold key={block.title} open title={block.title}>
                        {block.paragraphs.map((text) => <P key={text}>{text}</P>)}
                    </Fold>
                ))}
                <Actions>
                    <Btn label="Earnings" onPress={() => router.push('/creator-earnings')} />
                    <Btn soft label="Help" onPress={() => router.push('/help')} />
                </Actions>
                <LinkRow title="Read the Creator Terms" onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc: 'creators' } })} />
                <LinkRow title="Questions about payouts? Contact support" onPress={() => router.push('/help/contact-support')} />
            </Story>
        </Page>
    );
}
