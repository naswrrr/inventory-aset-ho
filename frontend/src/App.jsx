import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import AdminLayout from './layouts/AdminLayout';
import LoginPage from './pages/LoginPage';
import UserScanPage from './pages/UserScanPage';
import UserAssetDetailPage from './pages/UserAssetDetailPage';
import DashboardPage from './pages/admin/DashboardPage';
import AssetsPage from './pages/admin/AssetsPage';
import AssetFormPage from './pages/admin/AssetFormPage';
import AssetDetailPage from './pages/admin/AssetDetailPage';
import AdminScanPage from './pages/admin/AdminScanPage';
import CategoriesPage from './pages/admin/CategoriesPage';
import LocationsPage from './pages/admin/LocationsPage';

export default function App() {
    return (
        <AuthProvider>
            <BrowserRouter>
                <Routes>
                    {/* Rute Publik: Login Admin */}
                    <Route path="/login" element={<LoginPage />} />

                    {/* Rute Publik: Scan QR & Detail Aset untuk User (Bebas Login) */}
                    <Route path="/scan" element={<UserScanPage />} />
                    <Route path="/scan/:qrToken" element={<UserAssetDetailPage />} />

                    {/* Rute Terproteksi: Halaman Admin (wajib login) */}
                    <Route
                        path="/admin"
                        element={
                            <ProtectedRoute>
                                <AdminLayout />
                            </ProtectedRoute>
                        }
                    >
                        <Route index element={<DashboardPage />} />
                        <Route path="assets" element={<AssetsPage />} />
                        <Route path="assets/create" element={<AssetFormPage />} />
                        <Route path="assets/:id" element={<AssetDetailPage />} />
                        <Route path="assets/:id/edit" element={<AssetFormPage />} />
                        <Route path="scan" element={<AdminScanPage />} />
                        <Route path="categories" element={<CategoriesPage />} />
                        <Route path="locations" element={<LocationsPage />} />
                    </Route>

                    {/* Rute awal diarahkan ke /admin (otomatis ke /login jika belum login) */}
                    <Route path="/" element={<Navigate to="/admin" replace />} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
            </BrowserRouter>
        </AuthProvider>
    );
}
