import React, { useState } from 'react';
import { useNavigate, useLocation, Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Box, Mail, Lock, Eye, EyeOff, AlertCircle, Loader2, ShieldCheck } from 'lucide-react';

export default function LoginPage() {
    const { login, isAuthenticated, isLoading } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    // Data Form
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);

    // Status UI
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');
    const [validationErrors, setValidationErrors] = useState({});

    // Jika sudah login, langsung alihkan ke halaman admin
    const fromPath = location.state?.from?.pathname || '/admin';
    if (!isLoading && isAuthenticated) {
        return <Navigate to={fromPath} replace />;
    }

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErrorMessage('');
        setValidationErrors({});

        // Validasi input sisi klien sederhana
        const errors = {};
        if (!email.trim()) {
            errors.email = 'Alamat email wajib diisi.';
        }
        if (!password) {
            errors.password = 'Kata sandi wajib diisi.';
        }

        if (Object.keys(errors).length > 0) {
            setValidationErrors(errors);
            return;
        }

        setIsSubmitting(true);

        try {
            await login(email.trim(), password);
            // Login sukses, navigasi ke tujuan
            navigate(fromPath, { replace: true });
        } catch (error) {
            if (error.response) {
                const status = error.response.status;
                const data = error.response.data;

                if (status === 401) {
                    setErrorMessage(data?.message || 'Email atau kata sandi yang Anda masukkan salah.');
                } else if (status === 403) {
                    setErrorMessage(data?.message || 'Akun Anda berstatus nonaktif. Silakan hubungi Administrator.');
                } else if (status === 422) {
                    setErrorMessage(data?.message || 'Validasi formulir gagal. Periksa kembali input Anda.');
                    if (data?.errors) {
                        setValidationErrors(data.errors);
                    }
                } else if (status === 429) {
                    setErrorMessage('Terlalu banyak percobaan login. Batas 5 kali per menit terlampaui. Silakan tunggu 1 menit.');
                } else if (status >= 500) {
                    setErrorMessage('Terjadi gangguan pada server backend. Silakan coba beberapa saat lagi.');
                } else {
                    setErrorMessage(data?.message || 'Gagal melakukan login. Terjadi kesalahan pada sistem.');
                }
            } else if (error.request) {
                // Network error: Backend tidak dapat dihubungi
                setErrorMessage('Gagal menghubungi server backend. Pastikan server backend Laravel aktif.');
            } else {
                setErrorMessage('Terjadi kesalahan internal pada aplikasi.');
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
            <div className="max-w-md w-full">
                {/* Header Logo & Identitas */}
                <div className="text-center mb-8">
                    <div className="w-16 h-16 bg-blue-600 text-white rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-blue-500/25">
                        <Box className="w-8 h-8" />
                    </div>
                    <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                        Inventaris Aset HO
                    </h1>
                    <p className="text-sm text-slate-500 mt-1">
                        Sistem Informasi Manajemen Aset Head Office
                    </p>
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-blue-50 text-blue-700 border border-blue-200/80 rounded-full text-xs font-medium mt-3">
                        <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                        <span>Portal Khusus Administrator IT</span>
                    </div>
                </div>

                {/* Card Formulir Login */}
                <div className="bg-white rounded-2xl shadow-xl border border-slate-200/80 p-8">
                    <h2 className="text-lg font-semibold text-slate-800 mb-6 text-center">
                        Masuk ke Akun Anda
                    </h2>

                    {/* Alert Pesan Kesalahan */}
                    {errorMessage && (
                        <div className="mb-6 p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl flex items-start gap-3 text-sm">
                            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                            <div className="leading-snug">{errorMessage}</div>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                        {/* Input Email */}
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1.5" htmlFor="email">
                                Alamat Email
                            </label>
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                                    <Mail className="w-4 h-4" />
                                </div>
                                <input
                                    id="email"
                                    type="email"
                                    autoComplete="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    disabled={isSubmitting}
                                    placeholder="admin@perusahaan.co.id"
                                    className={`w-full pl-10 pr-4 py-2.5 bg-slate-50 border rounded-xl text-slate-900 text-sm focus:bg-white focus:outline-none focus:ring-2 transition ${
                                        validationErrors.email 
                                            ? 'border-rose-300 focus:ring-rose-500/20 focus:border-rose-500' 
                                            : 'border-slate-200 focus:ring-blue-500/20 focus:border-blue-600'
                                    }`}
                                />
                            </div>
                            {validationErrors.email && (
                                <p className="mt-1 text-xs text-rose-600 font-medium">
                                    {Array.isArray(validationErrors.email) ? validationErrors.email[0] : validationErrors.email}
                                </p>
                            )}
                        </div>

                        {/* Input Password */}
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1.5" htmlFor="password">
                                Kata Sandi
                            </label>
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                                    <Lock className="w-4 h-4" />
                                </div>
                                <input
                                    id="password"
                                    type={showPassword ? 'text' : 'password'}
                                    autoComplete="current-password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    disabled={isSubmitting}
                                    placeholder="••••••••"
                                    className={`w-full pl-10 pr-11 py-2.5 bg-slate-50 border rounded-xl text-slate-900 text-sm focus:bg-white focus:outline-none focus:ring-2 transition ${
                                        validationErrors.password 
                                            ? 'border-rose-300 focus:ring-rose-500/20 focus:border-rose-500' 
                                            : 'border-slate-200 focus:ring-blue-500/20 focus:border-blue-600'
                                    }`}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 transition"
                                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                                >
                                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                            </div>
                            {validationErrors.password && (
                                <p className="mt-1 text-xs text-rose-600 font-medium">
                                    {Array.isArray(validationErrors.password) ? validationErrors.password[0] : validationErrors.password}
                                </p>
                            )}
                        </div>

                        {/* Tombol Submit Login */}
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm rounded-xl shadow-md shadow-blue-500/20 focus:outline-none focus:ring-2 focus:ring-blue-500/40 transition disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-2"
                        >
                            {isSubmitting ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    <span>Memverifikasi kredensial...</span>
                                </>
                            ) : (
                                <span>Masuk ke Dashboard</span>
                            )}
                        </button>
                    </form>
                </div>

                {/* Footer Informasi Sistem */}
                <div className="text-center mt-6 text-xs text-slate-500">
                    <p>Sesi autentikasi dilindungi Laravel Sanctum (Masa berlaku 8 jam).</p>
                    <p className="mt-1">© 2026 Head Office — Hak Akses Khusus Administrator IT.</p>
                </div>
            </div>
        </div>
    );
}
