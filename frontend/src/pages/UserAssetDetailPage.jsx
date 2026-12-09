import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { CheckCircle2, ScanLine, RefreshCw, AlertCircle, Loader2, ArrowLeft } from 'lucide-react';
import assetService from '../services/assetService';
import BklLogo from '../components/BklLogo';
import AssetLaptopIllustration from '../components/AssetLaptopIllustration';
import ConditionBadge from '../components/ConditionBadge';
import {
    extractQrToken,
    getBrandFromSpecs,
    getSpecSummary,
    mapStatusToUiCondition,
    getApiErrorMessage,
    resolveAssetPhotoUrl,
} from '../utils/assetHelpers';

export default function UserAssetDetailPage() {
    const { qrToken } = useParams();

    const [asset, setAsset] = useState(null);
    const [selectedPhotoUrl, setSelectedPhotoUrl] = useState('');
    const [status, setStatus] = useState('loading'); // loading | found | not_found | error
    const [errorMessage, setErrorMessage] = useState('');

    const fetchPublicAsset = async () => {
        setStatus('loading');
        setErrorMessage('');
        const token = extractQrToken(qrToken || '');

        if (!token) {
            setStatus('not_found');
            return;
        }

        try {
            const response = await assetService.scanPublicQr(token);
            if (response && response.success && response.data) {
                setAsset(response.data);
                setSelectedPhotoUrl(
                    response.data.primary_photo_url ||
                        response.data.photos?.[0]?.photo_url ||
                        ''
                );
                setStatus('found');
            } else {
                setStatus('not_found');
            }
        } catch (err) {
            if (err.response && err.response.status === 404) {
                setStatus('not_found');
            } else {
                setErrorMessage(getApiErrorMessage(err, 'Gagal memuat informasi aset.'));
                setStatus('error');
            }
        }
    };

    useEffect(() => {
        fetchPublicAsset();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [qrToken]);

    if (status === 'loading') {
        return (
            <div className="min-h-screen bg-[#F8F6F4] flex flex-col">
                <header className="h-16 bg-[#1A1613] px-5 sm:px-8 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <Link
                            to="/scan"
                            className="w-9 h-9 rounded-full border border-white/25 bg-white/5 hover:bg-white/15 flex items-center justify-center text-white transition shrink-0"
                            aria-label="Kembali ke Halaman Scan"
                            title="Kembali"
                        >
                            <ArrowLeft className="w-4 h-4" />
                        </Link>
                        <BklLogo variant="dark" />
                    </div>
                </header>
                <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
                    <Loader2 className="w-9 h-9 text-[#C2410C] animate-spin mb-3" />
                    <p className="text-sm font-medium text-[#57534E]">Memeriksa data aset...</p>
                </div>
            </div>
        );
    }

    if (status === 'not_found') {
        return (
            <div className="min-h-screen bg-gradient-to-b from-[#1D1612] via-[#17120F] to-[#120E0C] text-white flex flex-col">
                <header className="px-5 sm:px-8 h-16 flex items-center">
                    <div className="flex items-center gap-3">
                        <Link
                            to="/scan"
                            className="w-9 h-9 rounded-full border border-white/25 bg-white/5 hover:bg-white/15 flex items-center justify-center text-white transition shrink-0"
                            aria-label="Kembali ke Halaman Scan"
                            title="Kembali"
                        >
                            <ArrowLeft className="w-4 h-4" />
                        </Link>
                        <Link to="/login">
                            <BklLogo variant="dark" size="md" />
                        </Link>
                    </div>
                </header>

                <main className="flex-1 flex items-center justify-center p-4">
                    <div className="bg-[#252526] p-6 sm:p-8 rounded-3xl max-w-md w-full">
                        <div className="bg-white text-[#1C1714] rounded-2xl p-6 sm:p-7 text-center shadow-xl">
                            <div className="w-12 h-12 rounded-full bg-[#FEE2E2] text-[#DC2626] flex items-center justify-center mx-auto mb-4">
                                <AlertCircle className="w-6 h-6" />
                            </div>

                            <h1 className="text-xl font-bold text-[#1C1714] mb-2">
                                Aset tidak ditemukan
                            </h1>
                            <p className="text-xs sm:text-sm text-[#78716C] leading-relaxed mb-6">
                                QR Code ini belum terdaftar di sistem. Pastikan QR Code pada aset tidak rusak atau buram, lalu coba scan lagi.
                            </p>

                            <div className="space-y-2.5">
                                <Link
                                    to="/scan"
                                    className="w-full py-2.5 px-4 rounded-xl bg-[#C2410C] hover:bg-[#9A3412] text-white text-sm font-semibold transition flex items-center justify-center gap-2"
                                >
                                    <RefreshCw className="w-4 h-4" />
                                    <span>Scan Lagi</span>
                                </Link>
                                <Link
                                    to="/login"
                                    className="w-full py-2.5 px-4 rounded-xl border border-[#D6D3D1] bg-white hover:bg-[#FAF8F6] text-[#1C1714] text-sm font-semibold transition block"
                                >
                                    Kembali ke Halaman Login
                                </Link>
                            </div>
                        </div>
                    </div>
                </main>
            </div>
        );
    }

    if (status === 'error') {
        return (
            <div className="min-h-screen bg-[#F8F6F4] flex flex-col">
                <header className="h-16 bg-[#1A1613] px-5 sm:px-8 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <Link
                            to="/scan"
                            className="w-9 h-9 rounded-full border border-white/25 bg-white/5 hover:bg-white/15 flex items-center justify-center text-white transition shrink-0"
                            aria-label="Kembali ke Halaman Scan"
                            title="Kembali"
                        >
                            <ArrowLeft className="w-4 h-4" />
                        </Link>
                        <BklLogo variant="dark" />
                    </div>
                    <Link
                        to="/scan"
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-white/25 text-white text-xs sm:text-sm font-medium hover:bg-white/10 transition"
                    >
                        <ScanLine className="w-4 h-4" />
                        <span>Scan Aset Lain</span>
                    </Link>
                </header>
                <main className="flex-1 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl border border-[#EAE6E1] p-6 max-w-md w-full text-center">
                        <AlertCircle className="w-10 h-10 text-red-500 mx-auto mb-3" />
                        <h2 className="text-base font-bold text-[#1C1714] mb-1">Gagal Memuat Data</h2>
                        <p className="text-sm text-[#78716C] mb-5">{errorMessage}</p>
                        <button
                            type="button"
                            onClick={fetchPublicAsset}
                            className="px-5 py-2.5 rounded-xl bg-[#C2410C] hover:bg-[#9A3412] text-white text-sm font-semibold transition cursor-pointer"
                        >
                            Coba Lagi
                        </button>
                    </div>
                </main>
            </div>
        );
    }

    const locationText = asset?.location
        ? asset.location.building_floor
            ? `${asset.location.name} (${asset.location.building_floor})`
            : asset.location.name
        : '-';

    const detailRows = [
        { label: 'Kode Aset', value: asset?.asset_code || '-' },
        { label: 'Kategori', value: asset?.category?.name || '-' },
        { label: 'Merek', value: getBrandFromSpecs(asset?.public_specifications) },
        { label: 'Spesifikasi', value: getSpecSummary(asset?.public_specifications) },
        { label: 'Tanggal Pembelian', value: '-' },
        { label: 'Lokasi', value: locationText },
        { label: 'Pengguna', value: asset?.assigned_to?.name || '-' },
        { label: 'Kondisi', value: mapStatusToUiCondition(asset?.status) },
    ];

    const photosList = Array.isArray(asset?.photos) ? asset.photos : [];
    const mainPhotoSrc = resolveAssetPhotoUrl(selectedPhotoUrl);

    return (
        <div className="min-h-screen bg-[#F8F6F4] flex flex-col">
            <header className="h-16 bg-[#1A1613] px-5 sm:px-8 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-3">
                    <Link
                        to="/scan"
                        className="w-9 h-9 rounded-full border border-white/25 bg-white/5 hover:bg-white/15 flex items-center justify-center text-white transition shrink-0"
                        aria-label="Kembali ke Halaman Scan"
                        title="Kembali"
                    >
                        <ArrowLeft className="w-4 h-4" />
                    </Link>
                    <BklLogo variant="dark" />
                </div>
                <Link
                    to="/scan"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-white/25 text-white text-xs sm:text-sm font-medium hover:bg-white/10 transition"
                >
                    <ScanLine className="w-4 h-4" />
                    <span>Scan Aset Lain</span>
                </Link>
            </header>

            <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
                <div className="mb-5 px-4 py-3 rounded-xl bg-[#E8F8EE] border border-[#BBF7D0] text-[#15803D] text-sm font-medium flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-[#16A34A]" />
                    <span>Aset ditemukan!</span>
                </div>

                <div className="bg-white rounded-2xl border border-[#EAE6E1] p-5 sm:p-8 shadow-xs">
                    <div className="flex flex-col md:flex-row gap-6 md:gap-8 items-start">
                        {/* Foto utama aset & galeri foto detail */}
                        <div className="w-full md:w-52 shrink-0">
                            <div className="w-full aspect-square rounded-xl overflow-hidden border border-[#EAE6E1]">
                                {mainPhotoSrc ? (
                                    <img
                                        src={mainPhotoSrc}
                                        alt={asset.name}
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    <AssetLaptopIllustration className="w-full h-full" />
                                )}
                            </div>

                            {photosList.length > 1 && (
                                <div className="grid grid-cols-4 gap-2 mt-2.5">
                                    {photosList.map((photo, idx) => {
                                        const isSelected = selectedPhotoUrl === photo.photo_url;
                                        return (
                                            <button
                                                key={idx}
                                                type="button"
                                                onClick={() => setSelectedPhotoUrl(photo.photo_url)}
                                                className={`aspect-square rounded-lg overflow-hidden border-2 cursor-pointer ${
                                                    isSelected ? 'border-[#C2410C]' : 'border-[#EAE6E1]'
                                                }`}
                                            >
                                                <img
                                                    src={resolveAssetPhotoUrl(photo.photo_url)}
                                                    alt={photo.caption || `Foto ${idx + 1}`}
                                                    className="w-full h-full object-cover"
                                                />
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        <div className="flex-1 w-full">
                            <div className="flex flex-wrap items-center gap-3 mb-5">
                                <h1 className="text-xl sm:text-2xl font-bold text-[#1C1714]">
                                    {asset?.name || '-'}
                                </h1>
                                <ConditionBadge status={asset?.status} />
                            </div>

                            <dl className="divide-y divide-[#F1EFEA]">
                                {detailRows.map((row) => (
                                    <div
                                        key={row.label}
                                        className="py-3 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4 text-sm"
                                    >
                                        <dt className="sm:col-span-4 text-[#78716C]">{row.label}</dt>
                                        <dd className="sm:col-span-8 font-semibold text-[#1C1714]">
                                            {row.value}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                        </div>
                    </div>
                </div>

                <div className="mt-5">
                    <Link
                        to="/scan"
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#C2410C] hover:bg-[#9A3412] text-white text-sm font-semibold transition w-full sm:w-auto"
                    >
                        <ScanLine className="w-4 h-4" />
                        <span>Scan Aset Lain</span>
                    </Link>
                </div>
            </main>
        </div>
    );
}
