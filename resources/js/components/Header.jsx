import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Menu, LogOut, Loader2, User, ShieldCheck } from 'lucide-react';

export default function Header({ onOpenMobileMenu }) {
    const { user, logout } = useAuth();
    const [isLoggingOut, setIsLoggingOut] = useState(false);

    const handleLogout = async () => {
        if (isLoggingOut) return;
        setIsLoggingOut(true);
        try {
            await logout();
        } finally {
            setIsLoggingOut(false);
        }
    };

    return (
        <header className="h-16 bg-white border-b border-slate-200 sticky top-0 z-30 shrink-0">
            <div className="h-full px-4 sm:px-6 flex items-center justify-between gap-4">
                {/* Bagian Kiri: Tombol Menu Mobile & Judul Konteks */}
                <div className="flex items-center gap-3">
                    <button
                        type="button"
                        onClick={onOpenMobileMenu}
                        className="lg:hidden p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition"
                        title="Buka Menu Navigasi"
                        aria-label="Buka Menu Navigasi"
                    >
                        <Menu className="w-5 h-5" />
                    </button>

                    <div>
                        <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight leading-tight">
                            Inventaris Aset HO
                        </h1>
                        <p className="hidden sm:block text-xs text-slate-500 font-medium">
                            Kantor Operasional • Head Office Management
                        </p>
                    </div>
                </div>

                {/* Bagian Kanan: Identitas Profil Admin IT & Tombol Logout */}
                <div className="flex items-center gap-3 sm:gap-4">
                    {/* Kartu Profil Singkat */}
                    <div className="flex items-center gap-3 pl-2 sm:pl-3 py-1 sm:pr-2">
                        <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center font-bold text-sm shrink-0">
                            {user?.name ? (
                                user.name.charAt(0).toUpperCase()
                            ) : (
                                <User className="w-4 h-4 text-blue-600" />
                            )}
                        </div>

                        <div className="hidden sm:block text-left">
                            <div className="flex items-center gap-1.5">
                                <span className="text-sm font-semibold text-slate-800 leading-tight">
                                    {user?.name || 'Administrator IT'}
                                </span>
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-100 text-blue-800">
                                    IT
                                </span>
                            </div>
                            <span className="text-xs text-slate-500 font-medium block truncate max-w-[180px]">
                                {user?.email || 'admin@inventaris.local'}
                            </span>
                        </div>
                    </div>

                    <div className="h-8 w-px bg-slate-200" aria-hidden="true" />

                    {/* Tombol Logout */}
                    <button
                        type="button"
                        onClick={handleLogout}
                        disabled={isLoggingOut}
                        className="inline-flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium text-slate-700 hover:text-rose-700 hover:bg-rose-50 transition border border-transparent hover:border-rose-200 disabled:opacity-50"
                        title="Keluar dari sesi"
                    >
                        {isLoggingOut ? (
                            <Loader2 className="w-4 h-4 animate-spin text-rose-600" />
                        ) : (
                            <LogOut className="w-4 h-4" />
                        )}
                        <span className="hidden md:inline">Keluar</span>
                    </button>
                </div>
            </div>
        </header>
    );
}
