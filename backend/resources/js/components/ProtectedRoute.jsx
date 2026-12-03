import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Loader2 } from 'lucide-react';

/**
 * Komponen Pelindung Rute Halaman Admin IT (Route Guard).
 * Memastikan hanya Admin IT dengan sesi token aktif yang dapat mengakses halaman terproteksi.
 * 
 * CATATAN KEAMANAN:
 * Pemeriksaan sisi klien ini bertujuan untuk kenyamanan navigasi pengguna (UX).
 * Keamanan data sesungguhnya ditegakkan secara absolut oleh middleware backend Laravel
 * (auth:sanctum dan EnsureAccountIsActive) pada setiap panggilan API.
 */
export default function ProtectedRoute({ children }) {
    const { isAuthenticated, isLoading } = useAuth();
    const location = useLocation();

    // Tampilkan indikator loading selama pemeriksaan status sesi backend berlangsung
    if (isLoading) {
        return (
            <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
                <Loader2 className="w-10 h-10 text-blue-600 animate-spin mb-3" />
                <p className="text-slate-600 font-medium text-sm">Memeriksa sesi login Administrator IT...</p>
            </div>
        );
    }

    // Jika tidak terautentikasi, arahkan pengguna ke halaman login dengan menyimpan lokasi asal
    if (!isAuthenticated) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    return children;
}
