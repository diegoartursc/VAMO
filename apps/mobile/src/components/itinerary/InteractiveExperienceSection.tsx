/**
 * Mostra ao viajante, ANTES da compra, que o roteiro vira uma "central de
 * viagem": versão original do criador + versão personalizável, com documentos,
 * checklist e export em PDF. Todos os itens abaixo refletem funcionalidades já
 * implementadas (route-versioning + trip-center). Nada é prometido sem existir.
 */
import React, { useState } from 'react';
import { haptics } from '../../services/haptics';
import { Actions, Btn, C, Dialog, DialogTitle, Fold, H3, P, Small, T } from '../v6';

const BENEFITS: Array<{ title: string; description: string }> = [
    {
        title: 'Personalize your itinerary',
        description:
            'Use the itinerary as a starting point and adapt times, expenses, activities and notes to your real trip.',
    },
    {
        title: 'Keep your documents',
        description:
            'Add bookings, tickets, vouchers, PDFs and boarding passes in one place.',
    },
    {
        title: 'Build your checklist',
        description:
            'Create your own tasks, check off what\'s done and track your preparation.',
    },
    {
        title: 'Export as PDF',
        description:
            'Generate a PDF of the original itinerary or your personalized version.',
    },
];

const STEPS: Array<{ title: string; description: string }> = [
    {
        title: 'View the original itinerary',
        description: 'See the full content created by the creator.',
    },
    {
        title: 'Create your version',
        description:
            'Adapt activities, times, expenses and notes to your real trip.',
    },
    {
        title: 'Keep it all together',
        description:
            'Keep documents, bookings, tickets, PDFs and your checklist inside the purchased itinerary.',
    },
];

export const InteractiveExperienceSection: React.FC = () => {
    const [showSteps, setShowSteps] = useState(false);

    return (
        <>
            <H3>Your trip center</H3>
            <T style={{ color: C.body, lineHeight: 24 }}>
                After purchase, this itinerary becomes your trip center. Besides viewing the original itinerary, you can
                personalize your own version, store documents and organize everything in one place.
            </T>
            {BENEFITS.map((item) => <Fold key={item.title} open title={item.title}>{item.description}</Fold>)}
            <Fold title="Creator's original and your version">
                <T style={{ lineHeight: 24 }}>
                    Creator's original: full content, tips, costs and recommendations from someone who lived the trip.
                    {'\n'}Your version: add your documents, changes, bookings, expenses and personal checklist.
                </T>
                <Small>The original itinerary stays untouched. Any changes you make are saved only to your own version.</Small>
            </Fold>
            <Actions>
                <Btn soft label="See how it works" onPress={() => { haptics.light(); setShowSteps(true); }} />
            </Actions>
            <Dialog visible={showSteps} onClose={() => setShowSteps(false)}>
                <DialogTitle>How does it work after purchase?</DialogTitle>
                {STEPS.map((step, index) => (
                    <P key={step.title}>
                        <T style={{ fontWeight: '600' }}>{index + 1}. {step.title}</T>{'\n'}{step.description}
                    </P>
                ))}
                <Small>Your version is private. Changes are saved only for you.</Small>
                <Actions><Btn label="Got it" onPress={() => setShowSteps(false)} /></Actions>
            </Dialog>
        </>
    );
};
