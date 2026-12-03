import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { QrCode, ArrowLeft, Shield } from 'lucide-react';

export default function PublicScanPlaceholder() {
    const { qrToken } = useParams();

    return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
            <div className="max-w-md w-full bg-white rounded-2xl shadow-xl border border-slate-200/80 p-8 text-center">
                <div className="w-16 h-16 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-indigo-100 shadow-sm">
                    <QrCode className="w-8 h-8" />
                </div>

                <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-xs font-medium mb-3">
                    <Shield className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Akses Publik (Bebas Login)</span>
                </div>

                <h1 className="text-xl font-bold text-slate-800 mb-2">
                    Pemindaian QR Code Aset
                </h1>

                <p className="text-xs text-slate-500 mb-6">
                    Halaman ini dapat diakses oleh publik tanpa memerlukan kredensial login Admin IT.
                </p>

                <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 text-left mb-6">
                    <span className="text-xs font-medium text-slate-400 block mb-1">Parameter QR Token:</span>
                    <code className="text-xs font-mono text-slate-800 break-all bg-white px-2 py-1 rounded border border-slate-200 block">
                        {qrToken || '-'}
                    </code>
                </div>

                <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs text-left mb-6 leading-relaxed">
                    <p className="font-semibold mb-1">Catatan Tahap 6C:</p>
                    <p>Integrasi penuh pemanggilan API <code>GET /api/public/scan/:qr_token</code> dengan tampilan kartu allowlist aset akan diselesaikan pada tahap berikutnya.</p>
                </div>

                <Link
                    to="/login"
                    className="inline-flex items-center gap-2 text-sm text-blue-600 hover:text-blue-800 font-medium transition"
                >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Kembali ke Halaman Login Admin</span>
                </Link>
            </div>
        </div>
    );
}
