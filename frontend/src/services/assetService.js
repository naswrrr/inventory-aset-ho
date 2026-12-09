import api from './api';

// Service API untuk modul Aset, Foto Aset, dan Scan QR Publik
const assetService = {
    // Mengambil daftar aset terfilter & terpaginasi (untuk Admin)
    getAssets: async (params = {}) => await api.get('/assets', { params }),

    // Mengambil usulan kode aset berikutnya yang dihitung oleh backend
    getNextAssetCode: async () => await api.get('/assets/next-code'),

    // Mengambil detail lengkap satu aset (termasuk qr_token, photos, & 5 riwayat terakhir)
    getAsset: async (id) => await api.get(`/assets/${id}`),

    // Menambahkan aset baru
    createAsset: async (payload) => await api.post('/assets', payload),

    // Memperbarui data aset
    updateAsset: async (id, payload) => await api.put(`/assets/${id}`, payload),

    // Menghapus aset (soft delete di backend)
    deleteAsset: async (id) => await api.delete(`/assets/${id}`),

    // Mengambil daftar riwayat perubahan satu aset
    getAssetHistories: async (id, params = {}) =>
        await api.get(`/assets/${id}/histories`, { params }),

    // Mengambil seluruh foto milik aset
    getAssetPhotos: async (id) => await api.get(`/assets/${id}/photos`),

    // Mengunggah foto aset baru (multipart/form-data)
    uploadAssetPhoto: async (id, file, caption = '', isPrimary = false) => {
        const formData = new FormData();
        formData.append('photo', file);
        if (caption && caption.trim()) formData.append('caption', caption.trim());
        if (isPrimary) formData.append('is_primary', '1');
        return await api.post(`/assets/${id}/photos`, formData);
    },

    // Menghapus satu foto aset
    deleteAssetPhoto: async (id, photoId) =>
        await api.delete(`/assets/${id}/photos/${photoId}`),

    // Menetapkan foto tertentu sebagai foto utama (primary)
    setPrimaryAssetPhoto: async (id, photoId) =>
        await api.patch(`/assets/${id}/photos/${photoId}/primary`),

    // Mengambil data statistik dan ringkasan dashboard yang sudah dihitung di backend
    getDashboard: async () => await api.get('/dashboard'),

    // Menyimpan riwayat scan QR admin ke database backend
    recordScan: async (payload) => await api.post('/scan-histories', payload),

    // Mengambil data publik aset berdasarkan qr_token UUID (tanpa login)
    scanPublicQr: async (qrToken) => await api.get(`/public/scan/${qrToken}`),
};

export default assetService;
