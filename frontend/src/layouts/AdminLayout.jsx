import React, { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';
import LogoutModal from '../components/LogoutModal';
import { useAuth } from '../contexts/AuthContext';

export default function AdminLayout() {
    const { logout } = useAuth();
    const navigate = useNavigate();

    const [isMobileOpen, setIsMobileOpen] = useState(false);
    const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
    const [isLoggingOut, setIsLoggingOut] = useState(false);

    // Menjalankan proses logout saat admin menekan "Ya, Keluar" di dialog
    const handleConfirmLogout = async () => {
        if (isLoggingOut) return;
        setIsLoggingOut(true);

        // Tandai logout sebelum state auth dihapus agar ProtectedRoute tetap meneruskan notif ke LoginPage
        try {
            sessionStorage.setItem('bkl_logged_out', '1');
        } catch {
            // Abaikan jika sessionStorage tidak tersedia
        }

        try {
            await logout();
        } finally {
            setIsLoggingOut(false);
            setIsLogoutModalOpen(false);
            navigate('/login', { state: { loggedOut: true }, replace: true });
        }
    };

    return (
        <div className="min-h-screen bg-[#F8F6F4] flex text-[#1C1714]">
            <Sidebar
                isMobileOpen={isMobileOpen}
                onCloseMobile={() => setIsMobileOpen(false)}
                onRequestLogout={() => setIsLogoutModalOpen(true)}
            />

            <div className="flex-1 flex flex-col min-w-0 min-h-screen">
                <Header onOpenMobileMenu={() => setIsMobileOpen(true)} />

                <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
                    <Outlet />
                </main>
            </div>

            {/* Dialog konfirmasi keluar akun */}
            <LogoutModal
                isOpen={isLogoutModalOpen}
                isLoggingOut={isLoggingOut}
                onConfirm={handleConfirmLogout}
                onCancel={() => !isLoggingOut && setIsLogoutModalOpen(false)}
            />
        </div>
    );
}
