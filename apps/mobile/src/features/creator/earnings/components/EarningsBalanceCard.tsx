import React from 'react';
import { Box, Small, H3, Btn, P } from '../../../../components/v6';
import { formatBaseCurrency } from '../utils';

interface Props {
    availableBalance: number;
    onManagePayouts: () => void;
}

export function EarningsBalanceCard({ availableBalance, onManagePayouts }: Props) {
    return (
        <Box>
            <Small>Available balance</Small>
            <H3 first>{formatBaseCurrency(availableBalance)}</H3>
            <P>
                Released earnings (after the 7-day refund window), sent to your bank automatically once payouts are set
                up
            </P>
            <Btn label="Manage payouts" onPress={onManagePayouts} />
        </Box>
    );
}
