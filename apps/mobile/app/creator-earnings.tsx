import { useRouter } from 'expo-router';
import { useAuth } from '../src/contexts/AuthContext';
import { Page, Blank, Loading } from '../src/components/v6';
import { Studio } from '../src/components/v6/Studio';
import React, { useState } from 'react';
import EarningsScreen from '../src/features/creator/earnings/EarningsScreen';
import { nativeReturnUrlFromWeb } from '../src/utils/nativeAppReturn';
import { ReturnToAppScreen } from '../src/components/common/ReturnToAppScreen';

export default function CreatorEarningsRoute() {
    // Cadastro de recebimentos começou no app Android/iOS: o site só devolve a
    // pessoa para o app (ver utils/nativeAppReturn).
    const [appUrl] = useState(nativeReturnUrlFromWeb);
    const { isAuthenticated, isLoading } = useAuth();
    const router = useRouter();
    if (appUrl) return <ReturnToAppScreen appUrl={appUrl} />;
    if (isLoading)
        return (
            <Page>
                <Loading label="Loading earnings…" />
            </Page>
        );
    if (!isAuthenticated)
        return (
            <Page>
                <Blank
                    icon="LockKeyhole"
                    title="Sign in to see your earnings"
                    text="Check your available balance, transactions and payouts."
                    action="Sign in"
                    onPress={() => router.push({ pathname: '/login', params: { next: '/creator-earnings' } })}
                />
            </Page>
        );
    return (
        <Studio>
            <EarningsScreen />
        </Studio>
    );
}
