import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import authService from '../services/authService';
import { TOKEN_STORAGE_KEY } from '../services/api';

const AuthContext = createContext(null);

/**
 * Provider Konteks Autentikasi Admin IT
 * Mengelola status login, profil pengguna, dan siklus hidup Bearer token.
 * SISTEM INI KHUSUS SINGLE-ROLE ADMIN IT. Tidak ada konsep multi-role atau kolom role.
 */
export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY));
    const [isLoading, setIsLoading] = useState(true);

    /**
     * Memverifikasi keabsahan sesi login dengan mengambil profil dari backend (/api/auth/me).
     */
    const checkAuth = useCallback(async () => {
        const storedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
        if (!storedToken) {
            setUser(null);
            setToken(null);
            setIsLoading(false);
            return;
        }

        try {
            const data = await authService.getProfile();
            if (data && data.user) {
                setUser(data.user);
                setToken(storedToken);
            } else {
                throw new Error('Format profil tidak valid');
            }
        } catch (err) {
            // Token kedaluwarsa atau tidak valid di sisi backend
            localStorage.removeItem(TOKEN_STORAGE_KEY);
            setUser(null);
            setToken(null);
        } finally {
            setIsLoading(false);
        }
    }, []);

    // Verifikasi sesi saat aplikasi pertama kali dimuat
    useEffect(() => {
        checkAuth();

        // Tangani event 'auth:unauthorized' jika interceptor api.js mendeteksi 401
        const handleUnauthorized = () => {
            // Bersihkan token lokal dan reset state user secara terpusat tanpa memanggil
            // endpoint logout backend lagi (mencegah loop request jika token sudah kedaluwarsa/dicabut)
            localStorage.removeItem(TOKEN_STORAGE_KEY);
            setUser(null);
            setToken(null);
        };

        window.addEventListener('auth:unauthorized', handleUnauthorized);
        return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
    }, [checkAuth]);

    /**
     * Menjalankan proses login Admin IT.
     * @param {string} email
     * @param {string} password
     * @returns {Promise<Object>} user data
     */
    const login = async (email, password) => {
        const data = await authService.login({ email, password });

        if (data && data.access_token) {
            localStorage.setItem(TOKEN_STORAGE_KEY, data.access_token);
            setToken(data.access_token);
            setUser(data.user);
            return data.user;
        }

        throw new Error('Gagal mendapatkan token autentikasi dari server.');
    };

    /**
     * Menjalankan proses logout Admin IT.
     * Memanggil backend untuk mencabut token, kemudian membersihkan state lokal.
     */
    const logout = async () => {
        try {
            await authService.logout();
        } catch (err) {
            // Tetap bersihkan sesi lokal meskipun request logout backend gagal
        } finally {
            localStorage.removeItem(TOKEN_STORAGE_KEY);
            setUser(null);
            setToken(null);
        }
    };

    const value = {
        user,
        token,
        isAuthenticated: !!token && !!user,
        isLoading,
        login,
        logout,
        checkAuth,
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
}

/**
 * Custom hook untuk mengakses state autentikasi Admin IT
 */
export function useAuth() {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth harus digunakan di dalam <AuthProvider>');
    }
    return context;
}

export default AuthContext;
