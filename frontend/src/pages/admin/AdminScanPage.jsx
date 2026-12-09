import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';
import { QRCodeSVG } from 'qrcode.react';
import {
    AlertCircle,
    CheckCircle2,
    Printer,
    Download,
    ScanLine,
    QrCode,
    Search,
    CameraOff,
    Loader2,
} from 'lucide-react';
import assetService from '../../services/assetService';
import { useAuth } from '../../contexts/AuthContext';
import AssetLaptopIllustration from '../../components/AssetLaptopIllustration';
import ConditionBadge from '../../components/ConditionBadge';
import PrintQrLabel from '../../components/PrintQrLabel';
import {
    buildQrScanUrl,
    downloadQrPngFromSvg,
    extractQrToken,
    formatTanggalWaktu,
    getApiErrorMessage,
    resolveAssetPhotoUrl,
} from '../../utils/assetHelpers';

const ADMIN_READER_ID = 'bkl-admin-qr-reader';

export default function AdminScanPage() {
    const { user } = useAuth();
    const navigate = useNavigate();

    // Tab aktif: 'camera' (Kamera Scan QR) atau 'gallery' (Kumpulan QR Code Aset)
    const [activeTab, setActiveTab] = useState('camera');

    const scannerRef = useRef(null);
    const isProcessingRef = useRef(false);
    const foundQrRef = useRef(null);
    const galleryCardRefs = useRef({});

    const [cameraStatus, setCameraStatus] = useState('loading');
    const [cameraError, setCameraError] = useState('');

    const [scanState, setScanState] = useState('idle');
    const [foundAsset, setFoundAsset] = useState(null);
    const [scannedQrToken, setScannedQrToken] = useState('');
    const [notFoundInfo, setNotFoundInfo] = useState({ code: '', scannedAt: '' });
    const [apiError, setApiError] = useState('');
    const [scanHistory, setScanHistory] = useState([]);

    // Mengambil riwayat scan QR terbaru dari backend
    const loadScanHistory = useCallback(async () => {
        try {
            const res = await assetService.getDashboard();
            const list = Array.isArray(res?.data?.scan_histories) ? res.data.scan_histories : [];
            setScanHistory(list);
        } catch {
            // Abaikan error sementara saat memuat riwayat awal
        }
    }, []);

    useEffect(() => {
        loadScanHistory();
    }, [loadScanHistory]);

    // State Tab Kumpulan QR Code Aset
    const [qrAssets, setQrAssets] = useState([]);
    const [qrSearch, setQrSearch] = useState('');
    const [isQrLoading, setIsQrLoading] = useState(false);
    const [qrLoadError, setQrLoadError] = useState('');
    const [printTarget, setPrintTarget] = useState(null); // null | 'bulk' | { qrToken, name, asset_code }

    const stopCamera = useCallback(async () => {
        const instance = scannerRef.current;
        if (!instance) return;
        try {
            if (instance.isScanning) {
                await instance.stop();
            }
            instance.clear();
        } catch {
            // Abaikan error saat menghentikan kamera
        }
        scannerRef.current = null;
    }, []);

    const processScannedCode = useCallback(
        async (rawText) => {
            if (isProcessingRef.current) return;
            const extracted = extractQrToken(rawText);
            if (!extracted) return;

            isProcessingRef.current = true;
            await stopCamera();

            const nowIso = new Date().toISOString();
            setScanState('loading');
            setApiError('');
            setFoundAsset(null);

            try {
                const scanRes = await assetService.scanPublicQr(extracted);
                const publicAsset = scanRes?.data;

                if (!publicAsset) {
                    setNotFoundInfo({ code: extracted, scannedAt: nowIso });
                    setScanState('not_found');
                    return;
                }

                let adminAsset = null;
                try {
                    const listRes = await assetService.getAssets({
                        search: publicAsset.asset_code,
                        per_page: 10,
                    });
                    const candidates = listRes?.data || [];
                    adminAsset =
                        candidates.find((item) => item.asset_code === publicAsset.asset_code) ||
                        candidates[0] ||
                        null;
                } catch {
                    adminAsset = null;
                }

                const mergedAsset = {
                    id: adminAsset?.id || null,
                    name: adminAsset?.name || publicAsset.name,
                    asset_code: adminAsset?.asset_code || publicAsset.asset_code,
                    status: adminAsset?.status || publicAsset.status,
                    categoryName: adminAsset?.category?.name || publicAsset.category?.name || '-',
                    locationName: adminAsset?.location?.name || publicAsset.location?.name || '-',
                    photoUrl: resolveAssetPhotoUrl(
                        adminAsset?.primary_photo?.photo_url || publicAsset.primary_photo_url || ''
                    ),
                    qrToken: adminAsset?.qr_token || extracted,
                };

                setFoundAsset(mergedAsset);
                setScannedQrToken(mergedAsset.qrToken);
                setScanState('found');

                // Simpan riwayat scan ke database backend lalu muat ulang daftar riwayat dari backend
                try {
                    await assetService.recordScan({
                        asset_id: mergedAsset.id,
                        qr_token: mergedAsset.qrToken,
                    });
                    await loadScanHistory();
                } catch {
                    // Jangan gagalkan tampilan hasil scan jika pencatatan riwayat gagal
                }
            } catch (err) {
                if (err.response && err.response.status === 404) {
                    setNotFoundInfo({ code: extracted, scannedAt: nowIso });
                    setScanState('not_found');
                } else {
                    setApiError(getApiErrorMessage(err, 'Gagal memeriksa QR Code.'));
                    setScanState('error');
                }
            }
        },
        [stopCamera, user]
    );

    const startCamera = useCallback(async () => {
        await stopCamera();
        isProcessingRef.current = false;
        setCameraStatus('loading');
        setCameraError('');

        try {
            const html5QrCode = new Html5Qrcode(ADMIN_READER_ID);
            scannerRef.current = html5QrCode;

            await html5QrCode.start(
                { facingMode: 'environment' },
                {
                    fps: 10,
                    qrbox: { width: 200, height: 200 },
                },
                (decodedText) => {
                    processScannedCode(decodedText);
                },
                () => {
                    // Abaikan frame yang belum memuat QR
                }
            );

            setCameraStatus('active');
        } catch (err) {
            const msg = String(err?.message || err || '').toLowerCase();
            if (msg.includes('permission') || msg.includes('notallowed') || msg.includes('denied')) {
                setCameraStatus('denied');
                setCameraError('Izin kamera ditolak. Izinkan akses kamera di browser lalu coba lagi.');
            } else {
                setCameraStatus('error');
                setCameraError('Kamera tidak tersedia atau sedang digunakan aplikasi lain.');
            }
        }
    }, [processScannedCode, stopCamera]);

    // Mengambil daftar aset untuk tab Kumpulan QR Code Aset
    const loadQrGallery = useCallback(async () => {
        setIsQrLoading(true);
        setQrLoadError('');
        try {
            const firstPage = await assetService.getAssets({ page: 1, per_page: 100 });
            let collected = Array.isArray(firstPage?.data) ? [...firstPage.data] : [];
            const lastPage = firstPage?.meta?.last_page || 1;

            for (let p = 2; p <= lastPage; p++) {
                const nextPage = await assetService.getAssets({ page: p, per_page: 100 });
                if (Array.isArray(nextPage?.data)) {
                    collected = collected.concat(nextPage.data);
                }
            }
            setQrAssets(collected);
        } catch (err) {
            setQrLoadError(getApiErrorMessage(err, 'Gagal memuat daftar QR Code aset.'));
        } finally {
            setIsQrLoading(false);
        }
    }, []);

    useEffect(() => {
        if (activeTab === 'camera') {
            startCamera();
        } else {
            stopCamera();
            loadQrGallery();
        }
        return () => {
            stopCamera();
        };
    }, [activeTab, startCamera, stopCamera, loadQrGallery]);

    const handleScanAgain = () => {
        setScanState('idle');
        setFoundAsset(null);
        setApiError('');
        startCamera();
    };

    const filteredQrAssets = useMemo(() => {
        const keyword = qrSearch.trim().toLowerCase();
        if (!keyword) return qrAssets;
        return qrAssets.filter(
            (item) =>
                item.name?.toLowerCase().includes(keyword) ||
                item.asset_code?.toLowerCase().includes(keyword) ||
                item.location?.name?.toLowerCase().includes(keyword)
        );
    }, [qrAssets, qrSearch]);

    const triggerPrint = (target) => {
        setPrintTarget(target);
        setTimeout(() => {
            window.print();
        }, 120);
    };

    return (
        <div className="space-y-6">
            {/* Judul & tombol pindah tab Kamera Scan vs Kumpulan QR Code Aset */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-[#1C1714] tracking-tight">Scan QR Code</h1>
                    <p className="text-sm text-[#78716C] mt-0.5">
                        Scan QR pada aset atau kelola kumpulan QR Code masing-masing aset
                    </p>
                </div>

                <div className="inline-flex p-1 rounded-xl bg-white border border-[#EAE6E1] self-start">
                    <button
                        type="button"
                        onClick={() => setActiveTab('camera')}
                        className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                            activeTab === 'camera'
                                ? 'bg-[#C2410C] text-white'
                                : 'text-[#57534E] hover:text-[#1C1714]'
                        }`}
                    >
                        <ScanLine className="w-3.5 h-3.5" />
                        <span>Kamera Scan</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('gallery')}
                        className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                            activeTab === 'gallery'
                                ? 'bg-[#C2410C] text-white'
                                : 'text-[#57534E] hover:text-[#1C1714]'
                        }`}
                    >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>Kumpulan QR Aset</span>
                    </button>
                </div>
            </div>

            {/* TAB 1: KAMERA SCAN QR ADMIN */}
            {activeTab === 'camera' && (
                <>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
                        {/* Panel Kiri: Area Kamera */}
                        <div className="bg-white rounded-2xl border border-[#EAE6E1] p-5 flex flex-col justify-between">
                            <div className="relative w-full h-64 sm:h-72 rounded-xl bg-[#6B7075] overflow-hidden flex items-center justify-center">
                                <div
                                    id={ADMIN_READER_ID}
                                    className="w-full h-full [&_video]:w-full [&_video]:h-full [&_video]:object-cover"
                                />

                                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                                    <div className="relative w-48 h-48 rounded-2xl border-2 border-[#E07A2E]">
                                        {cameraStatus === 'active' && (
                                            <div className="absolute left-0 right-0 top-1 h-0.5 bg-[#E07A2E] shadow-[0_0_10px_2px_rgba(224,122,46,0.75)] animate-scan-line" />
                                        )}
                                    </div>
                                </div>

                                {cameraStatus === 'loading' && (
                                    <div className="absolute inset-0 bg-[#3B3E42]/90 flex flex-col items-center justify-center text-white p-4">
                                        <Loader2 className="w-6 h-6 animate-spin text-[#E07A2E] mb-2" />
                                        <p className="text-xs">Mengaktifkan kamera...</p>
                                    </div>
                                )}

                                {(cameraStatus === 'denied' || cameraStatus === 'error') && (
                                    <div className="absolute inset-0 bg-[#3B3E42]/95 flex flex-col items-center justify-center text-white p-5 text-center z-10">
                                        <CameraOff className="w-8 h-8 text-red-400 mb-2" />
                                        <p className="text-xs mb-3 leading-relaxed max-w-xs">{cameraError}</p>
                                        <button
                                            type="button"
                                            onClick={startCamera}
                                            className="px-4 py-2 rounded-xl bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-semibold cursor-pointer"
                                        >
                                            Coba Lagi
                                        </button>
                                    </div>
                                )}
                            </div>

                            <div className="mt-4 flex items-center justify-between gap-3">
                                <p className="text-xs text-[#78716C] flex items-center gap-1.5">
                                    <AlertCircle className="w-4 h-4 text-[#A8A29E] shrink-0" />
                                    <span>Pastikan QR Code berada dalam area pemindaian</span>
                                </p>

                                {scanState !== 'idle' && (
                                    <button
                                        type="button"
                                        onClick={handleScanAgain}
                                        className="text-xs font-semibold text-[#C2410C] hover:underline shrink-0 cursor-pointer"
                                    >
                                        Aktifkan Kamera
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Panel Kanan: Hasil Scan */}
                        <div className="bg-white rounded-2xl border border-[#EAE6E1] p-5 flex flex-col justify-between">
                            {scanState === 'idle' && (
                                <div className="flex-1 flex flex-col items-center justify-center text-center py-10 px-4">
                                    <div className="w-12 h-12 rounded-2xl bg-[#FFF1E6] text-[#C2410C] flex items-center justify-center mb-3">
                                        <ScanLine className="w-6 h-6" />
                                    </div>
                                    <p className="text-sm font-semibold text-[#1C1714] mb-1">
                                        Siap Memindai QR Code
                                    </p>
                                    <p className="text-xs text-[#78716C] max-w-xs">
                                        Arahkan kamera ke stiker QR Code pada aset untuk melihat detail dan mencatat riwayat scan.
                                    </p>
                                </div>
                            )}

                            {scanState === 'loading' && (
                                <div className="flex-1 flex flex-col items-center justify-center py-10">
                                    <Loader2 className="w-7 h-7 text-[#C2410C] animate-spin mb-2" />
                                    <p className="text-sm text-[#78716C]">Memeriksa QR Code...</p>
                                </div>
                            )}

                            {scanState === 'error' && (
                                <div className="flex-1 flex flex-col justify-between">
                                    <div>
                                        <div className="px-4 py-2.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-sm font-medium flex items-center gap-2 mb-4">
                                            <AlertCircle className="w-4 h-4 shrink-0" />
                                            <span>Gagal memeriksa QR Code</span>
                                        </div>
                                        <p className="text-sm text-[#57534E]">{apiError}</p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={handleScanAgain}
                                        className="mt-5 w-full py-2.5 rounded-xl bg-[#C2410C] hover:bg-[#9A3412] text-white text-sm font-semibold cursor-pointer"
                                    >
                                        Scan Lagi
                                    </button>
                                </div>
                            )}

                            {scanState === 'found' && foundAsset && (
                                <div className="flex-1 flex flex-col justify-between">
                                    <div>
                                        <div className="px-4 py-2.5 rounded-xl bg-[#E8F8EE] border border-[#BBF7D0] text-[#15803D] text-sm font-medium flex items-center gap-2 mb-5">
                                            <CheckCircle2 className="w-4 h-4 shrink-0 text-[#16A34A]" />
                                            <span>Aset ditemukan!</span>
                                        </div>

                                        <div className="flex items-center gap-4 mb-5">
                                            <div className="w-20 h-20 rounded-xl overflow-hidden shrink-0 border border-[#EAE6E1]">
                                                {foundAsset.photoUrl ? (
                                                    <img
                                                        src={foundAsset.photoUrl}
                                                        alt={foundAsset.name}
                                                        className="w-full h-full object-cover"
                                                    />
                                                ) : (
                                                    <AssetLaptopIllustration className="w-full h-full" />
                                                )}
                                            </div>
                                            <div className="min-w-0">
                                                <h2 className="text-base font-bold text-[#1C1714] truncate">
                                                    {foundAsset.name}
                                                </h2>
                                                <p className="text-xs text-[#78716C] mt-0.5 mb-1.5">
                                                    {foundAsset.asset_code}
                                                </p>
                                                <ConditionBadge status={foundAsset.status} />
                                            </div>
                                        </div>

                                        <dl className="divide-y divide-[#F1EFEA] text-sm">
                                            <div className="py-2.5 flex justify-between gap-4">
                                                <dt className="text-[#78716C]">Kategori</dt>
                                                <dd className="font-semibold text-[#1C1714] text-right">
                                                    {foundAsset.categoryName}
                                                </dd>
                                            </div>
                                            <div className="py-2.5 flex justify-between gap-4">
                                                <dt className="text-[#78716C]">Lokasi</dt>
                                                <dd className="font-semibold text-[#1C1714] text-right">
                                                    {foundAsset.locationName}
                                                </dd>
                                            </div>
                                        </dl>

                                        {/* SVG tersembunyi untuk kebutuhan Download QR PNG */}
                                        <div ref={foundQrRef} className="hidden">
                                            <QRCodeSVG value={buildQrScanUrl(scannedQrToken)} size={200} level="M" />
                                        </div>
                                    </div>

                                    <div className="space-y-2.5 mt-5">
                                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                            <button
                                                type="button"
                                                disabled={!foundAsset.id}
                                                onClick={() => navigate(`/admin/assets/${foundAsset.id}`)}
                                                className="py-2.5 px-2.5 rounded-xl bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                                            >
                                                Lihat Detail
                                            </button>
                                            <button
                                                type="button"
                                                disabled={!foundAsset.id}
                                                onClick={() => navigate(`/admin/assets/${foundAsset.id}/edit`)}
                                                className="py-2.5 px-2.5 rounded-xl border border-[#D6D3D1] bg-white hover:bg-[#FAF8F6] text-[#1C1714] text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                                            >
                                                Edit Aset
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    triggerPrint({
                                                        qrToken: scannedQrToken,
                                                        name: foundAsset.name,
                                                        asset_code: foundAsset.asset_code,
                                                    })
                                                }
                                                className="py-2.5 px-2.5 rounded-xl border border-[#D6D3D1] bg-white hover:bg-[#FAF8F6] text-[#1C1714] text-xs font-semibold transition inline-flex items-center justify-center gap-1 cursor-pointer"
                                            >
                                                <Printer className="w-3.5 h-3.5" />
                                                <span>Cetak QR</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    downloadQrPngFromSvg(
                                                        foundQrRef.current?.querySelector('svg'),
                                                        foundAsset.name,
                                                        foundAsset.asset_code
                                                    )
                                                }
                                                className="py-2.5 px-2.5 rounded-xl border border-[#D6D3D1] bg-white hover:bg-[#FAF8F6] text-[#1C1714] text-xs font-semibold transition inline-flex items-center justify-center gap-1 cursor-pointer"
                                            >
                                                <Download className="w-3.5 h-3.5" />
                                                <span>Download</span>
                                            </button>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={handleScanAgain}
                                            className="w-full py-2.5 px-4 rounded-xl border border-[#C2410C]/40 bg-[#FFF7F3] hover:bg-[#FFEDD5] text-[#C2410C] text-xs sm:text-sm font-semibold transition inline-flex items-center justify-center gap-2 cursor-pointer"
                                        >
                                            <ScanLine className="w-4 h-4" />
                                            <span>Scan Aset Lainnya</span>
                                        </button>
                                    </div>
                                </div>
                            )}

                            {scanState === 'not_found' && (
                                <div className="flex-1 flex flex-col justify-between">
                                    <div>
                                        <div className="px-4 py-2.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-sm font-medium flex items-center gap-2 mb-4">
                                            <AlertCircle className="w-4 h-4 shrink-0 text-[#DC2626]" />
                                            <span>Aset tidak ditemukan!</span>
                                        </div>

                                        <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed mb-5">
                                            QR Code atau kode yang dipindai belum terdaftar di data aset. Periksa kembali QR Code pada aset, lalu coba scan lagi.
                                        </p>

                                        <dl className="divide-y divide-[#F1EFEA] text-sm">
                                            <div className="py-2.5 flex justify-between gap-4">
                                                <dt className="text-[#78716C]">Kode terbaca</dt>
                                                <dd className="font-semibold text-[#1C1714] text-right break-all">
                                                    {notFoundInfo.code || '-'}
                                                </dd>
                                            </div>
                                            <div className="py-2.5 flex justify-between gap-4">
                                                <dt className="text-[#78716C]">Waktu scan</dt>
                                                <dd className="font-semibold text-[#1C1714] text-right">
                                                    {formatTanggalWaktu(notFoundInfo.scannedAt)}
                                                </dd>
                                            </div>
                                        </dl>
                                    </div>

                                    <div className="mt-5">
                                        <button
                                            type="button"
                                            onClick={handleScanAgain}
                                            className="w-full py-2.5 px-4 rounded-xl bg-[#C2410C] hover:bg-[#9A3412] text-white text-sm font-semibold transition cursor-pointer"
                                        >
                                            Scan Lagi
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Tabel Riwayat Scan Terbaru */}
                    <div className="bg-white rounded-2xl border border-[#EAE6E1] p-6">
                        <h2 className="text-base font-bold text-[#1C1714] mb-4">Riwayat Scan Terbaru</h2>

                        {scanHistory.length === 0 ? (
                            <p className="text-sm text-[#78716C] py-4 text-center">Belum ada riwayat scan.</p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm border-collapse">
                                    <thead>
                                        <tr className="bg-[#FAF8F6] text-[11px] uppercase tracking-wider text-[#78716C] border-b border-[#EAE6E1]">
                                            <th className="py-3 px-4 font-semibold">Waktu</th>
                                            <th className="py-3 px-4 font-semibold">Nama Aset</th>
                                            <th className="py-3 px-4 font-semibold">Kode Aset</th>
                                            <th className="py-3 px-4 font-semibold">Pengguna</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[#F1EFEA]">
                                        {scanHistory.map((item) => (
                                            <tr key={item.id} className="hover:bg-[#FAF8F6]/70">
                                                <td className="py-3 px-4 text-[#57534E] whitespace-nowrap">
                                                    {formatTanggalWaktu(item.scanned_at)}
                                                </td>
                                                <td className="py-3 px-4 font-medium text-[#1C1714]">
                                                    {item.asset_name}
                                                </td>
                                                <td className="py-3 px-4 text-[#1C1714] whitespace-nowrap">
                                                    {item.asset_code}
                                                </td>
                                                <td className="py-3 px-4 text-[#57534E]">{item.user_name}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </>
            )}

            {/* TAB 2: KUMPULAN QR CODE MASING-MASING ASET */}
            {activeTab === 'gallery' && (
                <div className="space-y-5">
                    <div className="bg-white rounded-2xl border border-[#EAE6E1] p-4 sm:p-5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                        <div className="relative flex-1 max-w-md">
                            <Search className="w-4 h-4 text-[#A8A29E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="text"
                                value={qrSearch}
                                onChange={(e) => setQrSearch(e.target.value)}
                                placeholder="Cari nama, kode aset, atau lokasi..."
                                className="w-full pl-10 pr-4 py-2 rounded-xl border border-[#D6D3D1] text-sm text-[#1C1714] focus:outline-none focus:border-[#C2410C]"
                            />
                        </div>

                        {filteredQrAssets.length > 0 && (
                            <button
                                type="button"
                                onClick={() => triggerPrint('bulk')}
                                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs sm:text-sm font-semibold transition cursor-pointer"
                            >
                                <Printer className="w-4 h-4" />
                                <span>Cetak Semua QR ({filteredQrAssets.length})</span>
                            </button>
                        )}
                    </div>

                    {isQrLoading ? (
                        <div className="bg-white rounded-2xl border border-[#EAE6E1] p-12 text-center">
                            <Loader2 className="w-7 h-7 text-[#C2410C] animate-spin mx-auto mb-2" />
                            <p className="text-sm text-[#78716C]">Memuat kumpulan QR Code aset...</p>
                        </div>
                    ) : qrLoadError ? (
                        <div className="bg-white rounded-2xl border border-[#EAE6E1] p-8 text-center">
                            <AlertCircle className="w-9 h-9 text-red-500 mx-auto mb-2" />
                            <p className="text-sm font-semibold text-[#1C1714] mb-1">Gagal Memuat Data</p>
                            <p className="text-xs text-[#78716C] mb-4">{qrLoadError}</p>
                            <button
                                type="button"
                                onClick={loadQrGallery}
                                className="px-4 py-2 rounded-xl bg-[#C2410C] text-white text-xs font-semibold cursor-pointer"
                            >
                                Coba Lagi
                            </button>
                        </div>
                    ) : filteredQrAssets.length === 0 ? (
                        <div className="bg-white rounded-2xl border border-[#EAE6E1] p-12 text-center">
                            <QrCode className="w-9 h-9 text-[#A8A29E] mx-auto mb-2" />
                            <p className="text-sm text-[#78716C]">
                                {qrSearch ? 'Tidak ada aset yang cocok dengan pencarian.' : 'Belum ada data aset.'}
                            </p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                            {filteredQrAssets.map((asset) => {
                                const qrUrl = buildQrScanUrl(asset.qr_token);
                                return (
                                    <div
                                        key={asset.id}
                                        className="bg-white rounded-2xl border border-[#EAE6E1] p-5 flex flex-col items-center text-center justify-between"
                                    >
                                        <div className="w-full flex flex-col items-center">
                                            <div
                                                ref={(el) => {
                                                    galleryCardRefs.current[asset.id] = el;
                                                }}
                                                className="p-2.5 bg-white border border-[#EAE6E1] rounded-xl mb-3"
                                            >
                                                <QRCodeSVG value={qrUrl} size={136} level="M" />
                                            </div>
                                            <Link
                                                to={`/admin/assets/${asset.id}`}
                                                className="text-sm font-bold text-[#1C1714] hover:text-[#C2410C] transition line-clamp-1"
                                            >
                                                {asset.name}
                                            </Link>
                                            <p className="text-xs font-mono font-semibold text-[#57534E] mt-0.5">
                                                {asset.asset_code}
                                            </p>
                                            <p className="text-[11px] text-[#78716C] mt-0.5 line-clamp-1">
                                                {asset.location?.name || '-'}
                                            </p>
                                        </div>

                                        <div className="grid grid-cols-2 gap-2 w-full mt-4">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    downloadQrPngFromSvg(
                                                        galleryCardRefs.current[asset.id]?.querySelector('svg'),
                                                        asset.name,
                                                        asset.asset_code
                                                    )
                                                }
                                                className="py-2 px-2.5 rounded-xl bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-semibold inline-flex items-center justify-center gap-1 transition cursor-pointer"
                                            >
                                                <Download className="w-3.5 h-3.5" />
                                                <span>Download</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    triggerPrint({
                                                        qrToken: asset.qr_token,
                                                        name: asset.name,
                                                        asset_code: asset.asset_code,
                                                    })
                                                }
                                                className="py-2 px-2.5 rounded-xl border border-[#D6D3D1] bg-white hover:bg-[#FAF8F6] text-[#1C1714] text-xs font-semibold inline-flex items-center justify-center gap-1 transition cursor-pointer"
                                            >
                                                <Printer className="w-3.5 h-3.5" />
                                                <span>Cetak</span>
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {/* Area cetak stiker tunggal */}
            {printTarget && printTarget !== 'bulk' && (
                <PrintQrLabel
                    qrToken={printTarget.qrToken}
                    assetName={printTarget.name}
                    assetCode={printTarget.asset_code}
                />
            )}

            {/* Area cetak semua QR sekaligus */}
            {printTarget === 'bulk' && filteredQrAssets.length > 0 && (
                <div className="hidden print-qr-grid">
                    {filteredQrAssets.map((asset) => (
                        <div
                            key={`print-${asset.id}`}
                            className="border border-[#1C1714] rounded-xl p-4 text-center bg-white break-inside-avoid"
                        >
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[#C2410C] mb-1">
                                BKL Asset Monitor
                            </p>
                            <div className="flex justify-center my-2">
                                <QRCodeSVG value={buildQrScanUrl(asset.qr_token)} size={120} level="M" />
                            </div>
                            <p className="text-xs font-bold text-[#1C1714] truncate">{asset.name}</p>
                            <p className="text-[11px] font-mono font-semibold text-[#57534E]">
                                {asset.asset_code}
                            </p>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
