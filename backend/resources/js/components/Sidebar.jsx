import React from 'react';
import { NavLink } from 'react-router-dom';
import {
    LayoutDashboard,
    FolderTree,
    MapPin,
    Users,
    Package,
    History,
    ChevronLeft,
    ChevronRight,
    X,
    Box,
    ShieldCheck
} from 'lucide-react';

/**
 * Daftar navigasi menu internal Admin IT
 */
const navItems = [
    {
        name: 'Dashboard',
        path: '/admin',
        icon: LayoutDashboard,
        end: true, // Hanya aktif bila path tepat '/admin'
    },
    {
        name: 'Data Kategori',
        path: '/admin/categories',
        icon: FolderTree,
        end: false,
    },
    {
        name: 'Data Lokasi',
        path: '/admin/locations',
        icon: MapPin,
        end: false,
    },
    {
        name: 'Data PIC',
        path: '/admin/persons',
        icon: Users,
        end: false,
    },
    {
        name: 'Data Aset',
        path: '/admin/assets',
        icon: Package,
        end: false,
    },
    {
        name: 'Riwayat Aset',
        path: '/admin/histories',
        icon: History,
        end: false,
    },
];

export default function Sidebar({
    isCollapsed,
    onToggleCollapse,
    isMobileOpen,
    onCloseMobile,
}) {
    return (
        <>
            {/* Backdrop Overlay untuk Mobile */}
            {isMobileOpen && (
                <div
                    onClick={onCloseMobile}
                    className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-40 lg:hidden transition-opacity duration-200"
                    aria-hidden="true"
                />
            )}

            {/* Kontainer Sidebar */}
            <aside
                className={`
                    fixed lg:static inset-y-0 left-0 z-50
                    flex flex-col bg-slate-900 text-slate-200
                    border-r border-slate-800
                    transition-all duration-300 ease-in-out
                    ${isMobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
                    ${isCollapsed ? 'lg:w-20' : 'lg:w-64'}
                    w-64
                `}
            >
                {/* Header Sidebar: Logo & Nama Aplikasi */}
                <div className="h-16 flex items-center justify-between px-4 border-b border-slate-800 shrink-0">
                    <div className="flex items-center gap-3 overflow-hidden">
                        <div className="w-10 h-10 bg-blue-600 text-white rounded-xl flex items-center justify-center shrink-0 shadow-md shadow-blue-500/20">
                            <Box className="w-5 h-5" />
                        </div>
                        {(!isCollapsed || isMobileOpen) && (
                            <div className="truncate">
                                <span className="font-bold text-white text-base tracking-tight block truncate">
                                    Inventaris HO
                                </span>
                                <span className="text-[11px] text-slate-400 font-medium block truncate">
                                    Admin IT Portal
                                </span>
                            </div>
                        )}
                    </div>

                    {/* Tombol Tutup Mobile */}
                    <button
                        type="button"
                        onClick={onCloseMobile}
                        className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
                        title="Tutup Menu"
                        aria-label="Tutup Menu"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Badge Role Admin IT */}
                {(!isCollapsed || isMobileOpen) && (
                    <div className="px-4 py-3 border-b border-slate-800/60 bg-slate-950/40">
                        <div className="flex items-center gap-2 text-xs text-blue-400 font-medium">
                            <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0" />
                            <span className="truncate">Hak Akses: Administrator IT</span>
                        </div>
                    </div>
                )}

                {/* Navigasi Menu Utama */}
                <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
                    {navItems.map((item) => {
                        const Icon = item.icon;
                        return (
                            <NavLink
                                key={item.path}
                                to={item.path}
                                end={item.end}
                                onClick={() => {
                                    if (isMobileOpen) {
                                        onCloseMobile();
                                    }
                                }}
                                className={({ isActive }) => `
                                    flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors
                                    ${isCollapsed && !isMobileOpen ? 'justify-center' : ''}
                                    ${
                                        isActive
                                            ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/25 font-semibold'
                                            : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
                                    }
                                `}
                                title={isCollapsed && !isMobileOpen ? item.name : undefined}
                            >
                                <Icon className="w-5 h-5 shrink-0" />
                                {(!isCollapsed || isMobileOpen) && (
                                    <span className="truncate">{item.name}</span>
                                )}
                            </NavLink>
                        );
                    })}
                </nav>

                {/* Footer Sidebar: Tombol Ciutkan (Desktop) */}
                <div className="hidden lg:flex items-center justify-between p-3 border-t border-slate-800 bg-slate-950/40">
                    {!isCollapsed && (
                        <span className="text-xs text-slate-500 pl-2 font-medium truncate">
                            v1.0 • Laravel & React
                        </span>
                    )}
                    <button
                        type="button"
                        onClick={onToggleCollapse}
                        className={`
                            p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition
                            ${isCollapsed ? 'mx-auto' : ''}
                        `}
                        title={isCollapsed ? 'Buka Sidebar' : 'Ciutkan Sidebar'}
                        aria-label={isCollapsed ? 'Buka Sidebar' : 'Ciutkan Sidebar'}
                    >
                        {isCollapsed ? (
                            <ChevronRight className="w-4 h-4" />
                        ) : (
                            <ChevronLeft className="w-4 h-4" />
                        )}
                    </button>
                </div>
            </aside>
        </>
    );
}
