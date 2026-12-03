import axios from 'axios';

/**
 * Konfigurasi Base URL API:
 * Mengambil dari environment variable VITE_API_BASE_URL jika tersedia.
 * Fallback aman ke '/api' (relatif terhadap host yang sama) untuk menghindari hardcoded URL produksi.
 */
const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

/**
 * Kunci penyimpanan token di localStorage.
 * CATATAN KEAMANAN: Penyimpanan token di localStorage rentan terhadap serangan XSS.
 * Jangan menyimpan data sensitif lain atau password di browser.
 */
export const TOKEN_STORAGE_KEY = 'auth_token_inventaris';

/**
 * Instance Axios Terpusat untuk seluruh komunikasi API Backend Laravel.
 */
const api = axios.create({
    baseURL: BASE_URL,
    timeout: 15000,
    headers: {
        Accept: 'application/json',
    },
});

/**
 * Request Interceptor:
 * 1. Menyisipkan Authorization Bearer Token jika tersedia di localStorage.
 * 2. Mengecualikan penyisipan token untuk endpoint publik (misal: /public/scan/{qr_token}).
 * 3. Menghindari penetapan Content-Type multipart/form-data manual agar browser dapat
 *    menghasilkan boundary multipart secara otomatis saat upload berkas foto.
 */
api.interceptors.request.use(
    (config) => {
        // Cek apakah request ditujukan ke endpoint publik scan QR
        const isPublicEndpoint = config.url && (
            config.url.startsWith('/public/') || 
            config.url.startsWith('public/')
        );

        // Sisipkan Bearer Token hanya untuk endpoint non-publik
        if (!isPublicEndpoint) {
            const token = localStorage.getItem(TOKEN_STORAGE_KEY);
            if (token) {
                config.headers.Authorization = `Bearer ${token}`;
            }
        }

        // Jika request membawa FormData (misal upload foto), biarkan Axios/Browser
        // menentukan Content-Type beserta boundary multipart-nya secara otomatis.
        if (config.data instanceof FormData) {
            delete config.headers['Content-Type'];
        }

        return config;
    },
    (error) => Promise.reject(error)
);

/**
 * Response Interceptor:
 * 1. Mengembalikan response.data secara langsung jika pemanggilan sukses.
 * 2. Mengintersepsi error HTTP 401 (Unauthorized / Token Kedaluwarsa) untuk
 *    membersihkan token lokal dan memicu event 'auth:unauthorized'.
 * 3. Meneruskan error terstruktur untuk penanganan spesifik pada komponen UI.
 */
api.interceptors.response.use(
    (response) => response.data,
    (error) => {
        if (error.response) {
            const status = error.response.status;

            // Penanganan 401 Unauthorized (Token invalid atau kedaluwarsa)
            if (status === 401) {
                // Abaikan jika request berasal dari proses submit login (/auth/login)
                // agar kesalahan kredensial tidak memicu event unauthorized logout
                const requestUrl = error.config?.url || '';
                const isLoginRequest = requestUrl.includes('/auth/login') || requestUrl.endsWith('auth/login');

                if (!isLoginRequest) {
                    localStorage.removeItem(TOKEN_STORAGE_KEY);
                    // Dispatch event global agar AuthContext dapat mereset state sesi
                    window.dispatchEvent(new CustomEvent('auth:unauthorized', {
                        detail: {
                            url: requestUrl,
                            message: error.response?.data?.message || 'Unauthorized',
                        }
                    }));
                }
            }
        }

        return Promise.reject(error);
    }
);

export default api;
