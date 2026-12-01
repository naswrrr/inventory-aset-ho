import React, { useState, useEffect, useCallback, useRef } from 'react';
import locationService from '../../services/locationService';
import {
    MapPin,
    Plus,
    Search,
    RefreshCw,
    Edit2,
    Trash2,
    AlertCircle,
    CheckCircle2,
    X,
    Loader2,
    ChevronLeft,
    ChevronRight,
    Package,
    AlertTriangle,
    Building2,
    Clock,
    Layers
} from 'lucide-react';

export default function LocationsPage() {
    // Data State
    const [locations, setLocations] = useState([]);
    const [meta, setMeta] = useState({
        current_page: 1,
        per_page: 10,
        total: 0,
        last_page: 1,
    });

    // Loading & Error State
    const [isLoading, setIsLoading] = useState(true);
    const [tableError, setTableError] = useState(null);

    // Search & Filter State
    const [searchQuery, setSearchQuery] = useState('');
    const [activeSearch, setActiveSearch] = useState('');
    const [currentPage, setCurrentPage] = useState(1);

    // Notification State
    const [notification, setNotification] = useState(null); // { type: 'success'|'error', message: '' }

    // Modal Form State (Tambah / Edit)
    const [isFormModalOpen, setIsFormModalOpen] = useState(false);
    const [editingLocation, setEditingLocation] = useState(null); // null = Tambah, Object = Edit
    const [formData, setFormData] = useState({
        name: '',
        building_floor: '',
        description: '',
    });
    const [formErrors, setFormErrors] = useState({});
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Modal Hapus State
    const [deleteModal, setDeleteModal] = useState({
        isOpen: false,
        location: null,
        isDeleting: false,
        error: '',
    });

    // Ref untuk timer notifikasi
    const notificationTimerRef = useRef(null);

    const showNotification = useCallback((type, message) => {
        if (notificationTimerRef.current) {
            clearTimeout(notificationTimerRef.current);
        }
        setNotification({ type, message });
        notificationTimerRef.current = setTimeout(() => {
            setNotification(null);
        }, 5000);
    }, []);

    useEffect(() => {
        return () => {
            if (notificationTimerRef.current) {
                clearTimeout(notificationTimerRef.current);
            }
        };
    }, []);

    /**
     * Memuat daftar lokasi dari backend
     */
    const fetchLocations = useCallback(async (page = 1, search = '') => {
        setIsLoading(true);
        setTableError(null);

        try {
            const params = {
                page,
                per_page: 10,
            };

            if (search.trim()) {
                params.search = search.trim();
            }

            const response = await locationService.getLocations(params);

            if (response && response.success) {
                setLocations(response.data || []);
                if (response.meta) {
                    setMeta(response.meta);
                }
            } else {
                throw new Error(response?.message || 'Gagal mengambil data lokasi.');
            }
        } catch (err) {
            let errorMsg = 'Terjadi kesalahan saat memuat data lokasi.';
            if (err.response) {
                const status = err.response.status;
                if (status === 401) {
                    errorMsg = 'Sesi login Anda telah berakhir. Silakan login kembali.';
                } else if (status === 403) {
                    errorMsg = 'Akses ditolak. Akun Anda tidak memiliki izin untuk melihat data ini.';
                } else if (status === 429) {
                    errorMsg = 'Terlalu banyak permintaan ke server. Silakan tunggu beberapa saat.';
                } else if (status >= 500) {
                    errorMsg = 'Terjadi gangguan pada server backend (500).';
                } else {
                    errorMsg = err.response.data?.message || errorMsg;
                }
            } else if (err.request) {
                errorMsg = 'Tidak dapat terhubung ke server backend. Periksa koneksi atau status server.';
            }
            setTableError(errorMsg);
        } finally {
            setIsLoading(false);
        }
    }, []);

    // Panggil saat currentPage atau activeSearch berubah
    useEffect(() => {
        fetchLocations(currentPage, activeSearch);
    }, [fetchLocations, currentPage, activeSearch]);

    // Handler Submit Pencarian
    const handleSearchSubmit = (e) => {
        e.preventDefault();
        setCurrentPage(1);
        setActiveSearch(searchQuery);
    };

    // Handler Reset Pencarian
    const handleSearchReset = () => {
        setSearchQuery('');
        setActiveSearch('');
        setCurrentPage(1);
    };

    /**
     * Buka Modal Form Tambah
     */
    const handleOpenCreateModal = () => {
        setEditingLocation(null);
        setFormData({
            name: '',
            building_floor: '',
            description: '',
        });
        setFormErrors({});
        setIsFormModalOpen(true);
    };

    /**
     * Buka Modal Form Edit
     */
    const handleOpenEditModal = (loc) => {
        setEditingLocation(loc);
        setFormData({
            name: loc.name || '',
            building_floor: loc.building_floor || '',
            description: loc.description || '',
        });
        setFormErrors({});
        setIsFormModalOpen(true);
    };

    /**
     * Tutup Modal Form
     */
    const handleCloseFormModal = () => {
        if (isSubmitting) return;
        setIsFormModalOpen(false);
        setEditingLocation(null);
        setFormErrors({});
    };

    /**
     * Submit Form Tambah / Edit Lokasi
     */
    const handleFormSubmit = async (e) => {
        e.preventDefault();
        setFormErrors({});

        // Validasi Sisi Klien Sederhana
        const errors = {};
        if (!formData.name.trim()) {
            errors.name = 'Nama lokasi wajib diisi.';
        } else if (formData.name.trim().length > 100) {
            errors.name = 'Nama lokasi maksimal 100 karakter.';
        }

        if (formData.building_floor && formData.building_floor.trim().length > 50) {
            errors.building_floor = 'Lantai/gedung maksimal 50 karakter.';
        }

        if (Object.keys(errors).length > 0) {
            setFormErrors(errors);
            return;
        }

        setIsSubmitting(true);

        const payload = {
            name: formData.name.trim(),
            building_floor: formData.building_floor.trim() ? formData.building_floor.trim() : null,
            description: formData.description.trim() ? formData.description.trim() : null,
        };

        try {
            if (editingLocation) {
                // Update
                const response = await locationService.updateLocation(editingLocation.id, payload);
                showNotification('success', response?.message || 'Lokasi berhasil diperbarui.');
            } else {
                // Create
                const response = await locationService.createLocation(payload);
                showNotification('success', response?.message || 'Lokasi baru berhasil ditambahkan.');
            }

            handleCloseFormModal();
            fetchLocations(currentPage, activeSearch);
        } catch (err) {
            if (err.response) {
                const status = err.response.status;
                const data = err.response.data;

                if (status === 422 && data?.errors) {
                    // Validasi backend gagal
                    const backendErrors = {};
                    Object.entries(data.errors).forEach(([field, messages]) => {
                        backendErrors[field] = Array.isArray(messages) ? messages[0] : messages;
                    });
                    setFormErrors(backendErrors);
                } else if (status === 409) {
                    setFormErrors({ general: data?.message || 'Terjadi konflik data pada server.' });
                } else if (status === 404) {
                    setFormErrors({ general: 'Data lokasi yang hendak diubah tidak ditemukan.' });
                } else if (status === 429) {
                    setFormErrors({ general: 'Terlalu banyak permintaan. Silakan tunggu 1 menit.' });
                } else if (status >= 500) {
                    setFormErrors({ general: 'Terjadi gangguan internal pada server backend.' });
                } else {
                    setFormErrors({ general: data?.message || 'Gagal menyimpan data lokasi.' });
                }
            } else if (err.request) {
                setFormErrors({ general: 'Gagal terhubung ke backend. Periksa koneksi jaringan Anda.' });
            } else {
                setFormErrors({ general: 'Terjadi kesalahan internal pada aplikasi.' });
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    /**
     * Buka Modal Konfirmasi Hapus
     */
    const handleOpenDeleteModal = (loc) => {
        setDeleteModal({
            isOpen: true,
            location: loc,
            isDeleting: false,
            error: '',
        });
    };

    /**
     * Tutup Modal Konfirmasi Hapus
     */
    const handleCloseDeleteModal = () => {
        if (deleteModal.isDeleting) return;
        setDeleteModal({
            isOpen: false,
            location: null,
            isDeleting: false,
            error: '',
        });
    };

    /**
     * Eksekusi Hapus Lokasi
     */
    const handleConfirmDelete = async () => {
        const { location } = deleteModal;
        if (!location) return;

        setDeleteModal((prev) => ({ ...prev, isDeleting: true, error: '' }));

        try {
            const response = await locationService.deleteLocation(location.id);
            handleCloseDeleteModal();
            showNotification('success', response?.message || 'Lokasi berhasil dihapus.');

            // Jika item di halaman ini habis dan bukan di halaman 1, mundur 1 halaman
            if (locations.length === 1 && currentPage > 1) {
                setCurrentPage((prev) => prev - 1);
            } else {
                fetchLocations(currentPage, activeSearch);
            }
        } catch (err) {
            let errorMsg = 'Gagal menghapus lokasi.';
            if (err.response) {
                const status = err.response.status;
                const data = err.response.data;

                if (status === 409) {
                    // Penolakan karena berelasi dengan aset
                    errorMsg = data?.message || 'Lokasi tidak dapat dihapus karena masih digunakan oleh aset.';
                } else if (status === 404) {
                    errorMsg = 'Data lokasi tidak ditemukan atau sudah dihapus sebelumnya.';
                } else {
                    errorMsg = data?.message || errorMsg;
                }
            } else if (err.request) {
                errorMsg = 'Tidak dapat menghubungi server backend.';
            }

            setDeleteModal((prev) => ({
                ...prev,
                isDeleting: false,
                error: errorMsg,
            }));
        }
    };

    return (
        <div className="space-y-6">
            {/* Header Halaman */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2 mb-1">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-100 text-sky-800">
                            <MapPin className="w-3.5 h-3.5" />
                            Master Data
                        </span>
                        <span className="text-xs text-slate-400 font-medium">Head Office Management</span>
                    </div>
                    <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                        Data Lokasi Penempatan
                    </h2>
                    <p className="text-slate-500 text-sm mt-1">
                        Daftar ruangan, lantai, gedung, dan area fisik operasional penyimpanan aset kantor.
                    </p>
                </div>

                <div className="shrink-0">
                    <button
                        type="button"
                        onClick={handleOpenCreateModal}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm shadow-blue-500/25 transition"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Tambah Lokasi</span>
                    </button>
                </div>
            </div>

            {/* Banner Notifikasi Toast / Alert */}
            {notification && (
                <div
                    className={`p-4 rounded-xl border flex items-center justify-between gap-3 transition-all ${
                        notification.type === 'success'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-rose-50 border-rose-200 text-rose-800'
                    }`}
                >
                    <div className="flex items-center gap-2.5">
                        {notification.type === 'success' ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                        ) : (
                            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
                        )}
                        <span className="text-sm font-medium">{notification.message}</span>
                    </div>
                    <button
                        type="button"
                        onClick={() => setNotification(null)}
                        className="p-1 rounded-lg hover:bg-black/5 text-slate-500 transition"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>
            )}

            {/* Kontrol Pencarian dan Aksi */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
                <form onSubmit={handleSearchSubmit} className="relative w-full sm:w-96 flex items-center">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Cari nama lokasi, lantai/gedung, deskripsi..."
                        className="w-full pl-9 pr-20 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm transition"
                    />
                    <div className="absolute right-1.5 flex items-center gap-1">
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={handleSearchReset}
                                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/50 transition"
                                title="Reset"
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        )}
                        <button
                            type="submit"
                            className="px-2.5 py-1 bg-slate-900 text-white rounded-lg text-xs font-medium hover:bg-slate-800 transition"
                        >
                            Cari
                        </button>
                    </div>
                </form>

                <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                    <button
                        type="button"
                        onClick={() => fetchLocations(currentPage, activeSearch)}
                        disabled={isLoading}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition disabled:opacity-50"
                        title="Segarkan Data"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${isLoading ? 'animate-spin' : ''}`} />
                        <span>Segarkan</span>
                    </button>
                </div>
            </div>

            {/* Error State Banner */}
            {tableError && (
                <div className="bg-rose-50 border border-rose-200 rounded-2xl p-6 text-center flex flex-col items-center justify-center">
                    <AlertTriangle className="w-10 h-10 text-rose-600 mb-2" />
                    <h4 className="text-base font-bold text-rose-900 mb-1">Gagal Memuat Data Lokasi</h4>
                    <p className="text-sm text-rose-700 mb-4 max-w-md">{tableError}</p>
                    <button
                        type="button"
                        onClick={() => fetchLocations(currentPage, activeSearch)}
                        className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold shadow-sm transition"
                    >
                        Coba Lagi
                    </button>
                </div>
            )}

            {/* Tabel Data Lokasi */}
            {!tableError && (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm border-collapse">
                            <thead>
                                <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500 font-semibold">
                                    <th className="py-3.5 px-4 w-14 text-center">No</th>
                                    <th className="py-3.5 px-4">Nama Lokasi</th>
                                    <th className="py-3.5 px-4 w-44">Lantai / Gedung</th>
                                    <th className="py-3.5 px-4 hidden md:table-cell">Deskripsi</th>
                                    <th className="py-3.5 px-4 w-32 text-center">Jumlah Aset</th>
                                    <th className="py-3.5 px-4 w-28 text-center">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {isLoading ? (
                                    // Loading Skeleton Baris
                                    Array.from({ length: 5 }).map((_, idx) => (
                                        <tr key={`skeleton-${idx}`} className="animate-pulse">
                                            <td className="py-4 px-4 text-center">
                                                <div className="h-4 w-6 bg-slate-200 rounded mx-auto" />
                                            </td>
                                            <td className="py-4 px-4">
                                                <div className="h-5 w-40 bg-slate-200 rounded-md mb-1" />
                                                <div className="h-3 w-24 bg-slate-100 rounded md:hidden" />
                                            </td>
                                            <td className="py-4 px-4">
                                                <div className="h-5 w-24 bg-slate-200 rounded" />
                                            </td>
                                            <td className="py-4 px-4 hidden md:table-cell">
                                                <div className="h-4 w-56 bg-slate-100 rounded" />
                                            </td>
                                            <td className="py-4 px-4 text-center">
                                                <div className="h-5 w-10 bg-slate-200 rounded-full mx-auto" />
                                            </td>
                                            <td className="py-4 px-4 text-center">
                                                <div className="h-7 w-16 bg-slate-200 rounded-lg mx-auto" />
                                            </td>
                                        </tr>
                                    ))
                                ) : locations.length === 0 ? (
                                    // Empty State
                                    <tr>
                                        <td colSpan={6} className="py-12 px-4 text-center">
                                            <div className="flex flex-col items-center justify-center">
                                                <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
                                                    <MapPin className="w-6 h-6" />
                                                </div>
                                                <h4 className="text-sm font-semibold text-slate-800 mb-1">
                                                    {activeSearch
                                                        ? 'Lokasi tidak ditemukan'
                                                        : 'Belum ada data lokasi'}
                                                </h4>
                                                <p className="text-xs text-slate-500 max-w-sm">
                                                    {activeSearch
                                                        ? `Tidak ditemukan lokasi yang cocok dengan kata kunci "${activeSearch}". Silakan periksa kembali ejaan atau reset pencarian.`
                                                        : 'Silakan klik tombol "Tambah Lokasi" di pojok kanan atas untuk mendaftarkan ruangan atau area penempatan baru.'}
                                                </p>
                                                {activeSearch && (
                                                    <button
                                                        type="button"
                                                        onClick={handleSearchReset}
                                                        className="mt-3 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition"
                                                    >
                                                        Reset Pencarian
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    // Data Baris Aktual
                                    locations.map((loc, index) => {
                                        const rowNumber = (meta.current_page - 1) * meta.per_page + (index + 1);
                                        const assetsCount = typeof loc.assets_count === 'number' ? loc.assets_count : 0;

                                        return (
                                            <tr key={loc.id} className="hover:bg-slate-50/80 transition-colors">
                                                <td className="py-3.5 px-4 text-center text-xs text-slate-400 font-mono">
                                                    {rowNumber}
                                                </td>
                                                <td className="py-3.5 px-4">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-semibold text-slate-900">
                                                            {loc.name}
                                                        </span>
                                                    </div>
                                                    {loc.description && (
                                                        <div className="text-xs text-slate-500 line-clamp-1 md:hidden mt-0.5">
                                                            {loc.description}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="py-3.5 px-4">
                                                    {loc.building_floor ? (
                                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 text-slate-800 border border-slate-200">
                                                            <Building2 className="w-3 h-3 text-slate-500 shrink-0" />
                                                            <span>{loc.building_floor}</span>
                                                        </span>
                                                    ) : (
                                                        <span className="text-xs text-slate-400 italic">
                                                            Tidak ditentukan
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="py-3.5 px-4 hidden md:table-cell text-xs text-slate-600 max-w-xs truncate">
                                                    {loc.description || (
                                                        <span className="text-slate-400 italic">Tidak ada deskripsi</span>
                                                    )}
                                                </td>
                                                <td className="py-3.5 px-4 text-center">
                                                    <span
                                                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                                            assetsCount > 0
                                                                ? 'bg-sky-50 text-sky-700 border border-sky-200'
                                                                : 'bg-slate-100 text-slate-500'
                                                        }`}
                                                        title={`${assetsCount} unit aset ditempatkan pada lokasi ini`}
                                                    >
                                                        <Package className="w-3 h-3" />
                                                        <span>{assetsCount}</span>
                                                    </span>
                                                </td>
                                                <td className="py-3.5 px-4 text-center">
                                                    <div className="flex items-center justify-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleOpenEditModal(loc)}
                                                            className="p-1.5 rounded-lg text-slate-600 hover:text-blue-600 hover:bg-blue-50 transition"
                                                            title="Edit Lokasi"
                                                            aria-label="Edit Lokasi"
                                                        >
                                                            <Edit2 className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleOpenDeleteModal(loc)}
                                                            className="p-1.5 rounded-lg text-slate-600 hover:text-rose-600 hover:bg-rose-50 transition"
                                                            title="Hapus Lokasi"
                                                            aria-label="Hapus Lokasi"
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

                    {/* Pagination Bar */}
                    {!isLoading && meta.total > 0 && (
                        <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
                            <div>
                                Menampilkan{' '}
                                <strong className="text-slate-800">
                                    {(meta.current_page - 1) * meta.per_page + 1}
                                </strong>{' '}
                                sampai{' '}
                                <strong className="text-slate-800">
                                    {Math.min(meta.current_page * meta.per_page, meta.total)}
                                </strong>{' '}
                                dari <strong className="text-slate-800">{meta.total}</strong> total lokasi
                            </div>

                            <div className="flex items-center gap-1">
                                <button
                                    type="button"
                                    onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                                    disabled={meta.current_page <= 1}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 disabled:opacity-40 disabled:hover:bg-white font-medium transition"
                                >
                                    <ChevronLeft className="w-3.5 h-3.5" />
                                    <span>Sebelumnya</span>
                                </button>

                                <span className="px-3 py-1 font-semibold text-slate-700">
                                    {meta.current_page} / {meta.last_page}
                                </span>

                                <button
                                    type="button"
                                    onClick={() => setCurrentPage((prev) => Math.min(prev + 1, meta.last_page))}
                                    disabled={meta.current_page >= meta.last_page}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 disabled:opacity-40 disabled:hover:bg-white font-medium transition"
                                >
                                    <span>Berikutnya</span>
                                    <ChevronRight className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* MODAL FORM TAMBAH / EDIT LOKASI */}
            {isFormModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    {/* Backdrop */}
                    <div
                        onClick={handleCloseFormModal}
                        className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity"
                        aria-hidden="true"
                    />

                    {/* Dialog Container */}
                    <div className="relative bg-white rounded-2xl border border-slate-200 shadow-xl max-w-lg w-full overflow-hidden z-10 transition-all">
                        {/* Modal Header */}
                        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                                    <MapPin className="w-4 h-4" />
                                </div>
                                <h3 className="text-base font-bold text-slate-900">
                                    {editingLocation ? 'Edit Data Lokasi' : 'Tambah Lokasi Baru'}
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={handleCloseFormModal}
                                disabled={isSubmitting}
                                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Modal Body */}
                        <form onSubmit={handleFormSubmit}>
                            <div className="p-6 space-y-4">
                                {/* Alert General Error */}
                                {formErrors.general && (
                                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                                        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                                        <span>{formErrors.general}</span>
                                    </div>
                                )}

                                {/* Field Nama Lokasi */}
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                                        Nama Lokasi / Ruangan <span className="text-rose-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.name}
                                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                        placeholder="Misal: Ruang Server, Ruang Rapat Utama, Gudang IT"
                                        maxLength={100}
                                        disabled={isSubmitting}
                                        className={`w-full px-3.5 py-2 rounded-xl border text-sm transition focus:outline-none focus:ring-2 ${
                                            formErrors.name
                                                ? 'border-rose-300 bg-rose-50/30 focus:border-rose-500 focus:ring-rose-500/20'
                                                : 'border-slate-200 bg-white focus:border-blue-500 focus:ring-blue-500/20'
                                        }`}
                                    />
                                    <div className="flex justify-between items-center mt-1 text-[11px] text-slate-400">
                                        <span>
                                            {formErrors.name ? (
                                                <span className="text-rose-600 font-medium">{formErrors.name}</span>
                                            ) : (
                                                'Nama ruangan atau area kerja maksimal 100 karakter'
                                            )}
                                        </span>
                                        <span>{formData.name.length}/100</span>
                                    </div>
                                </div>

                                {/* Field Lantai / Gedung */}
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                                        Lantai / Gedung <span className="text-slate-400 font-normal">(Opsional)</span>
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.building_floor}
                                        onChange={(e) => setFormData({ ...formData, building_floor: e.target.value })}
                                        placeholder="Misal: Lantai 2, Gedung A Lt. 3, Sayap Timur"
                                        maxLength={50}
                                        disabled={isSubmitting}
                                        className={`w-full px-3.5 py-2 rounded-xl border text-sm transition focus:outline-none focus:ring-2 ${
                                            formErrors.building_floor
                                                ? 'border-rose-300 bg-rose-50/30 focus:border-rose-500 focus:ring-rose-500/20'
                                                : 'border-slate-200 bg-white focus:border-blue-500 focus:ring-blue-500/20'
                                        }`}
                                    />
                                    <div className="flex justify-between items-center mt-1 text-[11px] text-slate-400">
                                        <span>
                                            {formErrors.building_floor ? (
                                                <span className="text-rose-600 font-medium">{formErrors.building_floor}</span>
                                            ) : (
                                                'Keterangan gedung atau tingkat lantai maksimal 50 karakter'
                                            )}
                                        </span>
                                        <span>{formData.building_floor.length}/50</span>
                                    </div>
                                </div>

                                {/* Field Deskripsi */}
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                                        Deskripsi <span className="text-slate-400 font-normal">(Opsional)</span>
                                    </label>
                                    <textarea
                                        value={formData.description}
                                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                        placeholder="Catatan tambahan mengenai akses, letak spesifik, atau kapasitas ruangan..."
                                        rows={3}
                                        disabled={isSubmitting}
                                        className={`w-full px-3.5 py-2 rounded-xl border text-sm transition focus:outline-none focus:ring-2 ${
                                            formErrors.description
                                                ? 'border-rose-300 bg-rose-50/30 focus:border-rose-500 focus:ring-rose-500/20'
                                                : 'border-slate-200 bg-white focus:border-blue-500 focus:ring-blue-500/20'
                                        }`}
                                    />
                                    {formErrors.description && (
                                        <p className="mt-1 text-[11px] text-rose-600 font-medium">
                                            {formErrors.description}
                                        </p>
                                    )}
                                </div>
                            </div>

                            {/* Modal Footer */}
                            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5">
                                <button
                                    type="button"
                                    onClick={handleCloseFormModal}
                                    disabled={isSubmitting}
                                    className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold transition disabled:opacity-50"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSubmitting}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm shadow-blue-500/25 transition disabled:opacity-50"
                                >
                                    {isSubmitting ? (
                                        <>
                                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                            <span>Menyimpan...</span>
                                        </>
                                    ) : (
                                        <span>{editingLocation ? 'Perbarui Lokasi' : 'Simpan Lokasi'}</span>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL KONFIRMASI HAPUS LOKASI */}
            {deleteModal.isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    {/* Backdrop */}
                    <div
                        onClick={handleCloseDeleteModal}
                        className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity"
                        aria-hidden="true"
                    />

                    {/* Dialog Container */}
                    <div className="relative bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full overflow-hidden z-10 p-6 text-center">
                        <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-4">
                            <AlertTriangle className="w-6 h-6" />
                        </div>

                        <h3 className="text-lg font-bold text-slate-900 mb-1">
                            Konfirmasi Hapus Lokasi
                        </h3>

                        <p className="text-sm text-slate-600 mb-4">
                            Apakah Anda yakin ingin menghapus lokasi{' '}
                            <strong className="text-slate-900">
                                {deleteModal.location?.name}
                                {deleteModal.location?.building_floor ? ` (${deleteModal.location.building_floor})` : ''}
                            </strong>
                            ? Tindakan ini tidak dapat dibatalkan.
                        </p>

                        {/* Error Penolakan Hapus (Misal 409 Conflict) */}
                        {deleteModal.error && (
                            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs text-left flex items-start gap-2">
                                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                                <span>{deleteModal.error}</span>
                            </div>
                        )}

                        <div className="flex items-center justify-center gap-2.5">
                            <button
                                type="button"
                                onClick={handleCloseDeleteModal}
                                disabled={deleteModal.isDeleting}
                                className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold transition disabled:opacity-50"
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                onClick={handleConfirmDelete}
                                disabled={deleteModal.isDeleting}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-sm shadow-rose-500/25 transition disabled:opacity-50"
                            >
                                {deleteModal.isDeleting ? (
                                    <>
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                        <span>Menghapus...</span>
                                    </>
                                ) : (
                                    <>
                                        <Trash2 className="w-3.5 h-3.5" />
                                        <span>Ya, Hapus</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
