// Kumpulan fungsi bantu untuk memetakan data backend ke tampilan BKL Asset Monitor

export const SCAN_HISTORY_STORAGE_KEY = 'bkl_riwayat_scan';
const UUID_REGEX = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

// 5 pilihan status resmi backend untuk form Tambah/Edit Aset
export const BACKEND_STATUS_OPTIONS = [
    { value: 'baik', label: 'Baik' },
    { value: 'disimpan', label: 'Disimpan di Gudang' },
    { value: 'maintenance', label: 'Perlu Perawatan / Perbaikan' },
    { value: 'rusak_ringan', label: 'Rusak Ringan' },
    { value: 'rusak_berat', label: 'Rusak Berat' },
];

// Pemetaan 3 kelompok kondisi di UI (Dashboard, Filter, Badge) -> status backend
export const CONDITION_GROUPS = {
    Baik: ['baik', 'disimpan'],
    'Perlu Perawatan': ['maintenance', 'rusak_ringan'],
    Rusak: ['rusak_berat'],
};

/**
 * Mengelompokkan status backend menjadi 3 label UI: "Baik", "Perlu Perawatan", atau "Rusak".
 */
export function mapStatusToUiCondition(status) {
    if (status === 'baik' || status === 'disimpan') return 'Baik';
    if (status === 'maintenance' || status === 'rusak_ringan') return 'Perlu Perawatan';
    if (status === 'rusak_berat') return 'Rusak';
    return 'Baik';
}

/**
 * Mengambil label status lengkap untuk form/detail.
 */
export function getBackendStatusLabel(status) {
    const found = BACKEND_STATUS_OPTIONS.find((opt) => opt.value === status);
    return found ? found.label : mapStatusToUiCondition(status);
}

/**
 * Mengambil UUID qr_token dari teks hasil scan QR (bisa berupa link lengkap atau langsung UUID).
 */
export function extractQrToken(rawText) {
    if (!rawText || typeof rawText !== 'string') return '';
    const trimmed = rawText.trim();
    const match = trimmed.match(UUID_REGEX);
    if (match) return match[0];
    return trimmed;
}

/**
 * Mengecek apakah string berbentuk UUID valid.
 */
export function isValidUuid(text) {
    if (!text || typeof text !== 'string') return false;
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(text.trim());
}

/**
 * Membentuk URL publik untuk isi stiker QR Code dari qr_token aset.
 */
export function buildQrScanUrl(qrToken) {
    if (!qrToken) return '';
    const configuredBase = import.meta.env.VITE_PUBLIC_SCAN_BASE_URL;
    const base = configuredBase
        ? configuredBase.replace(/\/+$/, '')
        : `${window.location.origin}/scan`;
    return `${base}/${qrToken}`;
}

/**
 * Mengambil merek dari objek specifications.brand.
 */
export function getBrandFromSpecs(specs) {
    if (!specs || typeof specs !== 'object') return '-';
    return specs.brand || '-';
}

/**
 * Menggabungkan nilai teknis di specifications (kecuali brand dan price) menjadi satu baris teks.
 */
export function getSpecSummary(specs) {
    if (!specs || typeof specs !== 'object') return '-';
    const entries = Object.entries(specs)
        .filter(([key, val]) => key !== 'brand' && key !== 'price' && val !== null && val !== undefined && String(val).trim() !== '')
        .map(([, val]) => String(val).trim());
    return entries.length > 0 ? entries.join(', ') : '-';
}

/**
 * Memformat angka harga menjadi format Rupiah, misal "Rp 8.500.000".
 */
export function formatRupiah(value) {
    if (value === null || value === undefined || value === '') return '-';
    const numeric = Number(String(value).replace(/[^\d]/g, ''));
    if (Number.isNaN(numeric) || numeric <= 0) return '-';
    return `Rp ${numeric.toLocaleString('id-ID')}`;
}

/**
 * Memformat tanggal YYYY-MM-DD atau ISO string menjadi format Indonesia (misal "15 Maret 2024").
 */
export function formatTanggalIndonesia(dateStr) {
    if (!dateStr) return '-';
    const parsed = new Date(dateStr);
    if (Number.isNaN(parsed.getTime())) return '-';
    return parsed.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
}

/**
 * Memformat tanggal dan jam ringkas seperti "1 Nov 2025, 14:30".
 */
export function formatTanggalWaktu(dateStr) {
    if (!dateStr) return '-';
    const parsed = new Date(dateStr);
    if (Number.isNaN(parsed.getTime())) return '-';
    const tanggal = parsed.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
    const jam = parsed.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    }).replace('.', ':');
    return `${tanggal}, ${jam}`;
}

/**
 * Membuat usulan kode aset berikutnya berdasarkan kode terbesar yang sudah ada (misal AST-00123 -> AST-00124).
 */
export function suggestNextAssetCode(assets = []) {
    if (!Array.isArray(assets) || assets.length === 0) {
        return 'AST-00001';
    }

    let maxNum = 0;
    let bestPrefix = 'AST-';
    let padLength = 5;

    for (const item of assets) {
        const code = item?.asset_code || '';
        const match = code.match(/^(.*?)(\d+)$/);
        if (match) {
            const num = parseInt(match[2], 10);
            if (num >= maxNum) {
                maxNum = num;
                bestPrefix = match[1] || 'AST-';
                padLength = Math.max(match[2].length, 5);
            }
        }
    }

    const nextNum = String(maxNum + 1).padStart(padLength, '0');
    return `${bestPrefix}${nextNum}`;
}

/**
 * Menaikkan angka di akhir kode aset jika kode sebelumnya ditolak backend (duplikat 422).
 */
export function incrementAssetCode(code) {
    if (!code) return 'AST-00001';
    const match = String(code).match(/^(.*?)(\d+)$/);
    if (!match) return `${code}-1`;
    const nextNum = parseInt(match[2], 10) + 1;
    return `${match[1]}${String(nextNum).padStart(match[2].length, '0')}`;
}

/**
 * Menerjemahkan error Axios menjadi pesan berbahasa Indonesia yang jelas untuk pengguna.
 */
export function getApiErrorMessage(err, fallback = 'Terjadi kesalahan pada sistem.') {
    if (!err) return fallback;
    if (err.response) {
        const { status, data } = err.response;
        if (status === 401) return 'Sesi login telah berakhir. Silakan masuk kembali.';
        if (status === 403) return data?.message || 'Akun Anda berstatus nonaktif. Hubungi Administrator IT.';
        if (status === 404) return data?.message || 'Aset tidak ditemukan.';
        if (status === 409) return data?.message || 'Data masih digunakan oleh data lain.';
        if (status === 422) return data?.message || 'Periksa kembali isian formulir Anda.';
        if (status === 429) return 'Terlalu banyak percobaan. Silakan tunggu sebentar lagi.';
        if (status >= 500) return 'Terjadi gangguan pada server backend.';
        return data?.message || fallback;
    }
    if (err.request) {
        return 'Tidak dapat terhubung ke server';
    }
    return fallback;
}

/**
 * Membaca daftar riwayat scan admin dari localStorage (maksimal 10 entri terbaru).
 */
export function getScanHistory() {
    try {
        const raw = localStorage.getItem(SCAN_HISTORY_STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

/**
 * Menambahkan satu entri scan berhasil ke localStorage (maksimal 10 entri).
 */
export function addScanHistory(entry) {
    const current = getScanHistory();
    const next = [
        {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            scanned_at: entry.scanned_at || new Date().toISOString(),
            asset_id: entry.asset_id || null,
            asset_name: entry.asset_name || '-',
            asset_code: entry.asset_code || '-',
            user_name: entry.user_name || 'Admin',
        },
        ...current,
    ].slice(0, 10);

    try {
        localStorage.setItem(SCAN_HISTORY_STORAGE_KEY, JSON.stringify(next));
    } catch {
        // Abaikan jika penyimpanan browser penuh
    }
    return next;
}

/**
 * Mengarahkan URL foto dari backend localhost:8000/storage/... menjadi /storage/...
 * agar ikut melalui proxy Vite saat dijalankan di dev server maupun HP.
 */
export function resolveAssetPhotoUrl(url) {
    if (!url || typeof url !== 'string') return '';
    return url.replace(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(?=\/storage\/)/i, '');
}

/**
 * Mengunduh elemen SVG QR Code menjadi file gambar PNG lengkap dengan nama dan kode aset.
 */
export function downloadQrPngFromSvg(svgElement, assetName = '', assetCode = '') {
    if (!svgElement) return;

    const svgData = new XMLSerializer().serializeToString(svgElement);
    const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const blobUrl = URL.createObjectURL(svgBlob);

    const img = new Image();
    img.onload = () => {
        const width = 420;
        const height = 500;
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
            URL.revokeObjectURL(blobUrl);
            return;
        }

        // Latar putih bersih dengan bingkai tipis
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.strokeStyle = '#E7E5E4';
        ctx.lineWidth = 4;
        ctx.strokeRect(10, 10, width - 20, height - 20);

        // Judul label atas
        ctx.fillStyle = '#C2410C';
        ctx.font = 'bold 16px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('BKL ASSET MONITOR', width / 2, 48);

        // Gambar QR Code di tengah
        const qrSize = 280;
        ctx.drawImage(img, (width - qrSize) / 2, 74, qrSize, qrSize);

        // Nama aset & kode aset di bawah QR
        ctx.fillStyle = '#1C1714';
        ctx.font = 'bold 20px sans-serif';
        const displayName = (assetName || '-').slice(0, 32);
        ctx.fillText(displayName, width / 2, 396);

        ctx.fillStyle = '#57534E';
        ctx.font = 'bold 18px monospace';
        ctx.fillText(assetCode || '-', width / 2, 434);

        const pngUrl = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        const safeCode = (assetCode || 'aset').replace(/[^a-zA-Z0-9_-]/g, '_');
        link.href = pngUrl;
        link.download = `QR-${safeCode}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        URL.revokeObjectURL(blobUrl);
    };

    img.onerror = () => {
        URL.revokeObjectURL(blobUrl);
    };

    img.src = blobUrl;
}

