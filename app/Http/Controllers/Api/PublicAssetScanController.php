<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\PublicAssetScanResource;
use App\Models\Asset;
use Illuminate\Http\JsonResponse;
use Symfony\Component\HttpFoundation\Response;

class PublicAssetScanController extends Controller
{
    /**
     * Display public asset information by scanned QR token.
     * Bebas login, tanpa otentikasi Sanctum, dan dilindungi rate-limiter.
     *
     * @param string $qr_token
     * @return JsonResponse
     */
    public function show(string $qr_token): JsonResponse
    {
        // 1. Validasi format dasar UUID v4 untuk memitigasi kueri database yang tidak perlu
        if (!preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i', $qr_token)) {
            return response()->json([
                'success' => false,
                'message' => 'Aset tidak ditemukan atau QR Code tidak valid.',
            ], Response::HTTP_NOT_FOUND);
        }

        // 2. Cari aset berdasarkan qr_token dengan eager loading (aset soft-deleted otomatis tereksklusi)
        $asset = Asset::query()
            ->with([
                'category:id,name',
                'location:id,name,building_floor',
                'person:id,name,department',
                'photos' => fn ($q) => $q->orderBy('is_primary', 'desc')->orderBy('id', 'asc'),
            ])
            ->where('qr_token', $qr_token)
            ->first();

        // 3. Jika token tidak ditemukan atau aset berstatus soft-deleted, kembalikan HTTP 404 seragam
        if (!$asset) {
            return response()->json([
                'success' => false,
                'message' => 'Aset tidak ditemukan atau QR Code tidak valid.',
            ], Response::HTTP_NOT_FOUND);
        }

        return response()->json([
            'success' => true,
            'message' => 'Informasi publik aset berhasil diambil.',
            'data' => new PublicAssetScanResource($asset),
        ], Response::HTTP_OK);
    }
}
