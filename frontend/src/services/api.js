import axios from 'axios';

// Mengambil alamat basis API dari environment (fallback ke /api agar lewat proxy Vite)
const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

// Kunci penyimpanan token login di browser
export const TOKEN_STORAGE_KEY = 'auth_token_inventaris';

/**
 * Mengambil token yang tersimpan di localStorage (Ingat saya) atau sessionStorage.
 */
export function getStoredToken() {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || sessionStorage.getItem(TOKEN_STORAGE_KEY);
}

/**
 * Menyimpan token ke penyimpanan yang sesuai pilihan "Ingat saya".
 */
export function saveStoredToken(token, remember = true) {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    if (remember) {
        localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
        sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    }
}

/**
 * Menghapus token dari kedua penyimpanan browser.
 */
export function clearStoredToken() {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
}

// Instance Axios terpusat untuk semua halaman
const api = axios.create({
    baseURL: BASE_URL,
    timeout: 15000,
    headers: {
        Accept: 'application/json',
    },
});

// Request Interceptor: sisipkan Bearer Token untuk endpoint non-publik
api.interceptors.request.use(
    (config) => {
        const isPublicEndpoint =
            config.url &&
            (config.url.startsWith('/public/') || config.url.startsWith('public/'));

        if (!isPublicEndpoint) {
            const token = getStoredToken();
            if (token) {
                config.headers.Authorization = `Bearer ${token}`;
            }
        }

        if (config.data instanceof FormData) {
            delete config.headers['Content-Type'];
        }

        return config;
    },
    (error) => Promise.reject(error)
);

// Response Interceptor: kembalikan data langsung dan tangani 401 (sesi habis)
api.interceptors.response.use(
    (response) => response.data,
    (error) => {
        if (error.response && error.response.status === 401) {
            const requestUrl = error.config?.url || '';
            const isLoginRequest =
                requestUrl.includes('/auth/login') || requestUrl.endsWith('auth/login');

            if (!isLoginRequest) {
                clearStoredToken();
                window.dispatchEvent(
                    new CustomEvent('auth:unauthorized', {
                        detail: {
                            url: requestUrl,
                            message: error.response?.data?.message || 'Sesi berakhir',
                        },
                    })
                );
            }
        }

        return Promise.reject(error);
    }
);

export default api;
