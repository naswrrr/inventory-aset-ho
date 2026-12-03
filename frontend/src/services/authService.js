import api from './api';

// Service autentikasi Admin (login, cek profil sesi, dan logout)
export const authService = {
    login: (credentials) => api.post('/auth/login', credentials),
    getProfile: () => api.get('/auth/me'),
    logout: () => api.post('/auth/logout'),
};

export default authService;
