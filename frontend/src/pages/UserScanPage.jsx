import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';
import { Zap, Check, CameraOff, RefreshCw, X, HelpCircle, ArrowLeft } from 'lucide-react';
import BklLogo from '../components/BklLogo';
import { extractQrToken } from '../utils/assetHelpers';
import assetService from '../services/assetService';
import { getStoredToken } from '../services/api';

const READER_ELEMENT_ID = 'bkl-user-qr-reader';

export default function UserScanPage() {
    const navigate = useNavigate();
    const scannerRef = useRef(null);
    const hasNavigatedRef = useRef(false);

    const [cameraStatus, setCameraStatus] = useState('loading'); // loading | active | denied | error
    const [cameraError, setCameraError] = useState('');
    const [torchSupported, setTorchSupported] = useState(false);
    const [torchOn, setTorchOn] = useState(false);
    const [showHelpModal, setShowHelpModal] = useState(false);

    // Modal khusus mode pengembangan (DEV) jika ingin mencoba simulasi scan
    const [showDevModal, setShowDevModal] = useState(false);
    const [devTokenInput, setDevTokenInput] = useState('');
    const [isLoadingDevSample, setIsLoadingDevSample] = useState(false);

    // Menghentikan kamera dengan aman saat keluar halaman atau setelah QR terbaca
    const stopCamera = useCallback(async () => {
        const instance = scannerRef.current;
        if (!instance) return;
        try {
            if (instance.isScanning) {
                await instance.stop();
            }
            instance.clear();
        } catch {
            // Abaikan error saat menghentikan kamera yang sudah berhenti
        }
        scannerRef.current = null;
    }, []);

    // Menangani hasil QR yang berhasil dibaca kamera
    const handleDecodedText = useCallback(
        async (decodedText) => {
            if (hasNavigatedRef.current) return;
            const extracted = extractQrToken(decodedText);
            if (!extracted) return;

            hasNavigatedRef.current = true;
            await stopCamera();
            navigate(`/scan/${encodeURIComponent(extracted)}`);
        },
        [navigate, stopCamera]
    );

    // Memulai pemindaian kamera sungguhan
    const startCamera = useCallback(async () => {
        await stopCamera();
        hasNavigatedRef.current = false;
        setCameraStatus('loading');
        setCameraError('');
        setTorchOn(false);
        setTorchSupported(false);

        try {
            const html5QrCode = new Html5Qrcode(READER_ELEMENT_ID);
            scannerRef.current = html5QrCode;

            await html5QrCode.start(
                { facingMode: 'environment' },
                {
                    fps: 10,
                    qrbox: { width: 220, height: 220 },
                },
                (decodedText) => {
                    handleDecodedText(decodedText);
                },
                () => {
                    // Abaikan error per-frame saat kamera mencari QR
                }
            );

            setCameraStatus('active');

            // Cek apakah perangkat mendukung lampu senter (torch)
            try {
                const videoEl = document.querySelector(`#${READER_ELEMENT_ID} video`);
                const track = videoEl?.srcObject?.getVideoTracks?.()[0];
                const capabilities = track?.getCapabilities?.();
                if (capabilities && capabilities.torch) {
                    setTorchSupported(true);
                }
            } catch {
                setTorchSupported(false);
            }
        } catch (err) {
            const message = String(err?.message || err || '').toLowerCase();
            if (message.includes('permission') || message.includes('notallowed') || message.includes('denied')) {
                setCameraStatus('denied');
                setCameraError('Izin kamera ditolak. Izinkan akses kamera di browser lalu tekan coba lagi.');
            } else if (message.includes('notfound') || message.includes('no camera') || message.includes('device')) {
                setCameraStatus('error');
                setCameraError('Kamera tidak ditemukan pada perangkat ini.');
            } else {
                setCameraStatus('error');
                setCameraError('Gagal mengaktifkan kamera. Pastikan kamera tidak sedang dipakai aplikasi lain.');
            }
        }
    }, [handleDecodedText, stopCamera]);

    useEffect(() => {
        startCamera();
        return () => {
            stopCamera();
        };
    }, [startCamera, stopCamera]);

    // Menyalakan atau mematikan lampu senter kamera
    const handleToggleTorch = async () => {
        if (!torchSupported) return;
        try {
            const videoEl = document.querySelector(`#${READER_ELEMENT_ID} video`);
            const track = videoEl?.srcObject?.getVideoTracks?.()[0];
            if (!track) return;
            const nextState = !torchOn;
            await track.applyConstraints({
                advanced: [{ torch: nextState }],
            });
            setTorchOn(nextState);
        } catch {
            setTorchSupported(false);
        }
    };

    // Tombol simulasi hanya muncul di mode pengembangan (DEV)
    const handleDevSimulate = async () => {
        if (!import.meta.env.DEV) return;

        // Jika ada sesi admin aktif di browser, coba ambil 1 qr_token asli (hanya GET)
        if (getStoredToken()) {
            setIsLoadingDevSample(true);
            try {
                const res = await assetService.getAssets({ per_page: 1 });
                const firstAsset = res?.data?.[0];
                if (firstAsset?.qr_token) {
                    await stopCamera();
                    navigate(`/scan/${firstAsset.qr_token}`);
                    return;
                }
            } catch {
                // Jika gagal, buka modal input token simulasi
            } finally {
                setIsLoadingDevSample(false);
            }
        }
        setShowDevModal(true);
    };

    const handleDevSubmit = async (e) => {
        e.preventDefault();
        const extracted = extractQrToken(devTokenInput);
        if (!extracted) return;
        setShowDevModal(false);
        await stopCamera();
        navigate(`/scan/${encodeURIComponent(extracted)}`);
    };

    return (
        <div className="min-h-screen bg-gradient-to-b from-[#1D1612] via-[#17120F] to-[#120E0C] text-white flex flex-col">
            {/* Header gelap atas */}
            <header className="px-5 sm:px-8 h-16 flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <button
                        type="button"
                        onClick={async () => {
                            await stopCamera();
                            navigate('/login');
                        }}
                        className="w-9 h-9 rounded-full border border-white/25 bg-white/5 hover:bg-white/15 flex items-center justify-center text-white transition cursor-pointer shrink-0"
                        aria-label="Kembali ke Halaman Login"
                        title="Kembali ke Login"
                    >
                        <ArrowLeft className="w-4 h-4" />
                    </button>

                    <Link to="/login" aria-label="Kembali ke Login">
                        <BklLogo variant="dark" size="md" />
                    </Link>
                </div>

                <button
                    type="button"
                    onClick={() => setShowHelpModal(true)}
                    className="px-4 py-1.5 rounded-full border border-white/25 bg-white/5 hover:bg-white/10 text-xs sm:text-sm font-medium text-white transition cursor-pointer"
                >
                    Bantuan
                </button>
            </header>

            {/* Area utama scan di tengah */}
            <main className="flex-1 flex flex-col items-center justify-center px-4 py-6 text-center">
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mb-2">
                    Scan untuk lihat info aset
                </h1>
                <p className="text-sm text-[#A8A09A] mb-7">
                    Tempelkan QR Code di dalam bingkai
                </p>

                {/* Bingkai kamera dengan 4 sudut oranye dan garis pindai */}
                <div className="relative w-72 h-72 sm:w-80 sm:h-80 rounded-3xl bg-[#3D4147] overflow-hidden shadow-2xl border border-white/10 flex items-center justify-center">
                    {/* Wadah video kamera dari html5-qrcode */}
                    <div
                        id={READER_ELEMENT_ID}
                        className="w-full h-full [&_video]:w-full [&_video]:h-full [&_video]:object-cover"
                    />

                    {/* Overlay bingkai 4 sudut oranye + garis pindai */}
                    <div className="pointer-events-none absolute inset-6">
                        <span className="absolute top-0 left-0 w-9 h-9 border-t-4 border-l-4 border-[#E07A2E] rounded-tl-md" />
                        <span className="absolute top-0 right-0 w-9 h-9 border-t-4 border-r-4 border-[#E07A2E] rounded-tr-md" />
                        <span className="absolute bottom-0 left-0 w-9 h-9 border-b-4 border-l-4 border-[#E07A2E] rounded-bl-md" />
                        <span className="absolute bottom-0 right-0 w-9 h-9 border-b-4 border-r-4 border-[#E07A2E] rounded-br-md" />

                        {cameraStatus === 'active' && (
                            <div className="absolute left-0 right-0 top-3 h-0.5 bg-[#E07A2E] shadow-[0_0_12px_2px_rgba(224,122,46,0.8)] animate-scan-line" />
                        )}
                    </div>

                    {/* Tampilan saat kamera sedang memuat */}
                    {cameraStatus === 'loading' && (
                        <div className="absolute inset-0 bg-[#272422]/90 flex flex-col items-center justify-center p-6 text-center">
                            <RefreshCw className="w-7 h-7 text-[#E07A2E] animate-spin mb-2" />
                            <p className="text-xs text-[#D6D3D1]">Mengaktifkan kamera...</p>
                        </div>
                    )}

                    {/* Tampilan jika izin kamera ditolak atau kamera bermasalah */}
                    {(cameraStatus === 'denied' || cameraStatus === 'error') && (
                        <div className="absolute inset-0 bg-[#272422]/95 flex flex-col items-center justify-center p-6 text-center z-10">
                            <div className="w-12 h-12 rounded-2xl bg-red-500/20 text-red-400 flex items-center justify-center mb-3">
                                <CameraOff className="w-6 h-6" />
                            </div>
                            <p className="text-xs sm:text-sm text-white font-medium mb-4 leading-relaxed">
                                {cameraError}
                            </p>
                            <button
                                type="button"
                                onClick={startCamera}
                                className="px-4 py-2 rounded-xl bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-semibold transition cursor-pointer"
                            >
                                Coba Lagi
                            </button>
                        </div>
                    )}
                </div>

                {/* Tombol aksi di bawah bingkai kamera */}
                <div className="flex flex-wrap items-center justify-center gap-3 mt-7">
                    {import.meta.env.DEV && (
                        <button
                            type="button"
                            onClick={handleDevSimulate}
                            disabled={isLoadingDevSample}
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#C2410C] hover:bg-[#9A3412] text-white text-sm font-semibold transition cursor-pointer disabled:opacity-60"
                        >
                            <Check className="w-4 h-4" />
                            <span>Simulasi Scan Berhasil</span>
                        </button>
                    )}

                    <button
                        type="button"
                        onClick={handleToggleTorch}
                        disabled={!torchSupported}
                        title={torchSupported ? 'Nyalakan atau matikan senter' : 'Senter tidak didukung perangkat ini'}
                        className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full border text-sm font-medium transition ${
                            torchSupported
                                ? torchOn
                                    ? 'border-[#E07A2E] bg-[#E07A2E]/20 text-[#FDBA74] cursor-pointer'
                                    : 'border-white/25 bg-white/5 hover:bg-white/10 text-white cursor-pointer'
                                : 'border-white/15 bg-white/5 text-white/40 cursor-not-allowed'
                        }`}
                    >
                        <Zap className="w-4 h-4" />
                        <span>{torchOn ? 'Matikan Senter' : 'Senter'}</span>
                    </button>
                </div>
            </main>

            {/* Dialog Bantuan Tips Scan */}
            {showHelpModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70">
                    <div className="bg-white text-[#1C1714] rounded-2xl max-w-sm w-full p-6 shadow-2xl">
                        <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center gap-2">
                                <HelpCircle className="w-5 h-5 text-[#C2410C]" />
                                <h2 className="text-base font-bold">Tips Scan QR Aset</h2>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowHelpModal(false)}
                                className="p-1 rounded-lg text-[#78716C] hover:bg-[#FAF8F6]"
                                aria-label="Tutup"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <ul className="text-sm text-[#57534E] space-y-2 mb-5 list-disc pl-5">
                            <li>Pastikan izin kamera browser sudah diaktifkan.</li>
                            <li>Posisikan stiker QR Code tepat di dalam kotak bingkai oranye.</li>
                            <li>Jaga jarak sekitar 15–25 cm agar kamera fokus dan tidak buram.</li>
                            <li>Gunakan tombol <strong>Senter</strong> jika ruangan kurang cahaya (jika perangkat mendukung).</li>
                        </ul>
                        <button
                            type="button"
                            onClick={() => setShowHelpModal(false)}
                            className="w-full py-2.5 rounded-xl bg-[#C2410C] hover:bg-[#9A3412] text-white text-sm font-semibold transition cursor-pointer"
                        >
                            Tutup
                        </button>
                    </div>
                </div>
            )}

            {/* Dialog Simulasi DEV */}
            {import.meta.env.DEV && showDevModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70">
                    <div className="bg-white text-[#1C1714] rounded-2xl max-w-sm w-full p-6 shadow-2xl">
                        <div className="flex items-center justify-between mb-3">
                            <h2 className="text-base font-bold">Simulasi Scan (Mode Dev)</h2>
                            <button
                                type="button"
                                onClick={() => setShowDevModal(false)}
                                className="p-1 rounded-lg text-[#78716C] hover:bg-[#FAF8F6]"
                                aria-label="Tutup"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <p className="text-xs text-[#78716C] mb-3">
                            Masukkan UUID <code className="bg-[#FAF8F6] px-1 rounded">qr_token</code> atau link QR untuk menguji tampilan hasil scan.
                        </p>
                        <form onSubmit={handleDevSubmit} className="space-y-3">
                            <input
                                type="text"
                                value={devTokenInput}
                                onChange={(e) => setDevTokenInput(e.target.value)}
                                placeholder="Tempel UUID qr_token atau URL /scan/..."
                                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6D3D1] text-sm focus:outline-none focus:border-[#C2410C]"
                            />
                            <div className="flex gap-2">
                                <button
                                    type="submit"
                                    className="flex-1 py-2.5 rounded-xl bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-semibold cursor-pointer"
                                >
                                    Buka Hasil Scan
                                </button>
                                <button
                                    type="button"
                                    onClick={async () => {
                                        setShowDevModal(false);
                                        await stopCamera();
                                        navigate('/scan/00000000-0000-4000-8000-000000000000');
                                    }}
                                    className="px-3 py-2.5 rounded-xl border border-[#D6D3D1] text-xs font-semibold text-[#57534E] hover:bg-[#FAF8F6] cursor-pointer"
                                >
                                    Uji Tidak Ada
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
