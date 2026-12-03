import React from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutGrid, Box, ScanLine, LogOut, X } from 'lucide-react';
import BklLogo from './BklLogo';

// Daftar menu utama di sidebar Admin (sesuai tampilan UI)
const navItems = [
    {
        name: 'Dashboard',
        path: '/admin',
        icon: LayoutGrid,
        end: true,
    },
    {
        name: 'Data Aset',
        path: '/admin/assets',
        icon: Box,
        end: false,
    },
    {
        name: 'Scan QR',
        path: '/admin/scan',
        icon: ScanLine,
        end: false,
    },
];

export default function Sidebar({ isMobileOpen, onCloseMobile, onRequestLogout }) {
    return (
        <>
            {/* Lapisan gelap di belakang sidebar saat terbuka di layar HP */}
            {isMobileOpen && (
                <div
                    onClick={onCloseMobile}
                    className="fixed inset-0 bg-black/50 z-40 lg:hidden"
                    aria-hidden="true"
                />
            )}

            <aside
                className={`
                    fixed lg:static inset-y-0 left-0 z-50 w-64 shrink-0
                    bg-[#3A3A3A] text-white flex flex-col justify-between
                    transition-transform duration-200 ease-in-out
                    ${isMobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
                `}
            >
                <div>
                    {/* Logo PT. Banyan Koalindo Lestari di bagian atas sidebar */}
                    <div className="min-h-[72px] py-4 px-4 flex items-center justify-between gap-2 border-b border-white/20">
                        <BklLogo variant="dark" size="md" />
                        <button
                            type="button"
                            onClick={onCloseMobile}
                            className="lg:hidden p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15"
                            aria-label="Tutup Menu"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    {/* Menu Navigasi */}
                    <nav className="px-3 mt-4 space-y-1.5">
                        {navItems.map((item) => {
                            const Icon = item.icon;
                            return (
                                <NavLink
                                    key={item.path}
                                    to={item.path}
                                    end={item.end}
                                    onClick={() => {
                                        if (isMobileOpen) onCloseMobile();
                                    }}
                                    className={({ isActive }) =>
                                        `flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                                            isActive
                                                ? 'bg-[#F05D24] text-white font-semibold shadow-sm'
                                                : 'text-white/90 hover:text-white hover:bg-white/15'
                                        }`
                                    }
                                >
                                    <Icon className="w-4 h-4 shrink-0" />
                                    <span>{item.name}</span>
                                </NavLink>
                            );
                        })}
                    </nav>
                </div>

                {/* Tombol Logout di bagian bawah sidebar */}
                <div className="p-3 border-t border-white/20">
                    <button
                        type="button"
                        onClick={() => {
                            if (isMobileOpen) onCloseMobile();
                            onRequestLogout();
                        }}
                        className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-white/90 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
                    >
                        <LogOut className="w-4 h-4 shrink-0" />
                        <span>Logout</span>
                    </button>
                </div>
            </aside>
        </>
    );
}
