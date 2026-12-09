<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\ScanHistory\StoreScanHistoryRequest;
use App\Models\Asset;
use App\Models\ScanHistory;
use Illuminate\Http\JsonResponse;
use Symfony\Component\HttpFoundation\Response;

class ScanHistoryController extends Controller
{
    /**
     * Menyimpan catatan riwayat pemindaian QR Code oleh Admin ke database.
     */
    public function store(StoreScanHistoryRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $asset = null;
        if (!empty($validated['asset_id'])) {
            $asset = Asset::find($validated['asset_id']);
        } elseif (!empty($validated['qr_token'])) {
            $asset = Asset::where('qr_token', $validated['qr_token'])->first();
        }

        if (!$asset) {
            return response()->json([
                'success' => false,
                'message' => 'Aset tidak ditemukan.',
            ], Response::HTTP_NOT_FOUND);
        }

        $scanHistory = ScanHistory::create([
            'asset_id' => $asset->id,
            'user_id' => $request->user()?->id,
            'scanned_at' => now(),
        ]);

        $scanHistory->load([
            'asset:id,asset_code,name',
            'user:id,name',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Riwayat scan QR berhasil disimpan.',
            'data' => [
                'id' => $scanHistory->id,
                'asset_id' => $scanHistory->asset_id,
                'asset_name' => $scanHistory->asset?->name ?? '-',
                'asset_code' => $scanHistory->asset?->asset_code ?? '-',
                'user_name' => $scanHistory->user?->name ?? 'Admin',
                'scanned_at' => $scanHistory->scanned_at?->toIso8601String(),
            ],
        ], Response::HTTP_CREATED);
    }
}
