import api from './api';

/**
 * Service Layer untuk Autentikasi Admin IT
 * Mengonsumsi endpoint aktual backend Laravel:
 * - POST /api/auth/login
 * - GET  /api/auth/me
 * - POST /api/auth/logout
 */
export const authService = {
    /**
     * Mengirim kredensial login Admin IT ke backend.
     * @param {Object} credentials - { email, password }
     * @returns {Promise<Object>} { message, access_token, token_type, expires_at, user }
     */
    login: (credentials) => {
        return api.post('/auth/login', credentials);
    },

    /**
     * Mengambil profil Admin IT yang sedang terautentikasi.
     * @returns {Promise<Object>} { user: { id, name, email, is_active, created_at } }
     */
    getProfile: () => {
        return api.get('/auth/me');
    },

    /**
     * Menghapus token Sanctum aktif di sisi backend.
     * @returns {Promise<Object>} { message: "Logout berhasil." }
     */
    logout: () => {
        return api.post('/auth/logout');
    },
};

export default authService;
