import React from 'react';
import { Box, Small, T, DISPLAY } from '../../../../components/v6';
import type { IconName } from '../../../../components/common/Icons';
interface Props {
    icon: IconName;
    iconColor?: string;
    iconBg?: string;
    label: string;
    value: string;
    subtext?: string;
}

export function EarningsMetricCard({ label, value, subtext }: Props) {
    return (
        <Box style={{ flex: 1, minWidth: '46%', padding: 16 }}>
            <T style={{ fontFamily: DISPLAY, fontSize: 29, lineHeight: 34 }}>{value}</T>
            <T>{label}</T>
            {subtext && <Small>{subtext}</Small>}
        </Box>
    );
}
