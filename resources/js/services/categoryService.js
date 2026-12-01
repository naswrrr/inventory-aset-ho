import api from './api';

/**
 * Service API untuk Pengelolaan Master Data Kategori
 * Menggunakan instance Axios terpusat dengan otentikasi Sanctum Bearer Token.
 */
const categoryService = {
    /**
     * Mengambil daftar kategori dengan dukungan filter pencarian dan paginasi.
     * @param {Object} params - Parameter query { search, page, per_page, all }
     * @returns {Promise<Object>} { success, message, data: Array, meta: Object }
     */
    getCategories: async (params = {}) => {
        return await api.get('/categories', { params });
    },

    /**
     * Mengambil detail satu kategori berdasarkan ID.
     * @param {number|string} id - ID Kategori
     * @returns {Promise<Object>} { success, message, data: Object }
     */
    getCategory: async (id) => {
        return await api.get(`/categories/${id}`);
    },

    /**
     * Menambahkan kategori baru.
     * @param {Object} data - Payload { code, name, description }
     * @returns {Promise<Object>} { success, message, data: Object }
     */
    createCategory: async (data) => {
        return await api.post('/categories', data);
    },

    /**
     * Memperbarui data kategori.
     * @param {number|string} id - ID Kategori
     * @param {Object} data - Payload { code, name, description }
     * @returns {Promise<Object>} { success, message, data: Object }
     */
    updateCategory: async (id, data) => {
        return await api.put(`/categories/${id}`, data);
    },

    /**
     * Menghapus kategori berdasarkan ID.
     * Ditolak oleh backend (409 Conflict) jika kategori masih memiliki relasi aset.
     * @param {number|string} id - ID Kategori
     * @returns {Promise<Object>} { success, message }
     */
    deleteCategory: async (id) => {
        return await api.delete(`/categories/${id}`);
    },
};

export default categoryService;
