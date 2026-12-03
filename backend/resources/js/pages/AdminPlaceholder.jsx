import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Box, LogOut, ShieldCheck, User, Mail, Calendar, CheckCircle, Loader2 } from 'lucide-react';

export default function AdminPlaceholder() {
    const { user, logout } = useAuth();
    const [isLoggingOut, setIsLoggingOut] = useState(false);

    const handleLogout = async () => {
        setIsLoggingOut(true);
        try {
            await logout();
        } finally {
            setIsLoggingOut(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col">
            {/* Navbar Sederhana */}
            <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-blue-600 text-white rounded-xl flex items-center justify-center shadow-sm">
                            <Box className="w-5 h-5" />
                        </div>
                        <div>
                            <span className="font-bold text-slate-900 leading-tight block">Inventaris Aset HO</span>
                            <span className="text-xs text-slate-500 font-medium">Head Office Management System</span>
                        </div>
                    </div>

                    <div className="flex items-center gap-4">
                        <div className="hidden sm:flex items-center gap-2 px-3 py-1 bg-blue-50 border border-blue-200 text-blue-700 rounded-full text-xs font-medium">
                            <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                            <span>Administrator IT</span>
                        </div>

                        <button
                            onClick={handleLogout}
                            disabled={isLoggingOut}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-700 rounded-lg text-sm font-medium transition disabled:opacity-50"
                        >
                            {isLoggingOut ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                                <LogOut className="w-4 h-4" />
                            )}
                            <span>Keluar</span>
                        </button>
                    </div>
                </div>
            </header>

            {/* Konten Halaman Terproteksi */}
            <main className="flex-1 max-w-4xl w-full mx-auto p-4 sm:p-6 lg:p-8 flex items-center justify-center">
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-lg p-8 w-full text-center">
                    <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-emerald-100">
                        <CheckCircle className="w-8 h-8" />
                    </div>

                    <h1 className="text-2xl font-bold text-slate-900 mb-2">
                        Autentikasi Admin IT Berhasil
                    </h1>
                    <p className="text-slate-600 text-sm max-w-md mx-auto mb-6">
                        Anda telah berhasil masuk ke sesi terproteksi dengan token Laravel Sanctum.
                    </p>

                    {/* Kartu Profil Terverifikasi */}
                    <div className="bg-slate-50 rounded-xl p-5 border border-slate-200 text-left max-w-md mx-auto space-y-3 mb-8">
                        <div className="flex items-center gap-3">
                            <User className="w-4 h-4 text-slate-400 shrink-0" />
                            <div>
                                <span className="text-xs text-slate-500 block">Nama Administrator</span>
                                <span className="text-sm font-semibold text-slate-800">{user?.name || '-'}</span>
                            </div>
                        </div>

                        <div className="flex items-center gap-3">
                            <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                            <div>
                                <span className="text-xs text-slate-500 block">Alamat Email</span>
                                <span className="text-sm font-semibold text-slate-800">{user?.email || '-'}</span>
                            </div>
                        </div>

                        <div className="flex items-center gap-3">
                            <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                            <div>
                                <span className="text-xs text-slate-500 block">Status Akun</span>
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-emerald-100 text-emerald-800">
                                    Aktif (Admin IT)
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="p-4 bg-blue-50 border border-blue-200/60 rounded-xl text-blue-800 text-xs text-left max-w-md mx-auto leading-relaxed">
                        <p className="font-semibold mb-1">Catatan Tahap 6C:</p>
                        <p>Halaman ini merupakan placeholder terproteksi. Dashboard utama dan modul CRUD (Kategori, Lokasi, PIC, Aset, dan Galeri Foto) akan diintegrasikan pada tahap berikutnya.</p>
                    </div>
                </div>
            </main>
        </div>
    );
}
