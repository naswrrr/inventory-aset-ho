import React, { useState, useEffect } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, CheckCircle2, AlertCircle, Loader2, ScanLine, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import BklLogo from '../components/BklLogo';
import coalBg from '../assets/coal-bg.jpg';

export default function LoginPage() {
    const { login, isAuthenticated, isLoading } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [rememberMe, setRememberMe] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');
    const [fieldErrors, setFieldErrors] = useState({});
    const [showForgotModal, setShowForgotModal] = useState(false);

    const [showLogoutNotice, setShowLogoutNotice] = useState(() => {
        if (location.state?.loggedOut) return true;
        try {
            return sessionStorage.getItem('bkl_logged_out') === '1';
        } catch {
            return false;
        }
    });
    const fromPath = location.state?.from?.pathname || '/admin';

    // Bersihkan penanda logout sekali pakai setelah halaman login tampil
    useEffect(() => {
        try {
            sessionStorage.removeItem('bkl_logged_out');
        } catch {
            // Abaikan jika sessionStorage tidak tersedia
        }
    }, []);

    if (!isLoading && isAuthenticated) {
        return <Navigate to={fromPath} replace />;
    }

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErrorMessage('');
        setFieldErrors({});

        const errors = {};
        if (!email.trim()) {
            errors.email = 'Email wajib diisi.';
        }
        if (!password) {
            errors.password = 'Password wajib diisi.';
        }

        if (Object.keys(errors).length > 0) {
            setFieldErrors(errors);
            return;
        }

        setIsSubmitting(true);

        try {
            await login(email.trim(), password, rememberMe);
            navigate(fromPath, { replace: true });
        } catch (err) {
            if (err.response) {
                const { status, data } = err.response;

                if (status === 401) {
                    setErrorMessage('Email/Password salah');
                } else if (status === 403) {
                    setErrorMessage(data?.message || 'Akun Anda berstatus nonaktif. Hubungi Administrator IT.');
                } else if (status === 422) {
                    if (data?.errors) {
                        const mapped = {};
                        Object.entries(data.errors).forEach(([key, msgs]) => {
                            mapped[key] = Array.isArray(msgs) ? msgs[0] : msgs;
                        });
                        setFieldErrors(mapped);
                    }
                    setErrorMessage(data?.message || 'Periksa kembali email dan password.');
                } else if (status === 429) {
                    setErrorMessage('Terlalu banyak percobaan login. Coba lagi sebentar lagi.');
                } else {
                    setErrorMessage(data?.message || 'Terjadi gangguan pada server.');
                }
            } else if (err.request) {
                setErrorMessage('Tidak dapat terhubung ke server');
            } else {
                setErrorMessage('Terjadi kesalahan pada aplikasi.');
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div
            className="min-h-screen relative flex flex-col bg-[#0D0E10] bg-cover bg-center bg-no-repeat"
            style={{ backgroundImage: `url(${coalBg})` }}
        >
            {/* Lapisan gelap di atas foto batu bara agar teks dan kartu login terbaca jelas */}
            <div className="absolute inset-0 bg-black/45" aria-hidden="true" />

            {/* Pojok kiri atas: Logo PT. Banyan Koalindo Lestari */}
            <header className="relative z-10 px-6 sm:px-10 pt-5 sm:pt-7">
                <BklLogo variant="dark" size="lg" />
            </header>

            {/* Kartu Login Kaca Gelap di tengah layar */}
            <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-8">
                <div className="w-full max-w-[390px] rounded-3xl bg-[#16171A]/88 backdrop-blur-md border border-white/10 shadow-2xl p-7 sm:p-8 text-white">
                    {/* Banner hijau sukses logout */}
                    {showLogoutNotice && !errorMessage && (
                        <div className="mb-5 px-3.5 py-2.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-medium flex items-center justify-between gap-2 shadow-sm">
                            <div className="flex items-center gap-2">
                                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                                <span>Kamu berhasil keluar. Sesi login sudah dihapus.</span>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowLogoutNotice(false)}
                                className="p-0.5 rounded-md text-emerald-300/80 hover:text-white hover:bg-white/10 transition cursor-pointer shrink-0"
                                aria-label="Tutup notifikasi"
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    )}

                    {/* Judul & subjudul */}
                    <h1 className="text-2xl font-bold tracking-tight text-white">
                        Masuk Admin
                    </h1>
                    <p className="text-xs sm:text-sm text-white/60 mt-1 mb-6">
                        Khusus admin untuk mengelola seluruh data aset.
                    </p>

                    {/* Pesan error login */}
                    {errorMessage && (
                        <div className="mb-5 px-3.5 py-2.5 rounded-xl bg-red-500/15 border border-red-400/30 text-red-200 text-xs font-medium flex items-start gap-2">
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
                            <span>{errorMessage}</span>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                        {/* Kolom Email bergaya garis bawah */}
                        <div>
                            <label htmlFor="email" className="block text-xs font-medium text-white/85 mb-1">
                                Email
                            </label>
                            <input
                                id="email"
                                type="email"
                                autoComplete="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                disabled={isSubmitting}
                                placeholder="nama@perusahaan.com"
                                className={`w-full py-2 bg-transparent border-b text-sm text-white placeholder:text-white/35 focus:outline-none transition ${
                                    fieldErrors.email
                                        ? 'border-red-400 focus:border-red-400'
                                        : 'border-white/20 focus:border-[#3B82F6]'
                                }`}
                            />
                            {fieldErrors.email && (
                                <p className="mt-1 text-xs text-red-300 font-medium">{fieldErrors.email}</p>
                            )}
                        </div>

                        {/* Kolom Password bergaya garis bawah + ikon lihat */}
                        <div>
                            <label htmlFor="password" className="block text-xs font-medium text-white/85 mb-1">
                                Password
                            </label>
                            <div className="relative">
                                <input
                                    id="password"
                                    type={showPassword ? 'text' : 'password'}
                                    autoComplete="current-password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    disabled={isSubmitting}
                                    placeholder="Masukkan password"
                                    className={`w-full py-2 pr-9 bg-transparent border-b text-sm text-white placeholder:text-white/35 focus:outline-none transition ${
                                        fieldErrors.password
                                            ? 'border-red-400 focus:border-red-400'
                                            : 'border-white/20 focus:border-[#3B82F6]'
                                    }`}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword((prev) => !prev)}
                                    className="absolute inset-y-0 right-0 flex items-center bg-transparent text-[#6B7280] hover:text-[#9CA3AF] cursor-pointer"
                                    aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                                >
                                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                            </div>
                            {fieldErrors.password && (
                                <p className="mt-1 text-xs text-red-300 font-medium">{fieldErrors.password}</p>
                            )}
                        </div>

                        {/* Ingat saya & Lupa password? */}
                        <div className="flex items-center justify-between pt-1">
                            <label className="inline-flex items-center gap-2 text-xs text-white/85 cursor-pointer select-none">
                                <input
                                    type="checkbox"
                                    checked={rememberMe}
                                    onChange={(e) => setRememberMe(e.target.checked)}
                                    className="w-4 h-4 rounded border-white/40 accent-[#3B82F6] cursor-pointer"
                                />
                                <span>Ingat saya</span>
                            </label>

                            <button
                                type="button"
                                onClick={() => setShowForgotModal(true)}
                                className="text-xs font-medium text-[#EA580C] hover:text-[#FB923C] hover:underline cursor-pointer"
                            >
                                Lupa password?
                            </button>
                        </div>

                        {/* Tombol utama Masuk sebagai Admin (biru kapsul sesuai gambar) */}
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="w-full py-3 px-4 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white text-sm font-semibold shadow-lg shadow-blue-500/25 transition disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer mt-2"
                        >
                            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                            <span>{isSubmitting ? 'Memeriksa...' : 'Masuk sebagai Admin'}</span>
                        </button>
                    </form>

                    {/* Pemisah "atau" */}
                    <div className="flex items-center gap-3 my-5">
                        <div className="flex-1 h-px bg-white/15" />
                        <span className="text-xs text-white/50">atau</span>
                        <div className="flex-1 h-px bg-white/15" />
                    </div>

                    {/* Tombol outline Scan QR Code */}
                    <Link
                        to="/scan"
                        className="w-full py-2.5 px-4 rounded-full border border-white/25 bg-white/5 hover:bg-white/10 text-white text-sm font-semibold transition flex items-center justify-center gap-2"
                    >
                        <ScanLine className="w-4 h-4" />
                        <span>Scan QR Code</span>
                    </Link>

                    <p className="text-center text-[11px] text-white/55 mt-4">
                        Untuk user: scan QR dan lihat detail aset tanpa perlu login.
                    </p>
                </div>
            </main>

            {/* Dialog info Lupa Password */}
            {showForgotModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
                    <div className="bg-white text-[#1C1714] rounded-2xl border border-[#EAE6E1] shadow-xl max-w-sm w-full p-6">
                        <div className="flex items-center justify-between mb-3">
                            <h3 className="text-base font-bold">Lupa Password?</h3>
                            <button
                                type="button"
                                onClick={() => setShowForgotModal(false)}
                                className="p-1 rounded-lg text-[#78716C] hover:bg-[#FAF8F6]"
                                aria-label="Tutup"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <p className="text-sm text-[#57534E] leading-relaxed mb-5">
                            Untuk mengatur ulang password akun admin, silakan hubungi <strong>Administrator IT</strong> perusahaan.
                        </p>
                        <button
                            type="button"
                            onClick={() => setShowForgotModal(false)}
                            className="w-full py-2.5 px-4 rounded-xl bg-[#3B82F6] hover:bg-[#2563EB] text-white text-sm font-semibold transition cursor-pointer"
                        >
                            Mengerti
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
