import React from 'react';

// Ilustrasi laptop abu-abu saat aset belum memiliki foto utama dari backend
export default function AssetLaptopIllustration({ className = 'w-full h-full' }) {
    return (
        <div className={`bg-[#E7E5E2] rounded-xl flex items-center justify-center p-4 ${className}`}>
            <svg viewBox="0 0 160 120" className="w-4/5 h-4/5" fill="none" aria-hidden="true">
                {/* Layar laptop */}
                <rect x="26" y="18" width="108" height="68" rx="6" fill="#2D2B2A" />
                <rect x="31" y="23" width="98" height="58" rx="3" fill="#1F1E1D" />
                {/* Alas / keyboard laptop */}
                <path d="M16 90H144L150 98C150.8 99.1 150 101 148.5 101H11.5C10 101 9.2 99.1 10 98L16 90Z" fill="#B8B5B0" />
                <rect x="64" y="92" width="32" height="3" rx="1.5" fill="#9A9691" />
            </svg>
        </div>
    );
}
