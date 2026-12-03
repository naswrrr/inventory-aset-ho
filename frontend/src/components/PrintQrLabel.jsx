import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { buildQrScanUrl } from '../utils/assetHelpers';

// Komponen label stiker QR yang hanya terlihat saat mencetak (window.print)
export default function PrintQrLabel({ qrToken, assetName, assetCode }) {
    if (!qrToken) return null;
    const qrUrl = buildQrScanUrl(qrToken);

    return (
        <div className="hidden print-qr-only">
            <div className="border-2 border-[#1C1714] rounded-2xl p-6 text-center bg-white max-w-xs w-full mx-auto">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#C2410C] mb-1">
                    BKL Asset Monitor
                </p>
                <div className="flex justify-center my-3">
                    <QRCodeSVG value={qrUrl} size={180} level="M" includeMargin />
                </div>
                <p className="text-base font-bold text-[#1C1714] leading-snug">
                    {assetName || '-'}
                </p>
                <p className="text-sm font-mono font-semibold text-[#57534E] mt-1">
                    {assetCode || '-'}
                </p>
            </div>
        </div>
    );
}
