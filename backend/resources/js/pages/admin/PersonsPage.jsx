import React from 'react';
import { Users, Plus, Clock, UserCheck } from 'lucide-react';

export default function PersonsPage() {
    return (
        <div className="space-y-6">
            {/* Header Halaman */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2 mb-1">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-100 text-indigo-800">
                            <Users className="w-3.5 h-3.5" />
                            Master Data
                        </span>
                        <span className="text-xs text-slate-400 font-medium">Inventaris Aset HO</span>
                    </div>
                    <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                        Data PIC (Person In Charge)
                    </h2>
                    <p className="text-slate-500 text-sm mt-1">
                        Daftar karyawan dan penanggung jawab operasional yang memegang atau menggunakan aset kantor.
                    </p>
                </div>

                <div className="shrink-0">
                    <button
                        type="button"
                        disabled
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 text-slate-400 text-sm font-semibold cursor-not-allowed border border-slate-200"
                        title="Modul CRUD akan diaktifkan pada Tahap 6E"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Tambah PIC</span>
                    </button>
                </div>
            </div>

            {/* Kontainer Placeholder Informatif */}
            <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs text-center flex flex-col items-center justify-center py-16">
                <div className="w-16 h-16 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4 shadow-xs">
                    <UserCheck className="w-8 h-8" />
                </div>
                <h3 className="text-base font-bold text-slate-900 mb-2">
                    Modul Data PIC Siap Diintegrasikan
                </h3>
                <p className="text-slate-500 text-sm max-w-lg mb-6 leading-relaxed">
                    Halaman ini merupakan placeholder navigasi admin pada <strong>Tahap 6D</strong>.
                    Tabel daftar PIC, divisi/jabatan, formulir validasi, serta integrasi endpoint backend
                    <code className="mx-1 px-2 py-0.5 bg-slate-100 rounded text-xs font-mono text-slate-700">/api/persons</code>
                    akan diimplementasikan secara komprehensif pada <strong>Tahap 6E</strong>.
                </p>

                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                    <Clock className="w-4 h-4 text-indigo-600" />
                    <span>Jadwal Implementasi CRUD: <strong>Tahap 6E (Integrasi Master Data)</strong></span>
                </div>
            </div>
        </div>
    );
}
