import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import AdminLayout from './layouts/AdminLayout';
import LoginPage from './pages/LoginPage';
import PublicScanPlaceholder from './pages/PublicScanPlaceholder';
import DashboardPage from './pages/admin/DashboardPage';
import CategoriesPage from './pages/admin/CategoriesPage';
import LocationsPage from './pages/admin/LocationsPage';
import PersonsPage from './pages/admin/PersonsPage';
import AssetsPage from './pages/admin/AssetsPage';
import AssetHistoriesPage from './pages/admin/AssetHistoriesPage';

export default function App() {
    return (
        <AuthProvider>
            <BrowserRouter>
                <Routes>
                    {/* Rute Publik: Login Admin IT */}
                    <Route path="/login" element={<LoginPage />} />

                    {/* Rute Publik: Pemindaian QR Code (Bebas Login) */}
                    <Route path="/scan/:qrToken" element={<PublicScanPlaceholder />} />

                    {/* Rute Terproteksi: Halaman Internal Admin IT dengan AdminLayout */}
                    <Route
                        path="/admin"
                        element={
                            <ProtectedRoute>
                                <AdminLayout />
                            </ProtectedRoute>
                        }
                    >
                        {/* Dashboard Utama */}
                        <Route index element={<DashboardPage />} />

                        {/* Rute Modul Master Data (Placeholder Informatif Tahap 6D) */}
                        <Route path="categories" element={<CategoriesPage />} />
                        <Route path="locations" element={<LocationsPage />} />
                        <Route path="persons" element={<PersonsPage />} />

                        {/* Rute Modul Aset & Riwayat (Placeholder Informatif Tahap 6D) */}
                        <Route path="assets" element={<AssetsPage />} />
                        <Route path="histories" element={<AssetHistoriesPage />} />
                    </Route>

                    {/* Default Route: Alihkan ke /admin (jika belum login, ProtectedRoute akan mengarahkan ke /login) */}
                    <Route path="/" element={<Navigate to="/admin" replace />} />

                    {/* Fallback 404 Route: Alihkan ke halaman awal */}
                    <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
            </BrowserRouter>
        </AuthProvider>
    );
}
