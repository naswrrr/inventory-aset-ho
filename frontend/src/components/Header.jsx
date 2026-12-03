import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Menu, Search, Bell } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export default function Header({ onOpenMobileMenu }) {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [searchQuery, setSearchQuery] = useState('');

    // Mengambil inisial pertama dari nama user untuk avatar bulat
    const userInitial = user?.name ? user.name.trim().charAt(0).toUpperCase() : 'A';

    // Tekan Enter pada kotak pencarian global -> buka halaman Data Aset dengan filter pencarian
    const handleGlobalSearch = (e) => {
        e.preventDefault();
        const trimmed = searchQuery.trim();
        if (trimmed) {
            navigate(`/admin/assets?search=${encodeURIComponent(trimmed)}`);
        } else {
            navigate('/admin/assets');
        }
    };

    return (
        <header className="h-16 bg-white border-b border-[#EAE6E1] sticky top-0 z-30 shrink-0">
            <div className="h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
                {/* Kiri: tombol menu HP + pencarian cepat aset */}
                <div className="flex items-center gap-3 flex-1">
                    <button
                        type="button"
                        onClick={onOpenMobileMenu}
                        className="lg:hidden p-2 rounded-xl text-[#57534E] hover:bg-[#FAF8F6] transition"
                        aria-label="Buka Menu"
                    >
                        <Menu className="w-5 h-5" />
                    </button>

                    <form onSubmit={handleGlobalSearch} className="relative w-full max-w-xs sm:max-w-sm">
                        <Search className="w-4 h-4 text-[#A8A29E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Cari aset..."
                            className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#FAF8F6] border border-[#E7E2DC] text-sm text-[#1C1714] placeholder:text-[#A8A29E] focus:bg-white focus:outline-none focus:border-[#C2410C] transition"
                        />
                    </form>
                </div>

                {/* Kanan: ikon bel (tampilan) + avatar dan nama admin dari /api/auth/me */}
                <div className="flex items-center gap-3 shrink-0">
                    <button
                        type="button"
                        className="w-9 h-9 rounded-xl border border-[#E7E2DC] bg-[#FAF8F6] text-[#57534E] flex items-center justify-center hover:bg-[#F3EFEA] transition"
                        aria-label="Notifikasi"
                        title="Notifikasi"
                    >
                        <Bell className="w-4 h-4" />
                    </button>

                    <div className="flex items-center gap-2.5 pl-1">
                        <div className="w-9 h-9 rounded-full bg-[#FDE8D8] text-[#B45309] font-semibold text-sm flex items-center justify-center shrink-0">
                            {userInitial}
                        </div>
                        <span className="hidden sm:inline text-sm font-medium text-[#1C1714] max-w-[160px] truncate">
                            {user?.name || 'Admin'}
                        </span>
                    </div>
                </div>
            </div>
        </header>
    );
}
