import React, { useEffect, useState, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Box, Check, Wrench, AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import assetService from '../../services/assetService';
import AssetLaptopIllustration from '../../components/AssetLaptopIllustration';
import {
    formatTanggalWaktu,
    getApiErrorMessage,
    resolveAssetPhotoUrl,
} from '../../utils/assetHelpers';

const INITIAL_DASHBOARD = {
    cards: {
        total: 0,
        baik: 0,
        perlu_perawatan: 0,
        rusak: 0,
    },
    donut: {
        total: 0,
        items: [
            { key: 'Baik', count: 0, percentage: 0 },
            { key: 'Perlu Perawatan', count: 0, percentage: 0 },
            { key: 'Rusak', count: 0, percentage: 0 },
        ],
    },
    monthly_summary: [],
    assets_by_condition: {
        Baik: [],
        'Perlu Perawatan': [],
        Rusak: [],
    },
    recent_activities: [],
};

const DONUT_DOT_COLORS = {
    Baik: 'bg-[#16A34A]',
    'Perlu Perawatan': 'bg-[#F05D24]',
    Rusak: 'bg-[#9CA3AF]',
};

export default function DashboardPage() {
    const [dashboard, setDashboard] = useState(INITIAL_DASHBOARD);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState('');

    // State kondisi terpilih untuk drill-down grafik donat & tabel aset
    const [selectedCondition, setSelectedCondition] = useState('Baik');

    // State item Aktivitas Terbaru yang dipilih untuk kotak "Detail perubahan"
    const [selectedActivityId, setSelectedActivityId] = useState(null);

    const conditionTableRef = useRef(null);

    // Mengambil seluruh ringkasan statistik & aktivitas Dashboard yang sudah dihitung di backend
    const loadDashboardOverview = useCallback(async () => {
        setIsLoading(true);
        setLoadError('');

        try {
            const res = await assetService.getDashboard();
            const payload = res?.data || INITIAL_DASHBOARD;
            const nextActivities = Array.isArray(payload.recent_activities) ? payload.recent_activities : [];

            setDashboard({
                cards: payload.cards || INITIAL_DASHBOARD.cards,
                donut: payload.donut || INITIAL_DASHBOARD.donut,
                monthly_summary: Array.isArray(payload.monthly_summary) ? payload.monthly_summary : [],
                assets_by_condition: payload.assets_by_condition || INITIAL_DASHBOARD.assets_by_condition,
                recent_activities: nextActivities,
            });
            setSelectedActivityId(nextActivities[0]?.id || null);
        } catch (err) {
            setLoadError(getApiErrorMessage(err, 'Gagal memuat ringkasan dashboard.'));
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        loadDashboardOverview();
    }, [loadDashboardOverview]);

    // Handler saat item legenda atau irisan donat ditekan
    const handleSelectCondition = (condition) => {
        setSelectedCondition(condition);
        if (window.innerWidth < 1024 && conditionTableRef.current) {
            conditionTableRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
    };

    const cards = dashboard.cards;
    const donutTotal = dashboard.donut?.total || 0;
    const donutItems = Array.isArray(dashboard.donut?.items) && dashboard.donut.items.length > 0
        ? dashboard.donut.items
        : INITIAL_DASHBOARD.donut.items;

    const baikItem = donutItems.find((item) => item.key === 'Baik') || { count: 0, percentage: 0 };
    const perawatanItem = donutItems.find((item) => item.key === 'Perlu Perawatan') || { count: 0, percentage: 0 };
    const rusakItem = donutItems.find((item) => item.key === 'Rusak') || { count: 0, percentage: 0 };

    // Geometri lingkaran SVG donat
    const radius = 52;
    const circumference = 2 * Math.PI * radius;
    const baikLen = donutTotal > 0 ? (baikItem.count / donutTotal) * circumference : 0;
    const perawatanLen = donutTotal > 0 ? (perawatanItem.count / donutTotal) * circumference : 0;
    const rusakLen = donutTotal > 0 ? (rusakItem.count / donutTotal) * circumference : 0;

    const monthlyBars = dashboard.monthly_summary || [];
    const maxBarCount = Math.max(...monthlyBars.map((b) => b.count), 1);

    const conditionAssets = Array.isArray(dashboard.assets_by_condition?.[selectedCondition])
        ? dashboard.assets_by_condition[selectedCondition]
        : [];

    const activities = dashboard.recent_activities || [];
    const selectedActivity = activities.find((a) => a.id === selectedActivityId) || activities[0] || null;

    const statCards = [
        {
            title: 'Total Aset',
            value: cards.total,
            icon: Box,
            iconBg: 'bg-[#F05D24]/12',
            iconColor: 'text-[#F05D24]',
        },
        {
            title: 'Kondisi Baik',
            value: cards.baik,
            icon: Check,
            iconBg: 'bg-[#E6F9EE]',
            iconColor: 'text-[#16A34A]',
        },
        {
            title: 'Perlu Perawatan',
            value: cards.perlu_perawatan,
            icon: Wrench,
            iconBg: 'bg-[#F05D24]/12',
            iconColor: 'text-[#F05D24]',
        },
        {
            title: 'Rusak',
            value: cards.rusak,
            icon: AlertCircle,
            iconBg: 'bg-[#FEE2E2]',
            iconColor: 'text-[#DC2626]',
        },
    ];

    return (
        <div className="space-y-6">
            {/* Judul halaman */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                    <h1 className="text-2xl font-bold text-[#1C1714] tracking-tight">Dashboard</h1>
                    <p className="text-sm text-[#78716C] mt-0.5">Ringkasan kondisi aset perusahaan</p>
                </div>
                {loadError && (
                    <button
                        type="button"
                        onClick={loadDashboardOverview}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E7E2DC] text-xs font-semibold text-[#F05D24] hover:bg-[#FAF8F6] self-start cursor-pointer"
                    >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Muat Ulang</span>
                    </button>
                )}
            </div>

            {loadError && (
                <div className="p-4 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-sm flex items-center gap-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{loadError}</span>
                </div>
            )}

            {/* Baris 1: 4 Kartu Statistik */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {statCards.map((card) => {
                    const Icon = card.icon;
                    return (
                        <div
                            key={card.title}
                            className="bg-white rounded-2xl border border-[#EAE6E1] p-5 flex items-center gap-4 shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
                        >
                            <div className={`w-11 h-11 rounded-xl ${card.iconBg} ${card.iconColor} flex items-center justify-center shrink-0`}>
                                <Icon className="w-5 h-5" />
                            </div>
                            <div>
                                <p className="text-xs font-medium text-[#78716C]">{card.title}</p>
                                <p className="text-2xl font-bold text-[#1C1714] mt-0.5 leading-tight">
                                    {isLoading ? '...' : card.value}
                                </p>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Baris 2: Grafik Batang + Grafik Donat Kondisi Fisik */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 bg-white rounded-2xl border border-[#EAE6E1] p-6">
                    <h2 className="text-base font-bold text-[#1C1714]">Ringkasan Aset</h2>
                    <p className="text-xs text-[#78716C] mt-0.5 mb-6">Jumlah aset per bulan</p>

                    {isLoading ? (
                        <div className="h-48 flex items-center justify-center text-xs text-[#78716C]">
                            <Loader2 className="w-5 h-5 animate-spin text-[#F05D24] mr-2" />
                            Memuat data...
                        </div>
                    ) : monthlyBars.length === 0 ? (
                        <div className="h-48 flex items-center justify-center text-xs text-[#78716C]">
                            Belum ada data aset
                        </div>
                    ) : (
                        <div className="w-full overflow-x-auto">
                            <svg
                                viewBox="0 0 420 175"
                                className="w-full h-48 min-w-[300px]"
                                role="img"
                                aria-label="Grafik batang jumlah aset 6 bulan terakhir"
                            >
                                {monthlyBars.map((bar, idx) => {
                                    const barWidth = 34;
                                    const spacing = 66;
                                    const x = 24 + idx * spacing;
                                    const maxHeight = 115;
                                    const barHeight = bar.count > 0 ? Math.max((bar.count / maxBarCount) * maxHeight, 12) : 6;
                                    const y = 135 - barHeight;

                                    return (
                                        <g key={bar.key}>
                                            <title>{`${bar.label}: ${bar.count} aset`}</title>
                                            <rect
                                                x={x}
                                                y={y}
                                                width={barWidth}
                                                height={barHeight}
                                                rx="6"
                                                fill={bar.count > 0 ? '#F05D24' : '#F3EFEA'}
                                            />
                                            {bar.count > 0 && (
                                                <text
                                                    x={x + barWidth / 2}
                                                    y={y - 6}
                                                    textAnchor="middle"
                                                    fontSize="11"
                                                    fontWeight="600"
                                                    fill="#57534E"
                                                >
                                                    {bar.count}
                                                </text>
                                            )}
                                            <text
                                                x={x + barWidth / 2}
                                                y={158}
                                                textAnchor="middle"
                                                fontSize="12"
                                                fill="#78716C"
                                            >
                                                {bar.label}
                                            </text>
                                        </g>
                                    );
                                })}
                            </svg>
                        </div>
                    )}
                </div>

                {/* Kartu Grafik Donat */}
                <div className="lg:col-span-5 bg-white rounded-2xl border border-[#EAE6E1] p-6 flex flex-col">
                    <h2 className="text-base font-bold text-[#1C1714] mb-5">Kondisi Fisik Aset</h2>

                    <div className="flex-1 flex flex-col sm:flex-row items-center gap-6">
                        <div className="relative w-36 h-36 shrink-0">
                            <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
                                <circle
                                    cx="70"
                                    cy="70"
                                    r={radius}
                                    fill="none"
                                    stroke="#F3EFEA"
                                    strokeWidth="18"
                                />

                                {donutTotal > 0 && (
                                    <>
                                        {baikItem.count > 0 && (
                                            <circle
                                                cx="70"
                                                cy="70"
                                                r={radius}
                                                fill="none"
                                                stroke="#16A34A"
                                                strokeWidth="18"
                                                strokeDasharray={`${baikLen} ${circumference}`}
                                                strokeDashoffset={0}
                                                onClick={() => handleSelectCondition('Baik')}
                                                className="cursor-pointer transition-opacity hover:opacity-85"
                                            />
                                        )}

                                        {perawatanItem.count > 0 && (
                                            <circle
                                                cx="70"
                                                cy="70"
                                                r={radius}
                                                fill="none"
                                                stroke="#F05D24"
                                                strokeWidth="18"
                                                strokeDasharray={`${perawatanLen} ${circumference}`}
                                                strokeDashoffset={-baikLen}
                                                onClick={() => handleSelectCondition('Perlu Perawatan')}
                                                className="cursor-pointer transition-opacity hover:opacity-85"
                                            />
                                        )}

                                        {rusakItem.count > 0 && (
                                            <circle
                                                cx="70"
                                                cy="70"
                                                r={radius}
                                                fill="none"
                                                stroke="#9CA3AF"
                                                strokeWidth="18"
                                                strokeDasharray={`${rusakLen} ${circumference}`}
                                                strokeDashoffset={-(baikLen + perawatanLen)}
                                                onClick={() => handleSelectCondition('Rusak')}
                                                className="cursor-pointer transition-opacity hover:opacity-85"
                                            />
                                        )}
                                    </>
                                )}
                            </svg>

                            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                                <span className="text-2xl font-bold text-[#1C1714] leading-none">
                                    {isLoading ? '-' : donutTotal}
                                </span>
                                <span className="text-xs text-[#78716C] mt-1">Total</span>
                            </div>
                        </div>

                        <div className="flex-1 w-full space-y-2.5">
                            {donutItems.map((item) => {
                                const isSelected = selectedCondition === item.key;
                                const dotColor = DONUT_DOT_COLORS[item.key] || 'bg-[#9CA3AF]';
                                return (
                                    <button
                                        key={item.key}
                                        type="button"
                                        onClick={() => handleSelectCondition(item.key)}
                                        className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-sm transition cursor-pointer ${
                                            isSelected
                                                ? 'bg-[#F05D24]/10 border-[#F05D24] font-semibold text-[#1C1714]'
                                                : 'bg-white border-[#EAE6E1] hover:bg-[#FAF8F6] text-[#1C1714]'
                                        }`}
                                    >
                                        <span className="inline-flex items-center gap-2.5">
                                            <span className={`w-2.5 h-2.5 rounded-full ${dotColor}`} />
                                            <span>{item.key}</span>
                                        </span>
                                        <span className="font-semibold text-[#1C1714]">{item.percentage}%</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </div>

            {/* Baris 3: Tabel Daftar Aset per Kondisi + Aktivitas Terbaru */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div
                    ref={conditionTableRef}
                    className="lg:col-span-6 bg-white rounded-2xl border border-[#EAE6E1] p-6 flex flex-col"
                >
                    <div className="flex items-center justify-between gap-3 mb-4">
                        <h2 className="text-base font-bold text-[#1C1714]">
                            Daftar Aset: Kondisi {selectedCondition}
                        </h2>
                        <Link
                            to={`/admin/assets?kondisi=${encodeURIComponent(selectedCondition)}`}
                            className="text-xs font-semibold text-[#F05D24] hover:underline shrink-0"
                        >
                            Lihat semua →
                        </Link>
                    </div>

                    {isLoading ? (
                        <div className="py-10 text-center text-sm text-[#78716C]">Memuat data...</div>
                    ) : conditionAssets.length === 0 ? (
                        <div className="py-10 text-center text-sm text-[#78716C]">
                            Belum ada aset dengan kondisi ini
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm border-collapse">
                                <thead>
                                    <tr className="bg-[#FAF8F6] text-[11px] uppercase tracking-wider text-[#78716C] border-b border-[#EAE6E1]">
                                        <th className="py-2.5 px-3 font-semibold">Kode Aset</th>
                                        <th className="py-2.5 px-3 font-semibold">Nama Aset</th>
                                        <th className="py-2.5 px-3 font-semibold">Lokasi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[#F1EFEA]">
                                    {conditionAssets.map((asset) => {
                                        const thumbUrl = resolveAssetPhotoUrl(asset.primary_photo_url);
                                        return (
                                            <tr key={asset.id} className="hover:bg-[#FAF8F6]/70">
                                                <td className="py-3 px-3 font-medium text-[#1C1714] whitespace-nowrap">
                                                    {asset.asset_code}
                                                </td>
                                                <td className="py-3 px-3 text-[#1C1714]">
                                                    <Link
                                                        to={`/admin/assets/${asset.id}`}
                                                        className="inline-flex items-center gap-2.5 hover:text-[#F05D24] transition"
                                                    >
                                                        {/* Menampilkan gambar pertama (utama) di Dashboard jika sudah diunggah */}
                                                        <span className="w-8 h-8 rounded-lg overflow-hidden shrink-0 border border-[#EAE6E1]">
                                                            {thumbUrl ? (
                                                                <img
                                                                    src={thumbUrl}
                                                                    alt={asset.name}
                                                                    className="w-full h-full object-cover"
                                                                />
                                                            ) : (
                                                                <AssetLaptopIllustration className="w-full h-full p-1" />
                                                            )}
                                                        </span>
                                                        <span className="font-medium">{asset.name}</span>
                                                    </Link>
                                                </td>
                                                <td className="py-3 px-3 text-[#57534E]">
                                                    {asset.location_name || '-'}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                {/* Kanan: Aktivitas Terbaru & Kotak Detail Perubahan */}
                <div className="lg:col-span-6 bg-white rounded-2xl border border-[#EAE6E1] p-6 flex flex-col">
                    <h2 className="text-base font-bold text-[#1C1714] mb-4">Aktivitas Terbaru</h2>

                    {isLoading ? (
                        <div className="py-10 text-center text-sm text-[#78716C]">Memuat data...</div>
                    ) : activities.length === 0 ? (
                        <div className="py-10 text-center text-sm text-[#78716C]">
                            Belum ada aktivitas tercatat
                        </div>
                    ) : (
                        <>
                            <div className="divide-y divide-[#F1EFEA]">
                                {activities.map((item) => {
                                    const isSelected = selectedActivity?.id === item.id;
                                    return (
                                        <div
                                            key={item.id}
                                            className="py-3 flex items-center justify-between gap-3"
                                        >
                                            <div className="min-w-0">
                                                <p className="text-sm font-medium text-[#1C1714] truncate">
                                                    {item.title}
                                                </p>
                                                <p className="text-xs text-[#78716C] mt-0.5">
                                                    {formatTanggalWaktu(item.timestamp)}
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setSelectedActivityId(item.id)}
                                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition shrink-0 cursor-pointer ${
                                                    isSelected
                                                        ? 'border-[#F05D24] text-[#F05D24] bg-[#F05D24]/10'
                                                        : 'border-[#E7E2DC] text-[#57534E] bg-white hover:bg-[#FAF8F6]'
                                                }`}
                                            >
                                                Lihat detail
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>

                            {selectedActivity && (
                                <div className="mt-4 p-4 rounded-xl bg-[#F05D24]/8 border border-[#F05D24]/30 text-xs space-y-1">
                                    <p className="font-bold text-[#1C1714]">
                                        Detail perubahan: {selectedActivity.asset_name}
                                    </p>
                                    <p className="text-[#57534E]">
                                        {selectedActivity.detail_line}
                                    </p>
                                    <p className="text-[#78716C]">
                                        Diubah oleh {selectedActivity.user_name}, {formatTanggalWaktu(selectedActivity.timestamp)}
                                    </p>
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
