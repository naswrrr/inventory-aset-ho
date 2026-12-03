import React from 'react';
import { mapStatusToUiCondition } from '../utils/assetHelpers';

// Badge warna kondisi fisik aset (Baik = hijau, Perlu Perawatan = oranye, Rusak = merah)
export default function ConditionBadge({ status, conditionLabel }) {
    const label = conditionLabel || mapStatusToUiCondition(status);

    let badgeClass = 'bg-[#DCFCE7] text-[#15803D]';
    if (label === 'Perlu Perawatan') {
        badgeClass = 'bg-[#FFEDD5] text-[#C2410C]';
    } else if (label === 'Rusak') {
        badgeClass = 'bg-[#FEE2E2] text-[#B91C1C]';
    }

    return (
        <span className={`inline-flex items-center px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${badgeClass}`}>
            {label}
        </span>
    );
}
