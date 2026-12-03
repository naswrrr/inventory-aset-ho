import React from 'react';
import { History, Clock, FileSpreadsheet, ShieldAlert } from 'lucide-react';

export default function AssetHistoriesPage() {
    return (
        <div className="space-y-6">
            {/* Header Halaman */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2 mb-1">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-800">
                            <History className="w-3.5 h-3.5" />
                            Audit Trail
                        </span>
                        <span className="text-xs text-slate-400 font-medium">Inventaris Aset HO</span>
                    </div>
                    <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                        Riwayat & Log Perubahan Aset
                    </h2>
                    <p className="text-slate-500 text-sm mt-1">
                        Rekam jejak mutasi lokasi, penanggung jawab, serta pemeliharaan aset kantor secara terperinci.
                    </p>
                </div>
            </div>

            {/* Kontainer Placeholder Informatif */}
            <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs text-center flex flex-col items-center justify-center py-16">
                <div className="w-16 h-16 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center mb-4 shadow-xs">
                    <History className="w-8 h-8" />
                </div>
                <h3 className="text-base font-bold text-slate-900 mb-2">
                    Modul Riwayat Aset Siap Diintegrasikan
                </h3>
                <p className="text-slate-500 text-sm max-w-lg mb-6 leading-relaxed">
                    Halaman ini merupakan placeholder navigasi admin pada <strong>Tahap 6D</strong>.
                    Pencatatan kronologis otomatis per aset melalui endpoint
                    <code className="mx-1 px-2 py-0.5 bg-slate-100 rounded text-xs font-mono text-slate-700">/api/assets/&#123;id&#125;/histories</code>
                    akan diintegrasikan bersama alur manajemen mutasi aset pada <strong>Tahap 6F</strong>.
                </p>

                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                    <Clock className="w-4 h-4 text-purple-600" />
                    <span>Jadwal Implementasi: <strong>Tahap 6F (Integrasi Modul Aset & Riwayat)</strong></span>
                </div>
            </div>
        </div>
    );
}
