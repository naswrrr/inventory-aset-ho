import React from 'react';
import { LogOut, Loader2 } from 'lucide-react';

// Dialog konfirmasi sebelum admin keluar dari akun (sesuai BPMN Logout revisi)
export default function LogoutModal({ isOpen, isLoggingOut, onConfirm, onCancel }) {
    if (!isOpen) return null;

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[1px]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="logout-modal-title"
        >
            <div className="bg-white rounded-2xl shadow-xl border border-[#EAE6E1] max-w-sm w-full p-7 text-center">
                {/* Ikon keluar berwarna oranye lembut */}
                <div className="w-12 h-12 rounded-2xl bg-[#FFF1E6] text-[#C2410C] flex items-center justify-center mx-auto mb-4">
                    <LogOut className="w-5 h-5" />
                </div>

                <h3 id="logout-modal-title" className="text-lg font-bold text-[#1C1714] mb-2">
                    Keluar dari akun?
                </h3>

                <p className="text-sm text-[#78716C] leading-relaxed mb-6">
                    Sesi login kamu akan dihapus dan kamu akan kembali ke halaman login.
                </p>

                <div className="space-y-2.5">
                    <button
                        type="button"
                        onClick={onConfirm}
                        disabled={isLoggingOut}
                        className="w-full py-2.5 px-4 rounded-xl bg-[#C2410C] hover:bg-[#9A3412] text-white text-sm font-semibold transition disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
                    >
                        {isLoggingOut && <Loader2 className="w-4 h-4 animate-spin" />}
                        <span>Ya, Keluar</span>
                    </button>

                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={isLoggingOut}
                        className="w-full py-2.5 px-4 rounded-xl border border-[#E7E2DC] bg-white hover:bg-[#FAF8F6] text-[#1C1714] text-sm font-semibold transition disabled:opacity-60 cursor-pointer"
                    >
                        Batal
                    </button>
                </div>
            </div>
        </div>
    );
}
