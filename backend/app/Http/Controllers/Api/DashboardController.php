<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Asset;
use App\Models\AssetHistory;
use App\Models\ScanHistory;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

class DashboardController extends Controller
{
    private const SHORT_MONTHS_ID = [
        1 => 'Jan',
        2 => 'Feb',
        3 => 'Mar',
        4 => 'Apr',
        5 => 'Mei',
        6 => 'Jun',
        7 => 'Jul',
        8 => 'Agu',
        9 => 'Sep',
        10 => 'Okt',
        11 => 'Nov',
        12 => 'Des',
    ];

    /**
     * Mengembalikan seluruh ringkasan data Dashboard yang sudah dihitung dari database.
     */
    public function index(): JsonResponse
    {
        // 1. Hitung jumlah per status langsung di MySQL dengan COUNT + GROUP BY
        $statusCounts = Asset::query()
            ->selectRaw('status, COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        $countBaik = 0;
        foreach (Asset::CONDITION_GROUPS['Baik'] as $st) {
            $countBaik += (int) ($statusCounts[$st] ?? 0);
        }

        $countPerawatan = 0;
        foreach (Asset::CONDITION_GROUPS['Perlu Perawatan'] as $st) {
            $countPerawatan += (int) ($statusCounts[$st] ?? 0);
        }

        $countRusak = 0;
        foreach (Asset::CONDITION_GROUPS['Rusak'] as $st) {
            $countRusak += (int) ($statusCounts[$st] ?? 0);
        }

        $totalAssets = $countBaik + $countPerawatan + $countRusak;

        // 2. Hitung persentase grafik donat
        $pctBaik = $totalAssets > 0 ? (int) round(($countBaik / $totalAssets) * 100) : 0;
        $pctPerawatan = $totalAssets > 0 ? (int) round(($countPerawatan / $totalAssets) * 100) : 0;
        $pctRusak = $totalAssets > 0 ? max(0, 100 - $pctBaik - $pctPerawatan) : 0;

        // 3. Hitung rekap jumlah aset per bulan selama 6 bulan terakhir dengan GROUP BY
        $startMonth = now()->startOfMonth()->subMonths(5);
        $driver = DB::connection()->getDriverName();
        $monthExpr = $driver === 'sqlite'
            ? "strftime('%Y-%m', created_at)"
            : "DATE_FORMAT(created_at, '%Y-%m')";

        $monthlyRows = Asset::query()
            ->selectRaw("{$monthExpr} as month_key, COUNT(*) as total")
            ->where('created_at', '>=', $startMonth)
            ->groupBy('month_key')
            ->pluck('total', 'month_key');

        $monthlySummary = [];
        for ($i = 5; $i >= 0; $i--) {
            $monthDate = now()->startOfMonth()->subMonths($i);
            $monthKey = $monthDate->format('Y-m');
            $monthlySummary[] = [
                'key' => $monthKey,
                'label' => self::SHORT_MONTHS_ID[(int) $monthDate->format('n')],
                'count' => (int) ($monthlyRows[$monthKey] ?? 0),
            ];
        }

        // 4. Ambil maksimal 5 aset terbaru untuk masing-masing 3 kelompok kondisi
        $assetsByCondition = [];
        foreach (Asset::CONDITION_GROUPS as $groupLabel => $statuses) {
            $rows = Asset::query()
                ->with([
                    'location:id,name,building_floor',
                    'photos' => fn ($q) => $q->where('is_primary', true),
                ])
                ->whereIn('status', $statuses)
                ->orderByDesc('id')
                ->limit(5)
                ->get();

            $assetsByCondition[$groupLabel] = $rows->map(function (Asset $asset) {
                $primary = $asset->photos->first();
                return [
                    'id' => $asset->id,
                    'asset_code' => $asset->asset_code,
                    'name' => $asset->name,
                    'location_name' => $asset->location?->name ?? '-',
                    'primary_photo_url' => $primary ? asset('storage/' . $primary->photo_path) : null,
                ];
            })->values()->all();
        }

        // 5. Ambil riwayat scan QR terbaru dari tabel scan_histories (maks 10 entri)
        $scanHistoriesRows = ScanHistory::query()
            ->with([
                'asset' => fn ($q) => $q->withTrashed()->select('id', 'asset_code', 'name'),
                'user:id,name',
            ])
            ->orderByDesc('scanned_at')
            ->orderByDesc('id')
            ->limit(10)
            ->get();

        $scanHistories = $scanHistoriesRows->map(function (ScanHistory $scan) {
            return [
                'id' => $scan->id,
                'asset_id' => $scan->asset_id,
                'asset_name' => $scan->asset?->name ?? '-',
                'asset_code' => $scan->asset?->asset_code ?? '-',
                'user_name' => $scan->user?->name ?? 'Admin',
                'scanned_at' => $scan->scanned_at?->toIso8601String(),
            ];
        })->values()->all();

        // 6. Gabungkan 5 riwayat perubahan aset terbaru + 5 riwayat scan terbaru untuk Aktivitas Terbaru
        $assetHistoryRows = AssetHistory::query()
            ->with([
                'asset' => fn ($q) => $q->withTrashed()->select('id', 'asset_code', 'name'),
                'user:id,name',
            ])
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->limit(5)
            ->get();

        $activities = [];
        foreach ($assetHistoryRows as $hist) {
            $actor = $hist->user?->name ?? 'Admin';
            $assetName = $hist->asset?->name ?? 'Aset';
            $activities[] = [
                'id' => 'hist-' . $hist->id,
                'action' => $hist->action,
                'title' => $this->formatActivityTitle($hist->action, $actor, $assetName),
                'detail_line' => $this->formatActivityDetailLine($hist),
                'asset_name' => $assetName,
                'asset_code' => $hist->asset?->asset_code ?? '-',
                'user_name' => $actor,
                'timestamp' => $hist->created_at?->toIso8601String(),
            ];
        }

        foreach (array_slice($scanHistories, 0, 5) as $scan) {
            $actor = $scan['user_name'] ?? 'Admin';
            $assetName = $scan['asset_name'] ?? 'Aset';
            $activities[] = [
                'id' => 'scan-' . $scan['id'],
                'action' => 'scanned',
                'title' => "{$actor} memindai {$assetName}",
                'detail_line' => 'Pemindaian QR: Kode aset ' . ($scan['asset_code'] ?? '-'),
                'asset_name' => $assetName,
                'asset_code' => $scan['asset_code'] ?? '-',
                'user_name' => $actor,
                'timestamp' => $scan['scanned_at'],
            ];
        }

        usort($activities, function (array $a, array $b) {
            return strtotime($b['timestamp'] ?? '1970-01-01') <=> strtotime($a['timestamp'] ?? '1970-01-01');
        });
        $recentActivities = array_slice($activities, 0, 5);

        return response()->json([
            'success' => true,
            'message' => 'Data ringkasan dashboard berhasil diambil.',
            'data' => [
                'cards' => [
                    'total' => $totalAssets,
                    'baik' => $countBaik,
                    'perlu_perawatan' => $countPerawatan,
                    'rusak' => $countRusak,
                ],
                'donut' => [
                    'total' => $totalAssets,
                    'items' => [
                        ['key' => 'Baik', 'count' => $countBaik, 'percentage' => $pctBaik],
                        ['key' => 'Perlu Perawatan', 'count' => $countPerawatan, 'percentage' => $pctPerawatan],
                        ['key' => 'Rusak', 'count' => $countRusak, 'percentage' => $pctRusak],
                    ],
                ],
                'monthly_summary' => $monthlySummary,
                'assets_by_condition' => $assetsByCondition,
                'recent_activities' => $recentActivities,
                'scan_histories' => $scanHistories,
            ],
        ], Response::HTTP_OK);
    }

    private function formatActivityTitle(string $action, string $actor, string $assetName): string
    {
        return match ($action) {
            'scanned' => "{$actor} memindai {$assetName}",
            'created' => "{$actor} menambahkan {$assetName}",
            'status_changed' => "{$actor} memperbarui kondisi {$assetName}",
            'relocated' => "{$actor} memindahkan lokasi {$assetName}",
            'assigned' => "{$actor} menyerahkan {$assetName} ke PIC",
            'unassigned' => "{$actor} menarik {$assetName} dari PIC",
            'deleted' => "{$actor} menghapus {$assetName}",
            default => "{$actor} memperbarui {$assetName}",
        };
    }

    private function formatActivityDetailLine(AssetHistory $history): string
    {
        $changes = $history->changes;
        if (!is_array($changes)) {
            return $history->notes ?: 'Informasi aset diperbarui';
        }

        if (isset($changes['location']) && is_array($changes['location'])) {
            $oldLoc = $changes['location']['old']['name'] ?? '-';
            $newLoc = $changes['location']['new']['name'] ?? '-';
            return "Lokasi: {$oldLoc} → {$newLoc}";
        }

        if (isset($changes['status']) && is_array($changes['status'])) {
            $oldSt = isset($changes['status']['old']) ? $this->statusLabel($changes['status']['old']) : '-';
            $newSt = isset($changes['status']['new']) ? $this->statusLabel($changes['status']['new']) : '-';
            return "Kondisi: {$oldSt} → {$newSt}";
        }

        if (isset($changes['person']) && is_array($changes['person'])) {
            $oldP = $changes['person']['old']['name'] ?? 'Belum ada PIC';
            $newP = $changes['person']['new']['name'] ?? 'Ditarik dari PIC';
            return "PIC: {$oldP} → {$newP}";
        }

        if (isset($changes['initial_data']) && is_array($changes['initial_data'])) {
            $code = $changes['initial_data']['asset_code'] ?? '-';
            return "Kode Aset: {$code} (Pendaftaran awal)";
        }

        foreach ($changes as $field => $diff) {
            if (is_array($diff) && array_key_exists('old', $diff)) {
                $oldVal = $diff['old'] ?? '-';
                $newVal = $diff['new'] ?? '-';
                if (is_scalar($oldVal) && is_scalar($newVal)) {
                    return "{$field}: {$oldVal} → {$newVal}";
                }
            }
        }

        return $history->notes ?: 'Informasi aset diperbarui';
    }

    private function statusLabel(string $status): string
    {
        return match ($status) {
            'baik' => 'Baik',
            'disimpan' => 'Disimpan di Gudang',
            'maintenance' => 'Perlu Perawatan / Perbaikan',
            'rusak_ringan' => 'Rusak Ringan',
            'rusak_berat' => 'Rusak Berat',
            default => ucfirst(str_replace('_', ' ', $status)),
        };
    }
}
