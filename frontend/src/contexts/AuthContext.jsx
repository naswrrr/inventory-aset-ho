import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import authService from '../services/authService';
import { getStoredToken, saveStoredToken, clearStoredToken } from '../services/api';

const AuthContext = createContext(null);

// Penyedia status login Admin (token Bearer Sanctum dan profil pengguna)
export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [token, setToken] = useState(() => getStoredToken());
    const [isLoading, setIsLoading] = useState(true);

    // Memeriksa keabsahan sesi token ke backend saat halaman dimuat
    const checkAuth = useCallback(async () => {
        const storedToken = getStoredToken();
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
        } catch {
            clearStoredToken();
            setUser(null);
            setToken(null);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        checkAuth();

        const handleUnauthorized = () => {
            clearStoredToken();
            setUser(null);
            setToken(null);
        };

        window.addEventListener('auth:unauthorized', handleUnauthorized);
        return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
    }, [checkAuth]);

    // Proses login admin; rememberMe menentukan localStorage atau sessionStorage
    const login = async (email, password, rememberMe = true) => {
        const data = await authService.login({ email, password });

        if (data && data.access_token) {
            saveStoredToken(data.access_token, rememberMe);
            setToken(data.access_token);
            setUser(data.user);
            return data.user;
        }

        throw new Error('Gagal mendapatkan token autentikasi dari server.');
    };

    // Proses logout admin: panggil backend, lalu hapus sesi lokal meski request gagal
    const logout = async () => {
        try {
            await authService.logout();
        } catch {
            // Tetap lanjut menghapus token lokal meski endpoint logout gagal
        } finally {
            clearStoredToken();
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

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth harus digunakan di dalam AuthProvider');
    }
    return context;
}

export default AuthContext;
