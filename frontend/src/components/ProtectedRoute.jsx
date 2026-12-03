import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Loader2 } from 'lucide-react';

// Penjaga rute halaman admin: mengarahkan ke /login jika belum login
export default function ProtectedRoute({ children }) {
    const { isAuthenticated, isLoading } = useAuth();
    const location = useLocation();

    if (isLoading) {
        return (
            <div className="min-h-screen bg-[#F8F6F4] flex flex-col items-center justify-center p-4">
                <Loader2 className="w-9 h-9 text-[#C2410C] animate-spin mb-3" />
                <p className="text-sm font-medium text-[#78716C]">Memeriksa sesi login...</p>
            </div>
        );
    }

    if (!isAuthenticated) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    return children;
}
