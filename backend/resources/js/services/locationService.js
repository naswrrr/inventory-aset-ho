import api from './api';

/**
 * Service API untuk Pengelolaan Master Data Lokasi
 * Menggunakan instance Axios terpusat dengan otentikasi Sanctum Bearer Token.
 */
const locationService = {
    /**
     * Mengambil daftar lokasi dengan dukungan filter pencarian, lantai/gedung, dan paginasi.
     * @param {Object} params - Parameter query { search, building_floor, page, per_page, all }
     * @returns {Promise<Object>} { success, message, data: Array, meta: Object }
     */
    getLocations: async (params = {}) => {
        return await api.get('/locations', { params });
    },

    /**
     * Mengambil detail satu lokasi berdasarkan ID.
     * @param {number|string} id - ID Lokasi
     * @returns {Promise<Object>} { success, message, data: Object }
     */
    getLocation: async (id) => {
        return await api.get(`/locations/${id}`);
    },

    /**
     * Menambahkan lokasi baru.
     * @param {Object} data - Payload { name, building_floor, description }
     * @returns {Promise<Object>} { success, message, data: Object }
     */
    createLocation: async (data) => {
        return await api.post('/locations', data);
    },

    /**
     * Memperbarui data lokasi.
     * @param {number|string} id - ID Lokasi
     * @param {Object} data - Payload { name, building_floor, description }
     * @returns {Promise<Object>} { success, message, data: Object }
     */
    updateLocation: async (id, data) => {
        return await api.put(`/locations/${id}`, data);
    },

    /**
     * Menghapus lokasi berdasarkan ID.
     * Ditolak oleh backend (409 Conflict) jika lokasi masih memiliki relasi aset.
     * @param {number|string} id - ID Lokasi
     * @returns {Promise<Object>} { success, message }
     */
    deleteLocation: async (id) => {
        return await api.delete(`/locations/${id}`);
    },
};

export default locationService;
