import React from 'react';
import bklLogoImg from '../assets/bkl-logo.png';

/**
 * Logo resmi PT. Banyan Koalindo Lestari menggunakan gambar logo asli perusahaan
 * yang dipakai seragam di seluruh halaman Login, Dashboard, dan Scan QR.
 */
export default function BklLogo({ variant = 'light', size = 'md' }) {
    const isDark = variant === 'dark';
    const isLarge = size === 'lg';

    return (
        <div className="inline-flex items-center gap-3 select-none">
            <img
                src={bklLogoImg}
                alt="Logo PT. Banyan Koalindo Lestari"
                className={`shrink-0 object-contain rounded-full ${
                    isLarge ? 'w-12 h-12 sm:w-14 sm:h-14' : 'w-10 h-10'
                }`}
            />

            <div className="leading-tight">
                <span
                    className={`font-bold tracking-tight block ${
                        isLarge ? 'text-base sm:text-lg' : 'text-[13px]'
                    } ${isDark ? 'text-white' : 'text-[#1C1714]'}`}
                >
                    PT. Banyan Koalindo Lestari
                </span>
                <span
                    className={`font-medium block mt-0.5 ${
                        isLarge ? 'text-xs' : 'text-[11px]'
                    } ${isDark ? 'text-white/80' : 'text-[#78716C]'}`}
                >
                    Asset Monitor
                </span>
            </div>
        </div>
    );
}
