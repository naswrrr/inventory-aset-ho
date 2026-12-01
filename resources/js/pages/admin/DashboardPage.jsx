import React from 'react';
import { useAuth } from '../../contexts/AuthContext';
import {
    FolderTree,
    MapPin,
    Users,
    Package,
    ShieldCheck,
    QrCode,
    Clock,
    ArrowRight,
    Server,
    Info
} from 'lucide-react';
import { Link } from 'react-router-dom';

export default function DashboardPage() {
    const { user } = useAuth();

    // Kartu Ringkasan Data Master & Aset
    // PENTING: Sesuai ketentuan, angka statistik tidak dipalsukan. Tanda '-' ditampilkan
    // hingga integrasi endpoint analitik/hitung data diaktifkan pada Tahap 6E dan 6F.
    const summaryCards = [
        {
            title: 'Kategori Aset',
            count: '-',
            statusText: 'Integrasi API pada Tahap 6E',
            icon: FolderTree,
            color: 'bg-emerald-500',
            lightBg: 'bg-emerald-50',
            textColor: 'text-emerald-700',
            link: '/admin/categories',
        },
        {
            title: 'Lokasi Penempatan',
            count: '-',
            statusText: 'Integrasi API pada Tahap 6E',
            icon: MapPin,
            color: 'bg-sky-500',
            lightBg: 'bg-sky-50',
            textColor: 'text-sky-700',
            link: '/admin/locations',
        },
        {
            title: 'PIC / Penanggung Jawab',
            count: '-',
            statusText: 'Integrasi API pada Tahap 6E',
            icon: Users,
            color: 'bg-indigo-500',
            lightBg: 'bg-indigo-50',
            textColor: 'text-indigo-700',
            link: '/admin/persons',
        },
        {
            title: 'Aset Terdaftar',
            count: '-',
            statusText: 'Integrasi API pada Tahap 6F',
            icon: Package,
            color: 'bg-amber-500',
            lightBg: 'bg-amber-50',
            textColor: 'text-amber-700',
            link: '/admin/assets',
        },
    ];

    return (
        <div className="space-y-6">
            {/* Banner Selamat Datang */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2 mb-1">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Administrator IT
                        </span>
                        <span className="text-xs text-slate-400 font-medium">Head Office System</span>
                    </div>
                    <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                        Selamat Datang, {user?.name || 'Administrator IT'}
                    </h2>
                    <p className="text-slate-500 text-sm mt-1 max-w-2xl">
                        Portal manajemen inventaris aset kantor operasional. Pantau, catat, dan telusuri
                        seluruh pergerakan aset perangkat keras dan fasilitas kantor dengan tertib.
                    </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    <Link
                        to="/scan/sample-qr-token"
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-sm font-medium transition"
                    >
                        <QrCode className="w-4 h-4 text-blue-600" />
                        <span>Simulasi Scan QR Publik</span>
                    </Link>
                </div>
            </div>

            {/* Grid Kartu Ringkasan (Summary Cards) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
                {summaryCards.map((card) => {
                    const Icon = card.icon;
                    return (
                        <div
                            key={card.title}
                            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:border-slate-300 transition-all flex flex-col justify-between"
                        >
                            <div className="flex items-center justify-between mb-4">
                                <span className="text-sm font-semibold text-slate-600">
                                    {card.title}
                                </span>
                                <div className={`w-10 h-10 rounded-xl ${card.lightBg} ${card.textColor} flex items-center justify-center`}>
                                    <Icon className="w-5 h-5" />
                                </div>
                            </div>

                            <div>
                                <div className="text-3xl font-extrabold text-slate-900 tracking-tight">
                                    {card.count}
                                </div>
                                <div className="flex items-center gap-1.5 mt-2 text-xs text-slate-400 font-medium">
                                    <Clock className="w-3.5 h-3.5" />
                                    <span>{card.statusText}</span>
                                </div>
                            </div>

                            <div className="mt-4 pt-3 border-t border-slate-100">
                                <Link
                                    to={card.link}
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 transition"
                                >
                                    <span>Kelola Modul</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                </Link>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Bagian Status Sistem & Aktivitas Terbaru */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Kolom Kiri (2 Span): Aktivitas Terbaru (Placeholder Informatif) */}
                <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col">
                    <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-6">
                        <div>
                            <h3 className="font-bold text-slate-900 text-base">Aktivitas Terakhir Aset</h3>
                            <p className="text-xs text-slate-500 mt-0.5">Catatan mutasi status, lokasi, dan penanggung jawab</p>
                        </div>
                        <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
                            Live Log
                        </span>
                    </div>

                    <div className="flex-1 flex flex-col items-center justify-center py-10 text-center px-4">
                        <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
                            <Clock className="w-6 h-6" />
                        </div>
                        <h4 className="text-sm font-semibold text-slate-700 mb-1">
                            Belum Ada Aktivitas Riwayat Tercatat
                        </h4>
                        <p className="text-xs text-slate-500 max-w-md">
                            Daftar log perubahan kondisi, perbaikan, mutasi lokasi, dan alih penanggung jawab aset
                            akan terisi secara otomatis setelah modul manajemen aset dihubungkan pada Tahap 6F.
                        </p>
                    </div>
                </div>

                {/* Kolom Kanan (1 Span): Informasi Sistem Operasional */}
                <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
                    <div>
                        <h3 className="font-bold text-slate-900 text-base">Status Sistem Operasional</h3>
                        <p className="text-xs text-slate-500 mt-0.5">Informasi lingkungan runtime aplikasi</p>
                    </div>

                    <div className="space-y-3">
                        <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                            <span className="text-slate-600 font-medium flex items-center gap-2">
                                <Server className="w-4 h-4 text-slate-400" />
                                Backend Engine
                            </span>
                            <span className="font-semibold text-slate-800">Laravel 13 API</span>
                        </div>

                        <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                            <span className="text-slate-600 font-medium flex items-center gap-2">
                                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                                Protokol Autentikasi
                            </span>
                            <span className="font-semibold text-emerald-700">Sanctum Bearer Token</span>
                        </div>

                        <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                            <span className="text-slate-600 font-medium flex items-center gap-2">
                                <QrCode className="w-4 h-4 text-blue-500" />
                                Akses Publik QR
                            </span>
                            <span className="font-semibold text-blue-700">Aktif (/scan/:qrToken)</span>
                        </div>
                    </div>

                    <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-100">
                        <div className="flex items-start gap-3">
                            <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                            <div className="text-xs text-blue-900 leading-relaxed">
                                <strong className="font-semibold block mb-0.5">Tahapan Pengembangan:</strong>
                                Anda berada di antarmuka <strong>Tahap 6D (Layout & Navigasi Admin)</strong>. Modul master data Kategori, Lokasi, dan PIC akan diintegrasikan pada <strong>Tahap 6E</strong>.
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
