import React, { useState, useEffect, useCallback } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
    Plus,
    Search,
    Eye,
    Pencil,
    Trash2,
    AlertCircle,
    CheckCircle2,
    Loader2,
    X,
    FileSpreadsheet,
    FileText,
} from 'lucide-react';
import assetService from '../../services/assetService';
import categoryService from '../../services/categoryService';
import ConditionBadge from '../../components/ConditionBadge';
import AssetLaptopIllustration from '../../components/AssetLaptopIllustration';
import {
    CONDITION_GROUPS,
    formatRupiah,
    formatTanggalIndonesia,
    getApiErrorMessage,
    getBackendStatusLabel,
    getBrandFromSpecs,
    getSpecSummary,
    resolveAssetPhotoUrl,
} from '../../utils/assetHelpers';

const PER_PAGE = 10;

export default function AssetsPage() {
    const [searchParams, setSearchParams] = useSearchParams();
    const location = useLocation();
    const navigate = useNavigate();

    // Nilai awal filter dapat berasal dari URL (?search=... atau ?kondisi=...)
    const [searchInput, setSearchInput] = useState(() => searchParams.get('search') || '');
    const [categoryInput, setCategoryInput] = useState(() => searchParams.get('category_id') || '');
    const [conditionInput, setConditionInput] = useState(() => searchParams.get('kondisi') || '');

    // Filter aktif yang sedang diterapkan ke tabel
    const [activeFilter, setActiveFilter] = useState({
        search: searchParams.get('search') || '',
        categoryId: searchParams.get('category_id') || '',
        condition: searchParams.get('kondisi') || '',
    });

    const [currentPage, setCurrentPage] = useState(1);
    const [assets, setAssets] = useState([]);
    const [meta, setMeta] = useState({ current_page: 1, per_page: PER_PAGE, total: 0, last_page: 1 });
    const [categories, setCategories] = useState([]);

    const [isLoading, setIsLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState('');
    const [notification, setNotification] = useState(() => location.state?.notification || null);

    // State dialog konfirmasi hapus aset
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState('');

    // State proses Export Excel & PDF
    const [isExporting, setIsExporting] = useState(false);

    // Sinkronkan filter bila query URL berubah (misal dari kolom pencarian Header atas)
    useEffect(() => {
        const urlSearch = searchParams.get('search') || '';
        const urlKondisi = searchParams.get('kondisi') || '';
        const urlCat = searchParams.get('category_id') || '';

        setSearchInput(urlSearch);
        setConditionInput(urlKondisi);
        setCategoryInput(urlCat);
        setActiveFilter({ search: urlSearch, categoryId: urlCat, condition: urlKondisi });
        setCurrentPage(1);
    }, [searchParams]);

    // Muat daftar kategori untuk dropdown filter
    useEffect(() => {
        categoryService
            .getAllOptions()
            .then((res) => {
                setCategories(res?.data || []);
            })
            .catch(() => {
                // Dropdown tetap tampil dengan opsi "Semua Kategori"
            });
    }, []);

    // Muat daftar aset dari backend sesuai filter & halaman
    const fetchAssets = useCallback(async () => {
        setIsLoading(true);
        setErrorMessage('');

        try {
            const baseParams = {};
            if (activeFilter.search.trim()) baseParams.search = activeFilter.search.trim();
            if (activeFilter.categoryId) baseParams.category_id = activeFilter.categoryId;

            const statuses = activeFilter.condition
                ? CONDITION_GROUPS[activeFilter.condition] || []
                : [];

            if (statuses.length === 0) {
                // Tanpa filter kondisi -> gunakan paginasi langsung dari backend
                const res = await assetService.getAssets({
                    ...baseParams,
                    page: currentPage,
                    per_page: PER_PAGE,
                });
                setAssets(res?.data || []);
                setMeta(res?.meta || { current_page: 1, per_page: PER_PAGE, total: 0, last_page: 1 });
            } else if (statuses.length === 1) {
                // Kondisi 1 status backend (misal Rusak -> rusak_berat) -> paginasi backend
                const res = await assetService.getAssets({
                    ...baseParams,
                    status: statuses[0],
                    page: currentPage,
                    per_page: PER_PAGE,
                });
                setAssets(res?.data || []);
                setMeta(res?.meta || { current_page: 1, per_page: PER_PAGE, total: 0, last_page: 1 });
            } else {
                // Kondisi gabungan 2 status backend (misal Baik = baik + disimpan) -> ambil lalu gabung di frontend
                const responses = await Promise.all(
                    statuses.map((st) =>
                        assetService.getAssets({ ...baseParams, status: st, per_page: 100 })
                    )
                );

                const merged = [];
                responses.forEach((res) => {
                    if (Array.isArray(res?.data)) merged.push(...res.data);
                });
                merged.sort((a, b) => b.id - a.id);

                const total = merged.length;
                const lastPage = Math.max(1, Math.ceil(total / PER_PAGE));
                const safePage = Math.min(currentPage, lastPage);
                const startIndex = (safePage - 1) * PER_PAGE;

                setAssets(merged.slice(startIndex, startIndex + PER_PAGE));
                setMeta({
                    current_page: safePage,
                    per_page: PER_PAGE,
                    total,
                    last_page: lastPage,
                });
            }
        } catch (err) {
            setErrorMessage(getApiErrorMessage(err, 'Gagal memuat data aset.'));
            setAssets([]);
        } finally {
            setIsLoading(false);
        }
    }, [activeFilter, currentPage]);

    useEffect(() => {
        fetchAssets();
    }, [fetchAssets]);

    // Menjalankan filter saat tombol Filter atau Enter ditekan
    const handleApplyFilter = (e) => {
        e.preventDefault();
        const nextParams = {};
        if (searchInput.trim()) nextParams.search = searchInput.trim();
        if (categoryInput) nextParams.category_id = categoryInput;
        if (conditionInput) nextParams.kondisi = conditionInput;

        setSearchParams(nextParams);
        setActiveFilter({
            search: searchInput.trim(),
            categoryId: categoryInput,
            condition: conditionInput,
        });
        setCurrentPage(1);
    };

    // Menghapus aset setelah konfirmasi dialog
    const handleConfirmDelete = async () => {
        if (!deleteTarget || isDeleting) return;
        setIsDeleting(true);
        setDeleteError('');

        try {
            await assetService.deleteAsset(deleteTarget.id);
            setNotification({
                type: 'success',
                message: `Aset "${deleteTarget.name}" berhasil dihapus.`,
            });
            setDeleteTarget(null);

            if (assets.length === 1 && currentPage > 1) {
                setCurrentPage((prev) => prev - 1);
            } else {
                fetchAssets();
            }
        } catch (err) {
            setDeleteError(getApiErrorMessage(err, 'Gagal menghapus aset.'));
        } finally {
            setIsDeleting(false);
        }
    };

    // Mengambil seluruh data aset sesuai filter aktif untuk keperluan Export Excel & PDF
    const fetchAllMatchingAssets = async () => {
        const baseParams = {};
        if (activeFilter.search.trim()) baseParams.search = activeFilter.search.trim();
        if (activeFilter.categoryId) baseParams.category_id = activeFilter.categoryId;

        const statuses = activeFilter.condition
            ? CONDITION_GROUPS[activeFilter.condition] || []
            : [];

        const collected = [];
        if (statuses.length === 0) {
            const first = await assetService.getAssets({ ...baseParams, page: 1, per_page: 100 });
            if (Array.isArray(first?.data)) collected.push(...first.data);
            const lastPage = first?.meta?.last_page || 1;
            for (let p = 2; p <= lastPage; p++) {
                const next = await assetService.getAssets({ ...baseParams, page: p, per_page: 100 });
                if (Array.isArray(next?.data)) collected.push(...next.data);
            }
        } else {
            for (const st of statuses) {
                const first = await assetService.getAssets({
                    ...baseParams,
                    status: st,
                    page: 1,
                    per_page: 100,
                });
                if (Array.isArray(first?.data)) collected.push(...first.data);
                const lastPage = first?.meta?.last_page || 1;
                for (let p = 2; p <= lastPage; p++) {
                    const next = await assetService.getAssets({
                        ...baseParams,
                        status: st,
                        page: p,
                        per_page: 100,
                    });
                    if (Array.isArray(next?.data)) collected.push(...next.data);
                }
            }
            collected.sort((a, b) => b.id - a.id);
        }

        return collected;
    };

    // Export data aset ke file CSV yang dapat langsung dibuka di Microsoft Excel
    const handleExportExcel = async () => {
        if (isExporting) return;
        setIsExporting(true);
        try {
            const allRows = await fetchAllMatchingAssets();
            if (allRows.length === 0) {
                setNotification({ type: 'error', message: 'Tidak ada data aset untuk diexport.' });
                return;
            }

            const escapeCsv = (val) => {
                const text = String(val ?? '-').replace(/"/g, '""');
                return `"${text}"`;
            };

            const headers = [
                'No',
                'Kode Aset',
                'Nama Aset',
                'Kategori',
                'Merek',
                'Spesifikasi',
                'Tanggal Pembelian',
                'Harga',
                'Lokasi',
                'Pengguna',
                'Kondisi',
            ];

            const lines = [headers.map(escapeCsv).join(',')];
            allRows.forEach((asset, index) => {
                const row = [
                    index + 1,
                    asset.asset_code || '-',
                    asset.name || '-',
                    asset.category?.name || '-',
                    getBrandFromSpecs(asset.specifications),
                    getSpecSummary(asset.specifications),
                    formatTanggalIndonesia(asset.procurement_date),
                    formatRupiah(asset.specifications?.price),
                    asset.location?.name || '-',
                    asset.person?.name || '-',
                    getBackendStatusLabel(asset.status),
                ];
                lines.push(row.map(escapeCsv).join(','));
            });

            // Tambahkan UTF-8 BOM agar karakter dan kolom terbaca rapi di Excel
            const csvContent = `\uFEFF${lines.join('\r\n')}`;
            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            const dateTag = new Date().toISOString().split('T')[0];
            link.href = url;
            link.download = `data-aset-bkl-${dateTag}.csv`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);

            setNotification({
                type: 'success',
                message: `Berhasil mengexport ${allRows.length} data aset ke Excel (.csv).`,
            });
        } catch (err) {
            setNotification({
                type: 'error',
                message: getApiErrorMessage(err, 'Gagal mengexport data ke Excel.'),
            });
        } finally {
            setIsExporting(false);
        }
    };

    // Export data aset ke file PDF dan langsung unduh ke perangkat
    const handleExportPdf = async () => {
        if (isExporting) return;
        setIsExporting(true);
        try {
            const allRows = await fetchAllMatchingAssets();
            if (allRows.length === 0) {
                setNotification({ type: 'error', message: 'Tidak ada data aset untuk diexport.' });
                return;
            }

            const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
            const dateTag = new Date().toISOString().split('T')[0];

            // Judul laporan di bagian atas PDF
            doc.setFontSize(14);
            doc.setTextColor(28, 23, 20);
            doc.text('Laporan Data Aset - PT. Banyan Koalindo Lestari', 14, 15);

            doc.setFontSize(9);
            doc.setTextColor(120, 113, 108);
            doc.text(
                `Tanggal Export: ${formatTanggalIndonesia(new Date().toISOString())}  |  Total: ${allRows.length} aset`,
                14,
                21
            );

            const tableRows = allRows.map((asset, index) => [
                index + 1,
                asset.asset_code || '-',
                asset.name || '-',
                asset.category?.name || '-',
                getBrandFromSpecs(asset.specifications),
                getSpecSummary(asset.specifications),
                formatTanggalIndonesia(asset.procurement_date),
                formatRupiah(asset.specifications?.price),
                asset.location?.name || '-',
                asset.person?.name || '-',
                getBackendStatusLabel(asset.status),
            ]);

            autoTable(doc, {
                startY: 26,
                head: [[
                    'No',
                    'Kode Aset',
                    'Nama Aset',
                    'Kategori',
                    'Merek',
                    'Spesifikasi',
                    'Tgl Beli',
                    'Harga',
                    'Lokasi',
                    'Pengguna',
                    'Kondisi',
                ]],
                body: tableRows,
                styles: {
                    fontSize: 8,
                    cellPadding: 2.5,
                    textColor: [28, 23, 20],
                },
                headStyles: {
                    fillColor: [240, 93, 36], // Oranye BKL #F05D24
                    textColor: [255, 255, 255],
                    fontStyle: 'bold',
                },
                alternateRowStyles: {
                    fillColor: [250, 248, 246],
                },
                margin: { left: 14, right: 14 },
            });

            doc.save(`data-aset-bkl-${dateTag}.pdf`);

            setNotification({
                type: 'success',
                message: `Berhasil mengunduh ${allRows.length} data aset dalam format PDF.`,
            });
        } catch (err) {
            setNotification({
                type: 'error',
                message: getApiErrorMessage(err, 'Gagal mengexport data ke PDF.'),
            });
        } finally {
            setIsExporting(false);
        }
    };

    // Hitung rentang tampilan "Menampilkan X–Y dari Z data"
    const startItem = meta.total === 0 ? 0 : (meta.current_page - 1) * meta.per_page + 1;
    const endItem = Math.min(meta.current_page * meta.per_page, meta.total);

    const pageNumbers = [];
    for (let i = 1; i <= (meta.last_page || 1); i++) {
        pageNumbers.push(i);
    }

    return (
        <div className="space-y-5">
            {/* Baris Header Halaman */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-[#1C1714] tracking-tight">Data Aset</h1>
                    <p className="text-sm text-[#78716C] mt-0.5">Kelola seluruh data aset perusahaan</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                    <button
                        type="button"
                        onClick={handleExportExcel}
                        disabled={isExporting}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#D6D3D1] bg-white hover:bg-[#FAF8F6] text-[#15803D] text-xs sm:text-sm font-semibold transition cursor-pointer disabled:opacity-60"
                    >
                        <FileSpreadsheet className="w-4 h-4" />
                        <span>Export Excel</span>
                    </button>

                    <button
                        type="button"
                        onClick={handleExportPdf}
                        disabled={isExporting}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#D6D3D1] bg-white hover:bg-[#FAF8F6] text-[#B91C1C] text-xs sm:text-sm font-semibold transition cursor-pointer disabled:opacity-60"
                    >
                        <FileText className="w-4 h-4" />
                        <span>Export PDF</span>
                    </button>

                    <Link
                        to="/admin/assets/create"
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs sm:text-sm font-semibold transition"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Tambah Aset</span>
                    </Link>
                </div>
            </div>

            {/* Notifikasi sukses/error */}
            {notification && (
                <div
                    className={`px-4 py-3 rounded-xl border flex items-center justify-between gap-3 text-sm font-medium ${
                        notification.type === 'success'
                            ? 'bg-[#E8F8EE] border-[#BBF7D0] text-[#15803D]'
                            : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
                    }`}
                >
                    <div className="flex items-center gap-2">
                        {notification.type === 'success' ? (
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                        ) : (
                            <AlertCircle className="w-4 h-4 shrink-0" />
                        )}
                        <span>{notification.message}</span>
                    </div>
                    <button
                        type="button"
                        onClick={() => setNotification(null)}
                        className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
                        aria-label="Tutup notifikasi"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>
            )}

            {/* Kartu utama: Filter + Tabel + Paginasi */}
            <div className="bg-white rounded-2xl border border-[#EAE6E1] overflow-hidden">
                {/* Bar Filter */}
                <form
                    onSubmit={handleApplyFilter}
                    className="p-4 sm:p-5 border-b border-[#EAE6E1] flex flex-col lg:flex-row items-stretch lg:items-center gap-3"
                >
                    <div className="relative flex-1">
                        <Search className="w-4 h-4 text-[#A8A29E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                            type="text"
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            placeholder="Cari nama atau kode aset..."
                            className="w-full pl-10 pr-4 py-2 rounded-xl border border-[#D6D3D1] text-sm text-[#1C1714] placeholder:text-[#A8A29E] focus:outline-none focus:border-[#C2410C]"
                        />
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                        <select
                            value={categoryInput}
                            onChange={(e) => setCategoryInput(e.target.value)}
                            className="px-3.5 py-2 rounded-xl border border-[#D6D3D1] bg-white text-sm text-[#1C1714] focus:outline-none focus:border-[#C2410C]"
                            aria-label="Filter Kategori"
                        >
                            <option value="">Semua Kategori</option>
                            {categories.map((cat) => (
                                <option key={cat.id} value={cat.id}>
                                    {cat.name}
                                </option>
                            ))}
                        </select>

                        <select
                            value={conditionInput}
                            onChange={(e) => setConditionInput(e.target.value)}
                            className="px-3.5 py-2 rounded-xl border border-[#D6D3D1] bg-white text-sm text-[#1C1714] focus:outline-none focus:border-[#C2410C]"
                            aria-label="Filter Kondisi"
                        >
                            <option value="">Semua Kondisi</option>
                            <option value="Baik">Baik</option>
                            <option value="Perlu Perawatan">Perlu Perawatan</option>
                            <option value="Rusak">Rusak</option>
                        </select>

                        <button
                            type="submit"
                            className="px-5 py-2 rounded-xl bg-[#C2410C] hover:bg-[#9A3412] text-white text-sm font-semibold transition cursor-pointer shrink-0"
                        >
                            Filter
                        </button>
                    </div>
                </form>

                {/* Error State */}
                {errorMessage && (
                    <div className="p-8 text-center">
                        <AlertCircle className="w-9 h-9 text-red-500 mx-auto mb-2" />
                        <p className="text-sm font-medium text-[#1C1714] mb-1">Gagal Memuat Data Aset</p>
                        <p className="text-xs text-[#78716C] mb-4">{errorMessage}</p>
                        <button
                            type="button"
                            onClick={fetchAssets}
                            className="px-4 py-2 rounded-xl bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-semibold cursor-pointer"
                        >
                            Coba Lagi
                        </button>
                    </div>
                )}

                {/* Tabel Aset */}
                {!errorMessage && (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm border-collapse">
                            <thead>
                                <tr className="bg-[#FAF8F6] text-[11px] uppercase tracking-wider text-[#78716C] border-b border-[#EAE6E1]">
                                    <th className="py-3.5 px-5 font-semibold">Kode Aset</th>
                                    <th className="py-3.5 px-5 font-semibold">Nama Aset</th>
                                    <th className="py-3.5 px-5 font-semibold">Kategori</th>
                                    <th className="py-3.5 px-5 font-semibold">Kondisi</th>
                                    <th className="py-3.5 px-5 font-semibold">Lokasi</th>
                                    <th className="py-3.5 px-5 font-semibold text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F1EFEA]">
                                {isLoading ? (
                                    <tr>
                                        <td colSpan={6} className="py-12 text-center text-sm text-[#78716C]">
                                            <Loader2 className="w-6 h-6 text-[#C2410C] animate-spin mx-auto mb-2" />
                                            Memuat data aset...
                                        </td>
                                    </tr>
                                ) : assets.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="py-12 text-center text-sm text-[#78716C]">
                                            {activeFilter.search || activeFilter.categoryId || activeFilter.condition
                                                ? 'Aset tidak ditemukan sesuai pencarian atau filter.'
                                                : 'Belum ada data aset.'}
                                        </td>
                                    </tr>
                                ) : (
                                    assets.map((asset) => {
                                        const thumbUrl = resolveAssetPhotoUrl(asset.primary_photo?.photo_url);
                                        return (
                                            <tr key={asset.id} className="hover:bg-[#FAF8F6]/70 transition-colors">
                                                <td className="py-3.5 px-5 font-medium text-[#1C1714] whitespace-nowrap">
                                                    <div className="inline-flex items-center gap-3">
                                                        <span className="w-9 h-9 rounded-lg overflow-hidden shrink-0 border border-[#EAE6E1]">
                                                            {thumbUrl ? (
                                                                <img
                                                                    src={thumbUrl}
                                                                    alt={asset.name}
                                                                    className="w-full h-full object-cover"
                                                                />
                                                            ) : (
                                                                <AssetLaptopIllustration className="w-full h-full p-1" />
                                                            )}
                                                        </span>
                                                        <span>{asset.asset_code}</span>
                                                    </div>
                                                </td>
                                                <td className="py-3.5 px-5 text-[#1C1714] font-medium">
                                                    {asset.name}
                                                </td>
                                                <td className="py-3.5 px-5 text-[#57534E]">
                                                    {asset.category?.name || '-'}
                                                </td>
                                                <td className="py-3.5 px-5">
                                                    <ConditionBadge status={asset.status} />
                                                </td>
                                                <td className="py-3.5 px-5 text-[#57534E]">
                                                    {asset.location?.name || '-'}
                                                </td>
                                                <td className="py-3.5 px-5">
                                                    <div className="flex items-center justify-end gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => navigate(`/admin/assets/${asset.id}`)}
                                                            className="w-8 h-8 rounded-lg border border-[#E7E2DC] bg-white hover:bg-[#FAF8F6] text-[#57534E] flex items-center justify-center transition cursor-pointer"
                                                            title="Lihat Detail"
                                                            aria-label="Lihat Detail"
                                                        >
                                                            <Eye className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => navigate(`/admin/assets/${asset.id}/edit`)}
                                                            className="w-8 h-8 rounded-lg border border-[#E7E2DC] bg-white hover:bg-[#FAF8F6] text-[#57534E] flex items-center justify-center transition cursor-pointer"
                                                            title="Edit Aset"
                                                            aria-label="Edit Aset"
                                                        >
                                                            <Pencil className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setDeleteError('');
                                                                setDeleteTarget(asset);
                                                            }}
                                                            className="w-8 h-8 rounded-lg border border-[#E7E2DC] bg-white hover:bg-red-50 text-[#DC2626] flex items-center justify-center transition cursor-pointer"
                                                            title="Hapus Aset"
                                                            aria-label="Hapus Aset"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Bar Footer Paginasi */}
                {!errorMessage && !isLoading && meta.total > 0 && (
                    <div className="px-5 py-4 border-t border-[#EAE6E1] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#78716C]">
                        <span>
                            Menampilkan {startItem}–{endItem} dari {meta.total} data
                        </span>

                        <div className="flex items-center gap-1.5 flex-wrap">
                            {pageNumbers.map((pageNum) => (
                                <button
                                    key={pageNum}
                                    type="button"
                                    onClick={() => setCurrentPage(pageNum)}
                                    className={`w-8 h-8 rounded-lg text-xs font-semibold transition cursor-pointer ${
                                        pageNum === meta.current_page
                                            ? 'bg-[#C2410C] text-white'
                                            : 'border border-[#E7E2DC] bg-white text-[#57534E] hover:bg-[#FAF8F6]'
                                    }`}
                                >
                                    {pageNum}
                                </button>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* Dialog Konfirmasi Hapus Aset */}
            {deleteTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
                    <div className="bg-white rounded-2xl border border-[#EAE6E1] shadow-xl max-w-sm w-full p-6 text-center">
                        <div className="w-12 h-12 rounded-2xl bg-[#FEE2E2] text-[#DC2626] flex items-center justify-center mx-auto mb-4">
                            <Trash2 className="w-5 h-5" />
                        </div>
                        <h3 className="text-lg font-bold text-[#1C1714] mb-1">Hapus aset ini?</h3>
                        <p className="text-sm text-[#78716C] mb-4">
                            Aset <strong>{deleteTarget.name}</strong> ({deleteTarget.asset_code}) akan dihapus dari daftar aktif.
                        </p>

                        {deleteError && (
                            <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl p-2.5 mb-4">
                                {deleteError}
                            </p>
                        )}

                        <div className="flex gap-2.5">
                            <button
                                type="button"
                                onClick={() => !isDeleting && setDeleteTarget(null)}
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
