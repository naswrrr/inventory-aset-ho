import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Box, Check, Wrench, AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import assetService from '../../services/assetService';
import AssetLaptopIllustration from '../../components/AssetLaptopIllustration';
import {
    formatTanggalWaktu,
    getApiErrorMessage,
    getBackendStatusLabel,
    getScanHistory,
    mapStatusToUiCondition,
    resolveAssetPhotoUrl,
} from '../../utils/assetHelpers';

const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

// Menghitung jumlah aset terdaftar per bulan selama 6 bulan terakhir dari created_at
function buildSixMonthCounts(assets) {
    const now = new Date();
    const months = [];

    for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        months.push({
            key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
            label: BULAN_PENDEK[d.getMonth()],
            count: 0,
        });
    }

    assets.forEach((asset) => {
        if (!asset?.created_at) return;
        const created = new Date(asset.created_at);
        if (Number.isNaN(created.getTime())) return;
        const key = `${created.getFullYear()}-${String(created.getMonth() + 1).padStart(2, '0')}`;
        const bucket = months.find((m) => m.key === key);
        if (bucket) bucket.count += 1;
    });

    return months;
}

// Menyusun kalimat deskripsi aktivitas terbaru yang mudah dibaca
function formatActivityTitle(item) {
    const actor = item.userName || 'Admin';
    const assetName = item.assetName || 'Aset';

    switch (item.action) {
        case 'scanned':
            return `${actor} memindai ${assetName}`;
        case 'created':
            return `${actor} menambahkan ${assetName}`;
        case 'status_changed':
            return `${actor} memperbarui kondisi ${assetName}`;
        case 'relocated':
            return `${actor} memindahkan lokasi ${assetName}`;
        case 'assigned':
            return `${actor} menyerahkan ${assetName} ke PIC`;
        case 'unassigned':
            return `${actor} menarik ${assetName} dari PIC`;
        case 'deleted':
            return `${actor} menghapus ${assetName}`;
        default:
            return `${actor} memperbarui ${assetName}`;
    }
}

// Menyusun isi kotak "Detail perubahan" dari field changes backend
function formatActivityDetailLine(item) {
    if (!item) return '-';
    if (item.action === 'scanned') {
        return `Pemindaian QR: Kode aset ${item.assetCode || '-'}`;
    }

    const changes = item.changes;
    if (!changes || typeof changes !== 'object') {
        return item.notes || item.actionLabel || 'Perubahan data aset';
    }

    if (changes.location) {
        const oldLoc = changes.location.old?.name || '-';
        const newLoc = changes.location.new?.name || '-';
        return `Lokasi: ${oldLoc} → ${newLoc}`;
    }

    if (changes.status) {
        const oldSt = changes.status.old ? getBackendStatusLabel(changes.status.old) : '-';
        const newSt = changes.status.new ? getBackendStatusLabel(changes.status.new) : '-';
        return `Kondisi: ${oldSt} → ${newSt}`;
    }

    if (changes.person) {
        const oldP = changes.person.old?.name || 'Belum ada PIC';
        const newP = changes.person.new?.name || 'Ditarik dari PIC';
        return `PIC: ${oldP} → ${newP}`;
    }

    if (changes.initial_data) {
        return `Kode Aset: ${changes.initial_data.asset_code || '-'} (Pendaftaran awal)`;
    }

    const keys = Object.keys(changes).filter((k) => changes[k] && typeof changes[k] === 'object' && 'old' in changes[k]);
    if (keys.length > 0) {
        const k = keys[0];
        return `${k}: ${changes[k].old ?? '-'} → ${changes[k].new ?? '-'}`;
    }

    return item.notes || 'Informasi aset diperbarui';
}

export default function DashboardPage() {
    const [allAssets, setAllAssets] = useState([]);
    const [isStatsLoading, setIsStatsLoading] = useState(true);
    const [statsError, setStatsError] = useState('');

    // State kondisi terpilih untuk drill-down grafik donat & tabel aset
    const [selectedCondition, setSelectedCondition] = useState('Baik');

    // State Aktivitas Terbaru & item yang dipilih untuk "Detail perubahan"
    const [activities, setActivities] = useState([]);
    const [selectedActivityId, setSelectedActivityId] = useState(null);
    const [isActivityLoading, setIsActivityLoading] = useState(true);

    const conditionTableRef = useRef(null);

    // Mengambil data aset secara berurutan agar server Laravel lokal tidak kebanjiran koneksi bersamaan
    const loadDashboardOverview = useCallback(async () => {
        setIsStatsLoading(true);
        setIsActivityLoading(true);
        setStatsError('');

        try {
            const firstPage = await assetService.getAssets({ page: 1, per_page: 100 });
            let collected = Array.isArray(firstPage?.data) ? [...firstPage.data] : [];
            const lastPage = firstPage?.meta?.last_page || 1;

            for (let p = 2; p <= lastPage; p++) {
                const nextPage = await assetService.getAssets({ page: p, per_page: 100 });
                if (Array.isArray(nextPage?.data)) {
                    collected = collected.concat(nextPage.data);
                }
            }

            setAllAssets(collected);
            setIsStatsLoading(false);

            // Ambil recent_histories dari maksimal 5 aset terbaru secara berurutan dan aman
            const historyItems = [];
            const topFiveAssets = collected.slice(0, 5);

            for (const item of topFiveAssets) {
                try {
                    const detailRes = await assetService.getAsset(item.id);
                    const assetData = detailRes?.data;
                    if (!assetData || !Array.isArray(assetData.recent_histories)) continue;
                    assetData.recent_histories.forEach((hist) => {
                        historyItems.push({
                            id: `hist-${hist.id}`,
                            assetName: assetData.name,
                            assetCode: assetData.asset_code,
                            action: hist.action,
                            actionLabel: hist.action_label,
                            userName: hist.user?.name || 'Admin',
                            changes: hist.changes,
                            notes: hist.notes,
                            timestamp: hist.created_at,
                        });
                    });
                } catch {
                    // Abaikan jika satu riwayat gagal agar tidak memunculkan notif error
                }
            }

            // Gabungkan dengan entri scan dari localStorage jika ada
            const localScans = getScanHistory();
            localScans.forEach((scan) => {
                historyItems.push({
                    id: `scan-${scan.id}`,
                    assetName: scan.asset_name,
                    assetCode: scan.asset_code,
                    action: 'scanned',
                    actionLabel: 'Pemindaian QR',
                    userName: scan.user_name || 'Admin',
                    changes: null,
                    notes: 'Pemindaian QR Code oleh Admin',
                    timestamp: scan.scanned_at,
                });
            });

            historyItems.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
            const topActivities = historyItems.slice(0, 5);
            setActivities(topActivities);
            setSelectedActivityId(topActivities[0]?.id || null);
        } catch (err) {
            setStatsError(getApiErrorMessage(err, 'Gagal memuat ringkasan dashboard.'));
        } finally {
            setIsStatsLoading(false);
            setIsActivityLoading(false);
        }
    }, []);

    useEffect(() => {
        loadDashboardOverview();
    }, [loadDashboardOverview]);

    // Hitung jumlah 4 kartu dan grafik batang langsung dari daftar aset yang dimuat
    const counts = useMemo(() => {
        let baik = 0;
        let perawatan = 0;
        let rusak = 0;

        allAssets.forEach((asset) => {
            const group = mapStatusToUiCondition(asset.status);
            if (group === 'Baik') baik += 1;
            else if (group === 'Perlu Perawatan') perawatan += 1;
            else if (group === 'Rusak') rusak += 1;
        });

        return {
            total: allAssets.length,
            baik,
            perawatan,
            rusak,
        };
    }, [allAssets]);

    const monthlyBars = useMemo(() => buildSixMonthCounts(allAssets), [allAssets]);

    // Saring maks 5 aset sesuai kondisi fisik yang sedang dipilih (drill-down)
    const conditionAssets = useMemo(() => {
        return allAssets
            .filter((asset) => mapStatusToUiCondition(asset.status) === selectedCondition)
            .slice(0, 5);
    }, [allAssets, selectedCondition]);

    // Handler saat item legenda atau irisan donat ditekan
    const handleSelectCondition = (condition) => {
        setSelectedCondition(condition);
        if (window.innerWidth < 1024 && conditionTableRef.current) {
            conditionTableRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
    };

    const safeTotal = counts.total > 0 ? counts.total : 0;
    const pctBaik = safeTotal > 0 ? Math.round((counts.baik / safeTotal) * 100) : 0;
    const pctPerawatan = safeTotal > 0 ? Math.round((counts.perawatan / safeTotal) * 100) : 0;
    const pctRusak = safeTotal > 0 ? Math.max(0, 100 - pctBaik - pctPerawatan) : 0;

    const radius = 52;
    const circumference = 2 * Math.PI * radius;
    const baikLen = safeTotal > 0 ? (counts.baik / safeTotal) * circumference : 0;
    const perawatanLen = safeTotal > 0 ? (counts.perawatan / safeTotal) * circumference : 0;
    const rusakLen = safeTotal > 0 ? (counts.rusak / safeTotal) * circumference : 0;

    const maxBarCount = Math.max(...monthlyBars.map((b) => b.count), 1);
    const selectedActivity = activities.find((a) => a.id === selectedActivityId) || activities[0] || null;

    const statCards = [
        {
            title: 'Total Aset',
            value: counts.total,
            icon: Box,
            iconBg: 'bg-[#F05D24]/12',
            iconColor: 'text-[#F05D24]',
        },
        {
            title: 'Kondisi Baik',
            value: counts.baik,
            icon: Check,
            iconBg: 'bg-[#E6F9EE]',
            iconColor: 'text-[#16A34A]',
        },
        {
            title: 'Perlu Perawatan',
            value: counts.perawatan,
            icon: Wrench,
            iconBg: 'bg-[#F05D24]/12',
            iconColor: 'text-[#F05D24]',
        },
        {
            title: 'Rusak',
            value: counts.rusak,
            icon: AlertCircle,
            iconBg: 'bg-[#FEE2E2]',
            iconColor: 'text-[#DC2626]',
        },
    ];

    const legendItems = [
        { key: 'Baik', pct: pctBaik, dotColor: 'bg-[#16A34A]' },
        { key: 'Perlu Perawatan', pct: pctPerawatan, dotColor: 'bg-[#F05D24]' },
        { key: 'Rusak', pct: pctRusak, dotColor: 'bg-[#9CA3AF]' },
    ];

    return (
        <div className="space-y-6">
            {/* Judul halaman */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                    <h1 className="text-2xl font-bold text-[#1C1714] tracking-tight">Dashboard</h1>
                    <p className="text-sm text-[#78716C] mt-0.5">Ringkasan kondisi aset perusahaan</p>
                </div>
                {statsError && (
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

            {statsError && (
                <div className="p-4 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-sm flex items-center gap-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{statsError}</span>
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
                                    {isStatsLoading ? '...' : card.value}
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

                    {isStatsLoading ? (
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

                                {safeTotal > 0 && (
                                    <>
                                        {counts.baik > 0 && (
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

                                        {counts.perawatan > 0 && (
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

                                        {counts.rusak > 0 && (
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
                                    {isStatsLoading ? '-' : counts.total}
                                </span>
                                <span className="text-xs text-[#78716C] mt-1">Total</span>
                            </div>
                        </div>

                        <div className="flex-1 w-full space-y-2.5">
                            {legendItems.map((item) => {
                                const isSelected = selectedCondition === item.key;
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
                                            <span className={`w-2.5 h-2.5 rounded-full ${item.dotColor}`} />
                                            <span>{item.key}</span>
                                        </span>
                                        <span className="font-semibold text-[#1C1714]">{item.pct}%</span>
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

                    {isStatsLoading ? (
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
                                        const thumbUrl = resolveAssetPhotoUrl(asset.primary_photo?.photo_url);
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
                                                    {asset.location?.name || '-'}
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

                    {isActivityLoading ? (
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
                                                    {formatActivityTitle(item)}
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
                                        Detail perubahan: {selectedActivity.assetName}
                                    </p>
                                    <p className="text-[#57534E]">
                                        {formatActivityDetailLine(selectedActivity)}
                                    </p>
                                    <p className="text-[#78716C]">
                                        Diubah oleh {selectedActivity.userName}, {formatTanggalWaktu(selectedActivity.timestamp)}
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
