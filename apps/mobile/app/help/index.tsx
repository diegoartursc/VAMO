/**
 * VAMO Mobile — Central de ajuda.
 * Perguntas por categoria (abrem na própria tela) + acesso ao suporte.
 */
import React from 'react';
import { useRouter } from 'expo-router';
import { CREATOR_SHARE_PERCENT, PLATFORM_COMMISSION_PERCENT, PAYOUT_HOLD_DAYS } from '@vamo/shared/itinerary';
import { Box, Fold, H3, Head, LinkRow, P, Page } from '../../src/components/v6';

interface Faq { q: string; a: string; }
interface Category { title: string; faqs: Faq[]; }

const CATEGORIES: Category[] = [
    {
        title: 'Account and access',
        faqs: [
            { q: 'How do I change my personal details?', a: 'In Profile, tap Account → Personal data. Edit your name and phone and tap "Save changes".' },
            { q: 'How do I edit my profile photo?', a: 'In Profile, tap the edit icon on your avatar for your profile photo, or "Change cover" for your cover photo.' },
            { q: 'I forgot my password. What do I do?', a: 'You sign in with the email you registered. If you can\'t sign in, use "Forgot your password?" on the sign-in screen or contact support through this Help Center.' },
        ],
    },
    {
        title: 'Purchases and itineraries',
        faqs: [
            { q: 'Where do I find the itineraries I bought?', a: 'In the "My Itineraries" tab on the bottom bar. Every itinerary you bought is saved to your account.' },
            { q: 'Can I customize a purchased itinerary?', a: 'Yes. When you open a purchased itinerary, you can create "My version" with your own changes while keeping the original intact.' },
            { q: 'How does access work after I buy?', a: 'Access is instant and lifetime: the itinerary stays in your account for you to open whenever you want.' },
        ],
    },
    {
        title: 'Creators',
        faqs: [
            { q: 'How do I publish an itinerary?', a: 'In Profile, open the Creator Center and tap "New itinerary". Fill in the steps and submit for review.' },
            { q: 'How do I track my sales?', a: 'In the Creator Center, open "My sales" to see sales and revenue by itinerary.' },
            { q: 'How does itinerary approval work?', a: 'After you submit, the VAMO team reviews the itinerary (up to 48 hours). You\'re notified when it\'s approved or needs changes.' },
            { q: 'How much do I earn from each sale?', a: `You keep ${CREATOR_SHARE_PERCENT}% of the itinerary price. VAMO's commission is ${PLATFORM_COMMISSION_PERCENT}%. VAMO pays the card processing fees out of its commission, so they are never deducted from your share. Details: Creator Portal → Settings → How you get paid.` },
            { q: 'When and how do I get paid?', a: `Earnings from a sale are released ${PAYOUT_HOLD_DAYS} days after the purchase, once the refund window has passed, and are sent to the bank account you connect through Stripe (Creator Portal → Settings → Payouts and balance → Set up payouts). Until your payout account is set up, your earnings stay on hold and are sent as soon as it is ready.` },
            { q: 'Why is some of my balance on hold?', a: `Each sale is held for ${PAYOUT_HOLD_DAYS} days so that refunds never take back money that was already paid out. After that, it becomes available.` },
            { q: 'What happens to my earnings if a buyer gets a refund?', a: 'If a buyer is refunded under our Refund Policy, the earnings from that sale are reversed. If they were not paid out yet, they are simply removed from your balance.' },
            { q: 'Do I owe taxes on what I earn?', a: 'Yes, you are responsible for reporting and paying your own taxes. Stripe may ask for tax information (such as a Form W-9) when you set up payouts and may send tax forms where required. Talk to a tax professional if you are unsure.' },
            { q: 'How do I improve my Quality Score?', a: 'Fill in every module in detail: daily itinerary, lodging, transportation, tips, cover photos and cost estimates.' },
        ],
    },
    {
        title: 'Payments and refunds',
        faqs: [
            { q: 'Which payment methods are accepted?', a: 'Payment is processed securely at checkout. The available methods appear when you buy.' },
            { q: 'How does paying for itineraries work?', a: 'You pay once for the digital itinerary and get lifetime access to it in your account.' },
            { q: 'When can I ask for help with a purchase?', a: 'Any time you have a question or problem with a purchase, contact support through this Help Center. See our Refund Policy for when you can get a refund.' },
        ],
    },
    {
        title: 'Reviews and community',
        faqs: [
            { q: 'How do I review an itinerary?', a: 'After you buy, open the itinerary and tap review. Give a rating and write about your experience.' },
            { q: 'Can I add photos to my review?', a: 'Yes. When you write your review, you can attach photos from your trip.' },
            { q: 'How do I ask a question about an itinerary?', a: 'The itinerary page has a questions section. Send your question and the creator can answer.' },
        ],
    },
];

export default function HelpCenterScreen() {
    const router = useRouter();
    return (
        <Page fallback="/profile">
            <Head title="How can we help?" eyebrow="VAMO" />
            {CATEGORIES.map((category) => (
                <Box key={category.title}>
                    <H3 first>{category.title}</H3>
                    {category.faqs.map((faq) => <Fold key={faq.q} title={faq.q}>{faq.a}</Fold>)}
                </Box>
            ))}
            <Box>
                <H3 first>Didn't find what you were looking for?</H3>
                <P>Our team can help with any question or problem.</P>
                <LinkRow title="Contact support" onPress={() => router.push('/help/contact-support')} />
                <LinkRow title="Legal information" onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc: 'terms' } })} last />
            </Box>
        </Page>
    );
}
