import React from 'react';
import { Blank } from '../../../components/v6';
export function CreatorEmptyState({
    icon,
    title,
    text,
    ctaLabel,
    ctaIcon,
    onCta,
    compact,
}: {
    icon: string;
    title: string;
    text: string;
    ctaLabel?: string;
    ctaIcon?: string;
    onCta?: () => void;
    /** Versão menos alta, para usar dentro de seções/listas. */
    compact?: boolean;
}) {
    return (
        <Blank
            icon={icon.includes('lock') ? 'LockKeyhole' : icon.includes('star') ? 'Star' : 'BookOpen'}
            title={title}
            text={text}
            action={onCta ? ctaLabel : undefined}
            onPress={onCta}
        />
    );
}
