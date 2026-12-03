import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';

export default function AdminLayout() {
    // State sidebar collapse (desktop)
    const [isCollapsed, setIsCollapsed] = useState(() => {
        try {
            return localStorage.getItem('admin_sidebar_collapsed') === 'true';
        } catch {
            return false;
        }
    });

    // State sidebar drawer (mobile)
    const [isMobileOpen, setIsMobileOpen] = useState(false);

    const handleToggleCollapse = () => {
        setIsCollapsed((prev) => {
            const next = !prev;
            try {
                localStorage.setItem('admin_sidebar_collapsed', String(next));
            } catch {
                // Ignore storage error
            }
            return next;
        });
    };

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row text-slate-900 font-sans antialiased">
            {/* Sidebar Navigasi */}
            <Sidebar
                isCollapsed={isCollapsed}
                onToggleCollapse={handleToggleCollapse}
                isMobileOpen={isMobileOpen}
                onCloseMobile={() => setIsMobileOpen(false)}
            />

            {/* Area Utama (Header + Konten Halaman + Footer) */}
            <div className="flex-1 flex flex-col min-w-0 min-h-screen">
                {/* Header Global */}
                <Header onOpenMobileMenu={() => setIsMobileOpen(true)} />

                {/* Konten Halaman Aktif (Diisi oleh Outlet) */}
                <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
                    <Outlet />
                </main>

                {/* Footer Internal */}
                <footer className="py-4 px-6 border-t border-slate-200 bg-white text-center sm:flex sm:justify-between sm:items-center text-xs text-slate-500 shrink-0">
                    <p>© 2026 Sistem Inventaris Aset Kantor Operasional (HO). Hak Cipta Dilindungi.</p>
                    <p className="mt-1 sm:mt-0 font-medium">Laravel 13 • React SPA • Sanctum Auth</p>
                </footer>
            </div>
        </div>
    );
}
