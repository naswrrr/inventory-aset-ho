import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, AlertCircle, Loader2, ImagePlus, X } from 'lucide-react';
import assetService from '../../services/assetService';
import categoryService from '../../services/categoryService';
import locationService from '../../services/locationService';
import personService from '../../services/personService';
import {
    BACKEND_STATUS_OPTIONS,
    getApiErrorMessage,
    incrementAssetCode,
    resolveAssetPhotoUrl,
    suggestNextAssetCode,
} from '../../utils/assetHelpers';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5 MB sesuai batas backend

export default function AssetFormPage() {
    const { id } = useParams();
    const isEdit = Boolean(id);
    const navigate = useNavigate();

    const [categories, setCategories] = useState([]);
    const [locations, setLocations] = useState([]);
    const [persons, setPersons] = useState([]);
    const [originalSpecs, setOriginalSpecs] = useState({});

    // Foto yang sudah tersimpan di backend (mode Edit) dan file baru yang dipilih admin
    const [existingPhotos, setExistingPhotos] = useState([]);
    const [selectedPhotos, setSelectedPhotos] = useState([]); // [{ file, previewUrl }]
    const [photoError, setPhotoError] = useState('');

    const [formData, setFormData] = useState({
        name: '',
        asset_code: '',
        category_id: '',
        brand: '',
        specification: '',
        procurement_date: '',
        price: '',
        location_name: '',
        person_name: '',
        status: 'baik',
    });

    const [isLoadingInitial, setIsLoadingInitial] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitLabel, setSubmitLabel] = useState('Menyimpan...');
    const [generalError, setGeneralError] = useState('');
    const [fieldErrors, setFieldErrors] = useState({});

    const todayStr = new Date().toISOString().split('T')[0];

    useEffect(() => {
        const loadInitialData = async () => {
            setIsLoadingInitial(true);
            setLoadError('');

            try {
                const [catRes, locRes, personRes] = await Promise.all([
                    categoryService.getAllOptions(),
                    locationService.getAllOptions(),
                    personService.getAllOptions().catch(() => ({ data: [] })),
                ]);

                const catList = catRes?.data || [];
                const locList = locRes?.data || [];
                const personList = personRes?.data || [];

                setCategories(catList);
                setLocations(locList);
                setPersons(personList);

                if (isEdit) {
                    const assetRes = await assetService.getAsset(id);
                    const asset = assetRes?.data;
                    if (!asset) throw new Error('Aset tidak ditemukan.');

                    const specs =
                        asset.specifications && typeof asset.specifications === 'object'
                            ? asset.specifications
                            : {};

                    setOriginalSpecs(specs);
                    setExistingPhotos(Array.isArray(asset.photos) ? asset.photos : []);

                    const specDisplay = specs.performance
                        ? String(specs.performance)
                        : Object.entries(specs)
                              .filter(([k, v]) => k !== 'brand' && k !== 'price' && v !== null && v !== '')
                              .map(([, v]) => String(v))
                              .join(', ');

                    setFormData({
                        name: asset.name || '',
                        asset_code: asset.asset_code || '',
                        category_id: asset.category?.id ? String(asset.category.id) : '',
                        brand: specs.brand || '',
                        specification: specDisplay,
                        procurement_date: asset.procurement_date || '',
                        price: specs.price !== undefined && specs.price !== null ? String(specs.price) : '',
                        location_name: asset.location?.name || '',
                        person_name: asset.person?.name || '',
                        status: asset.status || 'baik',
                    });
                } else {
                    const listRes = await assetService.getAssets({ per_page: 100 });
                    const suggestedCode = suggestNextAssetCode(listRes?.data || []);
                    setFormData((prev) => ({
                        ...prev,
                        asset_code: suggestedCode,
                        category_id: catList[0]?.id ? String(catList[0].id) : '',
                    }));
                }
            } catch (err) {
                setLoadError(getApiErrorMessage(err, 'Gagal memuat data formulir aset.'));
            } finally {
                setIsLoadingInitial(false);
            }
        };

        loadInitialData();
    }, [id, isEdit]);

    // Bersihkan preview URL saat komponen ditutup
    useEffect(() => {
        return () => {
            selectedPhotos.forEach((item) => URL.revokeObjectURL(item.previewUrl));
        };
    }, [selectedPhotos]);

    const handleChange = (field, value) => {
        setFormData((prev) => ({ ...prev, [field]: value }));
        if (fieldErrors[field]) {
            setFieldErrors((prev) => {
                const copy = { ...prev };
                delete copy[field];
                return copy;
            });
        }
    };

    // Validasi & tambah gambar baru yang dipilih admin
    const handlePhotoFilesChange = (e) => {
        setPhotoError('');
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;

        const validItems = [];
        for (const file of files) {
            if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
                setPhotoError('Format gambar harus JPG, JPEG, PNG, atau WEBP.');
                continue;
            }
            if (file.size > MAX_IMAGE_SIZE) {
                setPhotoError(`Ukuran "${file.name}" melebihi batas maksimal 5 MB.`);
                continue;
            }
            validItems.push({
                file,
                previewUrl: URL.createObjectURL(file),
            });
        }

        if (validItems.length > 0) {
            setSelectedPhotos((prev) => [...prev, ...validItems]);
        }
        e.target.value = '';
    };

    const handleRemoveSelectedPhoto = (index) => {
        setSelectedPhotos((prev) => {
            const target = prev[index];
            if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
            return prev.filter((_, idx) => idx !== index);
        });
    };

    // Mencari ID lokasi berdasarkan nama yang diketik; jika belum ada di backend, buat otomatis
    const resolveLocationId = async (locationInput) => {
        const trimmed = locationInput.trim();
        const existing = locations.find(
            (loc) => loc.name?.trim().toLowerCase() === trimmed.toLowerCase()
        );
        if (existing) return existing.id;

        const created = await locationService.createLocation({ name: trimmed });
        const newLoc = created?.data;
        if (!newLoc?.id) {
            throw new Error('Gagal mendaftarkan lokasi baru.');
        }
        setLocations((prev) => [...prev, newLoc]);
        return newLoc.id;
    };

    // Mencari ID pengguna (person) berdasarkan nama yang diketik; jika belum ada, buat otomatis
    const resolvePersonId = async (personInput) => {
        const trimmed = personInput.trim();
        if (!trimmed) return null;

        const existing = persons.find(
            (p) => p.name?.trim().toLowerCase() === trimmed.toLowerCase()
        );
        if (existing) return existing.id;

        const created = await personService.createPerson({ name: trimmed });
        const newPerson = created?.data;
        if (!newPerson?.id) {
            throw new Error('Gagal mendaftarkan pengguna baru.');
        }
        setPersons((prev) => [...prev, newPerson]);
        return newPerson.id;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setGeneralError('');
        setFieldErrors({});

        const clientErrors = {};
        if (!formData.name.trim()) clientErrors.name = 'Nama aset wajib diisi.';
        if (!formData.asset_code.trim()) clientErrors.asset_code = 'Kode aset wajib diisi.';
        if (!formData.category_id) clientErrors.category_id = 'Kategori wajib dipilih.';
        if (!formData.location_name.trim()) clientErrors.location_id = 'Lokasi wajib diisi.';

        if (Object.keys(clientErrors).length > 0) {
            setFieldErrors(clientErrors);
            return;
        }

        setIsSubmitting(true);
        setSubmitLabel('Menyimpan...');

        try {
            const resolvedLocationId = await resolveLocationId(formData.location_name);
            const resolvedPersonId = await resolvePersonId(formData.person_name);

            const mergedSpecs = { ...originalSpecs };

            if (formData.brand.trim()) {
                mergedSpecs.brand = formData.brand.trim();
            } else if (isEdit && 'brand' in originalSpecs) {
                delete mergedSpecs.brand;
            }

            if (formData.specification.trim()) {
                mergedSpecs.performance = formData.specification.trim();
            } else if (isEdit && 'performance' in originalSpecs) {
                delete mergedSpecs.performance;
            }

            const numericPrice = formData.price
                ? Number(String(formData.price).replace(/[^\d]/g, ''))
                : 0;
            if (numericPrice > 0) {
                mergedSpecs.price = numericPrice;
            } else if (isEdit && 'price' in originalSpecs) {
                delete mergedSpecs.price;
            }

            const payload = {
                asset_code: formData.asset_code.trim(),
                name: formData.name.trim(),
                category_id: Number(formData.category_id),
                location_id: Number(resolvedLocationId),
                person_id: resolvedPersonId ? Number(resolvedPersonId) : null,
                status: formData.status,
                specifications: Object.keys(mergedSpecs).length > 0 ? mergedSpecs : null,
                procurement_date: formData.procurement_date || null,
            };

            let savedAssetId = id;
            if (isEdit) {
                const res = await assetService.updateAsset(id, payload);
                savedAssetId = res?.data?.id || id;
            } else {
                const res = await assetService.createAsset(payload);
                savedAssetId = res?.data?.id;
            }

            // Unggah foto-foto baru secara berurutan; foto pertama otomatis jadi foto utama di backend
            if (savedAssetId && selectedPhotos.length > 0) {
                setSubmitLabel('Mengunggah foto...');
                for (let i = 0; i < selectedPhotos.length; i++) {
                    const isFirstWithoutPrimary = existingPhotos.length === 0 && i === 0;
                    await assetService.uploadAssetPhoto(
                        savedAssetId,
                        selectedPhotos[i].file,
                        '',
                        isFirstWithoutPrimary
                    );
                }
            }

            if (isEdit) {
                navigate(`/admin/assets/${savedAssetId}`, {
                    state: {
                        notification: {
                            type: 'success',
                            message: 'Perubahan data aset berhasil disimpan.',
                        },
                    },
                    replace: true,
                });
            } else {
                navigate('/admin/assets', {
                    state: {
                        notification: {
                            type: 'success',
                            message: 'Aset baru berhasil disimpan ke database.',
                        },
                    },
                    replace: true,
                });
            }
        } catch (err) {
            if (err.response && err.response.status === 422) {
                const backendErrors = err.response.data?.errors || {};
                const mapped = {};
                Object.entries(backendErrors).forEach(([key, msgs]) => {
                    mapped[key] = Array.isArray(msgs) ? msgs[0] : msgs;
                });

                if (!isEdit && mapped.asset_code) {
                    const nextCode = incrementAssetCode(formData.asset_code);
                    setFormData((prev) => ({ ...prev, asset_code: nextCode }));
                    mapped.asset_code = `${mapped.asset_code} Kode otomatis disesuaikan ke ${nextCode}, silakan klik Simpan lagi.`;
                }

                setFieldErrors(mapped);
                setGeneralError(err.response.data?.message || 'Validasi gagal. Periksa kolom bertanda merah.');
            } else {
                setGeneralError(getApiErrorMessage(err, 'Gagal menyimpan data aset.'));
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    if (isLoadingInitial) {
        return (
            <div className="py-20 flex flex-col items-center justify-center text-center">
                <Loader2 className="w-8 h-8 text-[#C2410C] animate-spin mb-2" />
                <p className="text-sm text-[#78716C]">Memuat formulir aset...</p>
            </div>
        );
    }

    if (loadError) {
        return (
            <div className="bg-white rounded-2xl border border-[#EAE6E1] p-8 text-center max-w-lg mx-auto">
                <AlertCircle className="w-10 h-10 text-red-500 mx-auto mb-3" />
                <p className="text-sm font-semibold text-[#1C1714] mb-1">Gagal Membuka Formulir</p>
                <p className="text-xs text-[#78716C] mb-5">{loadError}</p>
                <Link
                    to="/admin/assets"
                    className="inline-block px-5 py-2.5 rounded-xl bg-[#C2410C] text-white text-xs font-semibold"
                >
                    Kembali ke Data Aset
                </Link>
            </div>
        );
    }

    return (
        <div className="space-y-5">
            <div>
                <h1 className="text-2xl font-bold text-[#1C1714] tracking-tight">
                    {isEdit ? 'Edit Aset' : 'Tambah Aset'}
                </h1>
                <p className="text-sm text-[#78716C] mt-0.5">
                    {isEdit ? 'Perbarui data aset di database' : 'Isi data aset baru, lalu simpan ke database'}
                </p>
                <Link
                    to="/admin/assets"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#C2410C] hover:underline mt-4"
                >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Kembali ke Data Aset</span>
                </Link>
            </div>

            <div className="bg-white rounded-2xl border border-[#EAE6E1] p-6 sm:p-8">
                {generalError && (
                    <div className="mb-5 px-4 py-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs sm:text-sm flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{generalError}</span>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-6" noValidate>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                        {/* Nama Aset */}
                        <div>
                            <label htmlFor="name" className="block text-xs font-semibold text-[#1C1714] mb-1.5">
                                Nama Aset
                            </label>
                            <input
                                id="name"
                                type="text"
                                value={formData.name}
                                onChange={(e) => handleChange('name', e.target.value)}
                                placeholder="Contoh: Laptop ASUS VivoBook"
                                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none ${
                                    fieldErrors.name ? 'border-red-400' : 'border-[#D6D3D1] focus:border-[#C2410C]'
                                }`}
                            />
                            {fieldErrors.name && (
                                <p className="mt-1 text-xs text-red-600">{fieldErrors.name}</p>
                            )}
                        </div>

                        {/* Kode Aset */}
                        <div>
                            <label htmlFor="asset_code" className="block text-xs font-semibold text-[#1C1714] mb-1.5">
                                Kode Aset
                            </label>
                            <input
                                id="asset_code"
                                type="text"
                                value={formData.asset_code}
                                onChange={(e) => handleChange('asset_code', e.target.value)}
                                placeholder="Dibuat otomatis, contoh: AST-00124"
                                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none ${
                                    fieldErrors.asset_code ? 'border-red-400' : 'border-[#D6D3D1] focus:border-[#C2410C]'
                                }`}
                            />
                            {fieldErrors.asset_code && (
                                <p className="mt-1 text-xs text-red-600">{fieldErrors.asset_code}</p>
                            )}
                        </div>

                        {/* Kategori */}
                        <div>
                            <label htmlFor="category_id" className="block text-xs font-semibold text-[#1C1714] mb-1.5">
                                Kategori
                            </label>
                            <select
                                id="category_id"
                                value={formData.category_id}
                                onChange={(e) => handleChange('category_id', e.target.value)}
                                className={`w-full px-3.5 py-2.5 rounded-xl border bg-white text-sm focus:outline-none ${
                                    fieldErrors.category_id ? 'border-red-400' : 'border-[#D6D3D1] focus:border-[#C2410C]'
                                }`}
                            >
                                <option value="">Pilih Kategori</option>
                                {categories.map((cat) => (
                                    <option key={cat.id} value={cat.id}>
                                        {cat.name}
                                    </option>
                                ))}
                            </select>
                            {fieldErrors.category_id && (
                                <p className="mt-1 text-xs text-red-600">{fieldErrors.category_id}</p>
                            )}
                        </div>

                        {/* Merek */}
                        <div>
                            <label htmlFor="brand" className="block text-xs font-semibold text-[#1C1714] mb-1.5">
                                Merek
                            </label>
                            <input
                                id="brand"
                                type="text"
                                value={formData.brand}
                                onChange={(e) => handleChange('brand', e.target.value)}
                                placeholder="Contoh: ASUS"
                                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6D3D1] text-sm focus:outline-none focus:border-[#C2410C]"
                            />
                        </div>

                        {/* Spesifikasi */}
                        <div>
                            <label htmlFor="specification" className="block text-xs font-semibold text-[#1C1714] mb-1.5">
                                Spesifikasi
                            </label>
                            <input
                                id="specification"
                                type="text"
                                value={formData.specification}
                                onChange={(e) => handleChange('specification', e.target.value)}
                                placeholder="Contoh: Intel Core i5, 8GB RAM"
                                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6D3D1] text-sm focus:outline-none focus:border-[#C2410C]"
                            />
                        </div>

                        {/* Tanggal Pembelian */}
                        <div>
                            <label htmlFor="procurement_date" className="block text-xs font-semibold text-[#1C1714] mb-1.5">
                                Tanggal Pembelian
                            </label>
                            <input
                                id="procurement_date"
                                type="date"
                                max={todayStr}
                                value={formData.procurement_date}
                                onChange={(e) => handleChange('procurement_date', e.target.value)}
                                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none ${
                                    fieldErrors.procurement_date
                                        ? 'border-red-400'
                                        : 'border-[#D6D3D1] focus:border-[#C2410C]'
                                }`}
                            />
                            {fieldErrors.procurement_date && (
                                <p className="mt-1 text-xs text-red-600">{fieldErrors.procurement_date}</p>
                            )}
                        </div>

                        {/* Harga (Rp) */}
                        <div>
                            <label htmlFor="price" className="block text-xs font-semibold text-[#1C1714] mb-1.5">
                                Harga (Rp)
                            </label>
                            <input
                                id="price"
                                type="number"
                                min="0"
                                value={formData.price}
                                onChange={(e) => handleChange('price', e.target.value)}
                                placeholder="Contoh: 8500000"
                                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6D3D1] text-sm focus:outline-none focus:border-[#C2410C]"
                            />
                        </div>

                        {/* Lokasi */}
                        <div>
                            <label htmlFor="location_name" className="block text-xs font-semibold text-[#1C1714] mb-1.5">
                                Lokasi
                            </label>
                            <input
                                id="location_name"
                                type="text"
                                list="bkl-location-options"
                                value={formData.location_name}
                                onChange={(e) => {
                                    handleChange('location_name', e.target.value);
                                    if (fieldErrors.location_id) {
                                        setFieldErrors((prev) => {
                                            const copy = { ...prev };
                                            delete copy.location_id;
                                            return copy;
                                        });
                                    }
                                }}
                                placeholder="Contoh: Ruang Admin"
                                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none ${
                                    fieldErrors.location_id
                                        ? 'border-red-400'
                                        : 'border-[#D6D3D1] focus:border-[#C2410C]'
                                }`}
                            />
                            <datalist id="bkl-location-options">
                                {locations.map((loc) => (
                                    <option key={loc.id} value={loc.name}>
                                        {loc.building_floor ? `${loc.name} (${loc.building_floor})` : loc.name}
                                    </option>
                                ))}
                            </datalist>
                            {fieldErrors.location_id && (
                                <p className="mt-1 text-xs text-red-600">{fieldErrors.location_id}</p>
                            )}
                        </div>

                        {/* Kondisi */}
                        <div>
                            <label htmlFor="status" className="block text-xs font-semibold text-[#1C1714] mb-1.5">
                                Kondisi
                            </label>
                            <select
                                id="status"
                                value={formData.status}
                                onChange={(e) => handleChange('status', e.target.value)}
                                className={`w-full px-3.5 py-2.5 rounded-xl border bg-white text-sm focus:outline-none ${
                                    fieldErrors.status ? 'border-red-400' : 'border-[#D6D3D1] focus:border-[#C2410C]'
                                }`}
                            >
                                {BACKEND_STATUS_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                    </option>
                                ))}
                            </select>
                            {fieldErrors.status && (
                                <p className="mt-1 text-xs text-red-600">{fieldErrors.status}</p>
                            )}
                        </div>

                        {/* Pengguna (Opsional) */}
                        <div>
                            <label htmlFor="person_name" className="block text-xs font-semibold text-[#1C1714] mb-1.5">
                                Pengguna <span className="font-normal text-[#78716C]">(Opsional)</span>
                            </label>
                            <input
                                id="person_name"
                                type="text"
                                list="bkl-person-options"
                                value={formData.person_name}
                                onChange={(e) => handleChange('person_name', e.target.value)}
                                placeholder="Contoh: Nasywa"
                                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none ${
                                    fieldErrors.person_id
                                        ? 'border-red-400'
                                        : 'border-[#D6D3D1] focus:border-[#C2410C]'
                                }`}
                            />
                            <datalist id="bkl-person-options">
                                {persons.map((p) => (
                                    <option key={p.id} value={p.name}>
                                        {p.department ? `${p.name} (${p.department})` : p.name}
                                    </option>
                                ))}
                            </datalist>
                            {fieldErrors.person_id && (
                                <p className="mt-1 text-xs text-red-600">{fieldErrors.person_id}</p>
                            )}
                        </div>
                    </div>

                    {/* Bagian Upload Foto Aset (Foto pertama otomatis menjadi foto utama) */}
                    <div className="pt-2 border-t border-[#F1EFEA]">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                            <div>
                                <label className="block text-xs font-semibold text-[#1C1714]">
                                    Foto Aset <span className="font-normal text-[#78716C]">(Opsional, bisa pilih lebih dari 1 foto)</span>
                                </label>
                                <p className="text-[11px] text-[#78716C] mt-0.5">
                                    Foto pertama tampil di Dashboard sebagai foto utama. Foto lainnya tampil di halaman Detail Aset. (JPG/PNG/WEBP, maks 5 MB)
                                </p>
                            </div>

                            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#D6D3D1] bg-white hover:bg-[#FAF8F6] text-xs font-semibold text-[#1C1714] transition cursor-pointer self-start">
                                <ImagePlus className="w-4 h-4 text-[#C2410C]" />
                                <span>Pilih Foto</span>
                                <input
                                    type="file"
                                    multiple
                                    accept="image/jpeg,image/png,image/webp"
                                    onChange={handlePhotoFilesChange}
                                    className="hidden"
                                />
                            </label>
                        </div>

                        {photoError && (
                            <p className="mb-3 text-xs text-red-600 font-medium">{photoError}</p>
                        )}

                        {/* Daftar foto yang sudah ada (Mode Edit) & foto baru yang dipilih */}
                        {(existingPhotos.length > 0 || selectedPhotos.length > 0) && (
                            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                                {existingPhotos.map((photo) => (
                                    <div
                                        key={`existing-${photo.id}`}
                                        className="relative aspect-square rounded-xl overflow-hidden border border-[#EAE6E1] bg-[#FAF8F6]"
                                    >
                                        <img
                                            src={resolveAssetPhotoUrl(photo.photo_url)}
                                            alt={photo.caption || 'Foto aset'}
                                            className="w-full h-full object-cover"
                                        />
                                        {photo.is_primary && (
                                            <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-md bg-[#C2410C] text-white text-[10px] font-semibold">
                                                Utama
                                            </span>
                                        )}
                                    </div>
                                ))}

                                {selectedPhotos.map((item, idx) => (
                                    <div
                                        key={`new-${idx}`}
                                        className="relative aspect-square rounded-xl overflow-hidden border border-[#F59E0B] bg-[#FAF8F6]"
                                    >
                                        <img
                                            src={item.previewUrl}
                                            alt={`Foto baru ${idx + 1}`}
                                            className="w-full h-full object-cover"
                                        />
                                        {existingPhotos.length === 0 && idx === 0 && (
                                            <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-md bg-[#C2410C] text-white text-[10px] font-semibold">
                                                Utama
                                            </span>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => handleRemoveSelectedPhoto(idx)}
                                            className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/65 text-white flex items-center justify-center hover:bg-black cursor-pointer"
                                            title="Hapus pilihan foto"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Tombol aksi bawah */}
                    <div className="flex items-center gap-3 pt-2">
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="px-5 py-2.5 rounded-xl bg-[#C2410C] hover:bg-[#9A3412] text-white text-sm font-semibold transition flex items-center gap-2 cursor-pointer disabled:opacity-60"
                        >
                            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                            <span>{isSubmitting ? submitLabel : 'Simpan Aset'}</span>
                        </button>

                        <Link
                            to="/admin/assets"
                            className="px-5 py-2.5 rounded-xl border border-[#D6D3D1] bg-white hover:bg-[#FAF8F6] text-sm font-semibold text-[#1C1714] transition"
                        >
                            Batal
                        </Link>
                    </div>
                </form>
            </div>
        </div>
    );
}
