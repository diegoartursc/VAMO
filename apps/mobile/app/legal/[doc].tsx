/**
 * VAMO Mobile — Legal documents (Terms, Privacy, Refunds, Creator Terms).
 * Content lives in @vamo/shared/legal so the app and the site show the same text.
 */
import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LEGAL_DOCS, LEGAL_DOC_ORDER, LEGAL_LAST_UPDATED, isLegalDocKey } from '@vamo/shared/legal';
import { Box, H3, Head, LinkRow, P, Page, Small } from '../../src/components/v6';

export default function LegalDocScreen() {
    const router = useRouter();
    const { doc } = useLocalSearchParams<{ doc: string }>();
    const key = isLegalDocKey(doc) ? doc : 'terms';
    const current = LEGAL_DOCS[key];
    const others = LEGAL_DOC_ORDER.filter((k) => k !== key);

    return (
        <Page narrow fallback="/profile">
            <Head title={current.title} eyebrow="Legal information" />
            <Small>{`Last updated ${LEGAL_LAST_UPDATED}`}</Small>
            <P>{current.summary}</P>
            {current.sections.map((section) => (
                <React.Fragment key={section.heading}>
                    <H3>{section.heading}</H3>
                    {section.paragraphs.map((text, index) => <P key={index}>{text}</P>)}
                </React.Fragment>
            ))}
            <Box style={{ marginTop: 32 }}>
                <H3 first>Other legal documents</H3>
                {others.map((k, index) => (
                    <LinkRow
                        key={k}
                        title={LEGAL_DOCS[k].title}
                        last={index === others.length - 1}
                        onPress={() => router.replace({ pathname: '/legal/[doc]', params: { doc: k } })}
                    />
                ))}
            </Box>
        </Page>
    );
}
