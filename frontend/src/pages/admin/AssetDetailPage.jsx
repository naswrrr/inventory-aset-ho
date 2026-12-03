import React, { useEffect, useState, useRef, useCallback } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
    ChevronLeft,
    Printer,
    Download,
    Pencil,
    Trash2,
    AlertCircle,
    CheckCircle2,
    Loader2,
    ImagePlus,
    Star,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import assetService from '../../services/assetService';
import AssetLaptopIllustration from '../../components/AssetLaptopIllustration';
import ConditionBadge from '../../components/ConditionBadge';
import PrintQrLabel from '../../components/PrintQrLabel';
import {
    buildQrScanUrl,
    downloadQrPngFromSvg,
    formatRupiah,
    formatTanggalIndonesia,
    getApiErrorMessage,
    getBackendStatusLabel,
    getBrandFromSpecs,
    getSpecSummary,
    resolveAssetPhotoUrl,
} from '../../utils/assetHelpers';

export default function AssetDetailPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const location = useLocation();
    const [searchParams] = useSearchParams();
    const qrWrapperRef = useRef(null);

    const [asset, setAsset] = useState(null);
    const [activePhotoId, setActivePhotoId] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState('');
    const [notification, setNotification] = useState(() => location.state?.notification || null);
    const [photoBusy, setPhotoBusy] = useState(false);

    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState('');

    const fetchDetail = useCallback(async () => {
        setIsLoading(true);
        setErrorMessage('');
        try {
            const res = await assetService.getAsset(id);
            if (res && res.data) {
                setAsset(res.data);
                const photos = Array.isArray(res.data.photos) ? res.data.photos : [];
                const primary = photos.find((p) => p.is_primary) || photos[0] || null;
                setActivePhotoId(primary?.id || null);
            } else {
                setErrorMessage('Aset tidak ditemukan.');
            }
        } catch (err) {
            setErrorMessage(getApiErrorMessage(err, 'Gagal memuat detail aset.'));
        } finally {
            setIsLoading(false);
        }
    }, [id]);

    useEffect(() => {
        fetchDetail();
    }, [fetchDetail]);

    useEffect(() => {
        if (!isLoading && asset && searchParams.get('print') === '1') {
            const timer = setTimeout(() => {
                window.print();
            }, 250);
            return () => clearTimeout(timer);
        }
    }, [isLoading, asset, searchParams]);

    // Upload foto tambahan langsung dari halaman Detail Aset
    const handleAddPhotos = async (e) => {
        const files = Array.from(e.target.files || []);
        e.target.value = '';
        if (files.length === 0 || photoBusy) return;

        setPhotoBusy(true);
        try {
            for (const file of files) {
                await assetService.uploadAssetPhoto(id, file);
            }
            setNotification({ type: 'success', message: 'Foto aset berhasil diunggah.' });
            await fetchDetail();
        } catch (err) {
            setNotification({
                type: 'error',
                message: getApiErrorMessage(err, 'Gagal mengunggah foto aset.'),
            });
        } finally {
            setPhotoBusy(false);
        }
    };

    const handleSetPrimaryPhoto = async (photoId) => {
        if (photoBusy) return;
        setPhotoBusy(true);
        try {
            await assetService.setPrimaryAssetPhoto(id, photoId);
            setNotification({ type: 'success', message: 'Foto utama aset berhasil diperbarui.' });
            await fetchDetail();
        } catch (err) {
            setNotification({
                type: 'error',
                message: getApiErrorMessage(err, 'Gagal mengubah foto utama.'),
            });
        } finally {
            setPhotoBusy(false);
        }
    };

    const handleDeletePhoto = async (photoId) => {
        if (photoBusy) return;
        setPhotoBusy(true);
        try {
            await assetService.deleteAssetPhoto(id, photoId);
            setNotification({ type: 'success', message: 'Foto aset berhasil dihapus.' });
            await fetchDetail();
        } catch (err) {
            setNotification({
                type: 'error',
                message: getApiErrorMessage(err, 'Gagal menghapus foto.'),
            });
        } finally {
            setPhotoBusy(false);
        }
    };

    const handleDownloadQr = () => {
        const svgEl = qrWrapperRef.current?.querySelector('svg');
        downloadQrPngFromSvg(svgEl, asset?.name, asset?.asset_code);
    };

    const handleConfirmDelete = async () => {
        if (isDeleting) return;
        setIsDeleting(true);
        setDeleteError('');
        try {
            await assetService.deleteAsset(id);
            navigate('/admin/assets', {
                state: {
                    notification: {
                        type: 'success',
                        message: `Aset "${asset?.name}" berhasil dihapus.`,
                    },
                },
                replace: true,
            });
        } catch (err) {
            setDeleteError(getApiErrorMessage(err, 'Gagal menghapus aset.'));
            setIsDeleting(false);
        }
    };

    if (isLoading) {
        return (
            <div className="py-20 flex flex-col items-center justify-center text-center">
                <Loader2 className="w-8 h-8 text-[#C2410C] animate-spin mb-2" />
                <p className="text-sm text-[#78716C]">Memuat detail aset...</p>
            </div>
        );
    }

    if (errorMessage || !asset) {
        return (
            <div className="space-y-4">
                <Link
                    to="/admin/assets"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#C2410C] hover:underline"
                >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Kembali ke Data Aset</span>
                </Link>
                <div className="bg-white rounded-2xl border border-[#EAE6E1] p-8 text-center">
                    <AlertCircle className="w-10 h-10 text-red-500 mx-auto mb-3" />
                    <p className="text-sm font-semibold text-[#1C1714] mb-1">Aset Tidak Dapat Ditampilkan</p>
                    <p className="text-xs text-[#78716C]">{errorMessage || 'Aset tidak ditemukan.'}</p>
                </div>
            </div>
        );
    }

    const qrUrl = buildQrScanUrl(asset.qr_token);
    const photos = Array.isArray(asset.photos) ? asset.photos : [];
    const activePhoto = photos.find((p) => p.id === activePhotoId) || asset.primary_photo || photos[0] || null;
    const activePhotoUrl = resolveAssetPhotoUrl(activePhoto?.photo_url);

    const locationText = asset.location
        ? asset.location.building_floor
            ? `${asset.location.name} (${asset.location.building_floor})`
            : asset.location.name
        : '-';

    const detailRows = [
        { label: 'Kode Aset', value: asset.asset_code || '-' },
        { label: 'Kategori', value: asset.category?.name || '-' },
        { label: 'Merek', value: getBrandFromSpecs(asset.specifications) },
        { label: 'Spesifikasi', value: getSpecSummary(asset.specifications) },
        { label: 'Tanggal Pembelian', value: formatTanggalIndonesia(asset.procurement_date) },
        { label: 'Harga', value: formatRupiah(asset.specifications?.price) },
        { label: 'Lokasi', value: locationText },
        { label: 'Pengguna', value: asset.person?.name || '-' },
        { label: 'Kondisi', value: getBackendStatusLabel(asset.status) },
    ];

    return (
        <div className="space-y-5">
            <div>
                <h1 className="text-2xl font-bold text-[#1C1714] tracking-tight">Detail Aset</h1>
                <p className="text-sm text-[#78716C] mt-0.5">Informasi lengkap aset</p>
                <Link
                    to="/admin/assets"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#C2410C] hover:underline mt-4"
                >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Kembali ke Data Aset</span>
                </Link>
            </div>

            {notification && (
                <div
                    className={`px-4 py-3 rounded-xl border text-sm font-medium flex items-center gap-2 ${
                        notification.type === 'error'
                            ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
                            : 'bg-[#E8F8EE] border-[#BBF7D0] text-[#15803D]'
                    }`}
                >
                    {notification.type === 'error' ? (
                        <AlertCircle className="w-4 h-4 shrink-0" />
                    ) : (
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                    )}
                    <span>{notification.message}</span>
                </div>
            )}

            <div className="bg-white rounded-2xl border border-[#EAE6E1] p-6 sm:p-8">
                <div className="flex flex-col md:flex-row gap-8 items-start">
                    {/* Kolom kiri: Foto Utama + Galeri Foto + QR Code + Cetak & Download QR */}
                    <div className="w-full md:w-56 shrink-0 flex flex-col items-center">
                        <div className="w-full aspect-square rounded-xl overflow-hidden mb-3 border border-[#EAE6E1]">
                            {activePhotoUrl ? (
                                <img
                                    src={activePhotoUrl}
                                    alt={asset.name}
                                    className="w-full h-full object-cover"
                                />
                            ) : (
                                <AssetLaptopIllustration className="w-full h-full" />
                            )}
                        </div>

                        {/* Galeri thumbnail foto detail laptop jika ada lebih dari 1 foto */}
                        {photos.length > 0 && (
                            <div className="w-full mb-4">
                                <div className="grid grid-cols-4 gap-2">
                                    {photos.map((photo) => {
                                        const isActive = activePhoto?.id === photo.id;
                                        return (
                                            <div key={photo.id} className="relative group">
                                                <button
                                                    type="button"
                                                    onClick={() => setActivePhotoId(photo.id)}
                                                    className={`w-full aspect-square rounded-lg overflow-hidden border-2 transition cursor-pointer ${
                                                        isActive ? 'border-[#C2410C]' : 'border-[#EAE6E1]'
                                                    }`}
                                                >
                                                    <img
                                                        src={resolveAssetPhotoUrl(photo.photo_url)}
                                                        alt={photo.caption || 'Thumbnail'}
                                                        className="w-full h-full object-cover"
                                                    />
                                                </button>
                                                {photo.is_primary && (
                                                    <span
                                                        className="absolute top-0.5 left-0.5 px-1 rounded bg-[#C2410C] text-white text-[9px] font-bold"
                                                        title="Foto Utama"
                                                    >
                                                        Utama
                                                    </span>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>

                                {/* Aksi pada foto yang sedang dipilih */}
                                {activePhoto && (
                                    <div className="flex items-center justify-between gap-2 mt-2">
                                        {!activePhoto.is_primary ? (
                                            <button
                                                type="button"
                                                disabled={photoBusy}
                                                onClick={() => handleSetPrimaryPhoto(activePhoto.id)}
                                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C2410C] hover:underline cursor-pointer disabled:opacity-50"
                                            >
                                                <Star className="w-3 h-3" />
                                                <span>Jadikan Utama</span>
                                            </button>
                                        ) : (
                                            <span className="text-[11px] font-semibold text-[#15803D]">
                                                Foto Utama (Dashboard)
                                            </span>
                                        )}

                                        <button
                                            type="button"
                                            disabled={photoBusy}
                                            onClick={() => handleDeletePhoto(activePhoto.id)}
                                            className="text-[11px] font-semibold text-[#DC2626] hover:underline cursor-pointer disabled:opacity-50"
                                        >
                                            Hapus Foto
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Tombol unggah foto tambahan */}
                        <label className="w-full mb-5 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-dashed border-[#D6D3D1] hover:border-[#C2410C] text-xs font-semibold text-[#57534E] hover:text-[#C2410C] transition cursor-pointer">
                            <ImagePlus className="w-3.5 h-3.5" />
                            <span>{photoBusy ? 'Memproses...' : 'Tambah Foto'}</span>
                            <input
                                type="file"
                                multiple
                                disabled={photoBusy}
                                accept="image/jpeg,image/png,image/webp"
                                onChange={handleAddPhotos}
                                className="hidden"
                            />
                        </label>

                        {/* Gambar QR + Tombol Cetak & Download QR */}
                        {asset.qr_token && (
                            <div className="flex flex-col items-center w-full">
                                <div ref={qrWrapperRef} className="p-2.5 bg-white border border-[#EAE6E1] rounded-xl">
                                    <QRCodeSVG value={qrUrl} size={112} level="M" />
                                </div>
                                <div className="mt-3 flex flex-wrap items-center justify-center gap-2 w-full">
                                    <button
                                        type="button"
                                        onClick={() => window.print()}
                                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#D6D3D1] bg-white hover:bg-[#FAF8F6] text-xs font-semibold text-[#1C1714] transition cursor-pointer"
                                    >
                                        <Printer className="w-3.5 h-3.5" />
                                        <span>Cetak QR</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleDownloadQr}
                                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#D6D3D1] bg-white hover:bg-[#FAF8F6] text-xs font-semibold text-[#1C1714] transition cursor-pointer"
                                    >
                                        <Download className="w-3.5 h-3.5" />
                                        <span>Download QR</span>
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Kolom kanan: Informasi detail & tombol Edit / Hapus */}
                    <div className="flex-1 w-full">
                        <div className="flex flex-wrap items-center gap-3 mb-5">
                            <h2 className="text-xl sm:text-2xl font-bold text-[#1C1714]">{asset.name}</h2>
                            <ConditionBadge status={asset.status} />
                        </div>

                        <dl className="divide-y divide-[#F1EFEA]">
                            {detailRows.map((row) => (
                                <div
                                    key={row.label}
                                    className="py-3 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4 text-sm"
                                >
                                    <dt className="sm:col-span-4 text-[#78716C]">{row.label}</dt>
                                    <dd className="sm:col-span-8 font-semibold text-[#1C1714]">{row.value}</dd>
                                </div>
                            ))}
                        </dl>

                        <div className="flex flex-wrap items-center gap-3 mt-6">
                            <Link
                                to={`/admin/assets/${asset.id}/edit`}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C2410C] hover:bg-[#9A3412] text-white text-sm font-semibold transition"
                            >
                                <Pencil className="w-4 h-4" />
                                <span>Edit Aset</span>
                            </Link>

                            <button
                                type="button"
                                onClick={() => {
                                    setDeleteError('');
                                    setShowDeleteModal(true);
                                }}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#D6D3D1] bg-white hover:bg-red-50 text-[#DC2626] text-sm font-semibold transition cursor-pointer"
                            >
                                <Trash2 className="w-4 h-4" />
                                <span>Hapus</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <PrintQrLabel
                qrToken={asset.qr_token}
                assetName={asset.name}
                assetCode={asset.asset_code}
            />

            {showDeleteModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
                    <div className="bg-white rounded-2xl border border-[#EAE6E1] shadow-xl max-w-sm w-full p-6 text-center">
                        <div className="w-12 h-12 rounded-2xl bg-[#FEE2E2] text-[#DC2626] flex items-center justify-center mx-auto mb-4">
                            <Trash2 className="w-5 h-5" />
                        </div>
                        <h3 className="text-lg font-bold text-[#1C1714] mb-1">Hapus aset ini?</h3>
                        <p className="text-sm text-[#78716C] mb-4">
                            Aset <strong>{asset.name}</strong> ({asset.asset_code}) akan dihapus dari daftar aktif.
                        </p>

                        {deleteError && (
                            <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl p-2.5 mb-4">
                                {deleteError}
                            </p>
                        )}

                        <div className="flex gap-2.5">
                            <button
                                type="button"
                                onClick={() => !isDeleting && setShowDeleteModal(false)}
                                disabled={isDeleting}
                                className="flex-1 py-2.5 rounded-xl border border-[#D6D3D1] bg-white hover:bg-[#FAF8F6] text-sm font-semibold text-[#1C1714] cursor-pointer"
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                onClick={handleConfirmDelete}
                                disabled={isDeleting}
                                className="flex-1 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                            >
                                {isDeleting && <Loader2 className="w-4 h-4 animate-spin" />}
                                <span>Ya, Hapus</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
