<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Asset\UploadAssetPhotoRequest;
use App\Http\Resources\AssetPhotoResource;
use App\Models\Asset;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\Response;

class AssetPhotoController extends Controller
{
    /**
     * Display a listing of photos for the specified asset.
     */
    public function index(Request $request, int $id): JsonResponse
    {
        $asset = Asset::findOrFail($id);

        $photos = $asset->photos()
            ->orderBy('is_primary', 'desc')
            ->orderBy('id', 'asc')
            ->get();

        return response()->json([
            'success' => true,
            'message' => 'Daftar foto aset berhasil diambil.',
            'data' => AssetPhotoResource::collection($photos),
        ], Response::HTTP_OK);
    }

    /**
     * Store a newly uploaded photo for the specified asset.
     */
    public function store(UploadAssetPhotoRequest $request, int $id): JsonResponse
    {
        $asset = Asset::findOrFail($id);
        $file = $request->file('photo');

        // Simpan berkas fisik ke disk public di bawah folder asset-photos
        $storedPath = $file->store('asset-photos', 'public');

        try {
            $photo = DB::transaction(function () use ($request, $asset, $storedPath) {
                // Kunci baris aset untuk mencegah race condition upload bersamaan
                $lockedAsset = Asset::lockForUpdate()->findOrFail($asset->id);

                $hasPhotos = $lockedAsset->photos()->exists();
                $requestedPrimary = $request->boolean('is_primary');

                // Jika foto pertama, otomatis jadikan foto utama
                $isPrimary = !$hasPhotos || $requestedPrimary;

                // Jika foto baru dijadikan utama, reset foto utama yang lama
                if ($isPrimary && $hasPhotos) {
                    $lockedAsset->photos()->where('is_primary', true)->update(['is_primary' => false]);
                }

                $photo = $lockedAsset->photos()->create([
                    'photo_path' => $storedPath,
                    'caption' => $request->input('caption'),
                    'is_primary' => $isPrimary,
                ]);

                // Catat mutasi riwayat audit photo_added
                $lockedAsset->histories()->create([
                    'user_id' => $request->user()?->id,
                    'action' => 'photo_added',
                    'changes' => [
                        'photo_id' => $photo->id,
                        'caption' => $photo->caption,
                        'is_primary' => (bool) $photo->is_primary,
                    ],
                    'notes' => 'Foto aset baru berhasil diunggah.',
                ]);

                return $photo;
            });
        } catch (\Throwable $e) {
            // Cleanup defensif: hapus berkas fisik baru jika transaksi database gagal
            try {
                if (Storage::disk('public')->exists($storedPath)) {
                    Storage::disk('public')->delete($storedPath);
                }
            } catch (\Throwable $cleanupException) {
                Log::error("Gagal membersihkan berkas fisik baru setelah kegagalan transaksi database: {$storedPath}", [
                    'cleanup_error' => $cleanupException->getMessage(),
                ]);
            }

            throw $e;
        }

        return response()->json([
            'success' => true,
            'message' => 'Foto aset berhasil diunggah.',
            'data' => new AssetPhotoResource($photo),
        ], Response::HTTP_CREATED);
    }

    /**
     * Remove the specified photo from the asset.
     */
    public function destroy(Request $request, int $id, int $photoId): JsonResponse
    {
        $asset = Asset::findOrFail($id);

        // Pastikan foto benar-benar milik aset pada URL
        $photo = $asset->photos()->findOrFail($photoId);

        $photoPath = $photo->photo_path;
        $wasPrimary = (bool) $photo->is_primary;

        DB::transaction(function () use ($request, $asset, $photoId, $wasPrimary) {
            $lockedAsset = Asset::lockForUpdate()->findOrFail($asset->id);
            $lockedPhoto = $lockedAsset->photos()->findOrFail($photoId);

            $lockedPhoto->delete();

            $promotedPhotoId = null;

            // Jika foto yang dihapus adalah foto utama, promosikan foto tertua yang tersisa
            if ($wasPrimary) {
                $oldestRemaining = $lockedAsset->photos()->oldest()->first();
                if ($oldestRemaining) {
                    $oldestRemaining->update(['is_primary' => true]);
                    $promotedPhotoId = $oldestRemaining->id;
                }
            }

            // Catat riwayat audit photo_deleted
            $lockedAsset->histories()->create([
                'user_id' => $request->user()?->id,
                'action' => 'photo_deleted',
                'changes' => [
                    'photo_id' => $photoId,
                    'was_primary' => $wasPrimary,
                    'promoted_photo_id' => $promotedPhotoId,
                ],
                'notes' => 'Foto aset dihapus.',
            ]);
        });

        // Hapus berkas fisik dari storage SETELAH transaksi database berhasil di-commit
        try {
            if (Storage::disk('public')->exists($photoPath)) {
                Storage::disk('public')->delete($photoPath);
            }
        } catch (\Throwable $fileException) {
            Log::error("Gagal menghapus berkas fisik foto pasca commit database: {$photoPath}", [
                'error' => $fileException->getMessage(),
            ]);
        }

        return response()->json([
            'success' => true,
            'message' => 'Foto aset berhasil dihapus.',
        ], Response::HTTP_OK);
    }

    /**
     * Set the specified photo as the primary photo for the asset.
     */
    public function setPrimary(Request $request, int $id, int $photoId): JsonResponse
    {
        $asset = Asset::findOrFail($id);

        // Pastikan foto benar-benar milik aset pada URL
        $photo = $asset->photos()->findOrFail($photoId);

        // Jika foto tersebut sudah berstatus primary, jangan buat transaksi atau riwayat duplikat
        if ($photo->is_primary) {
            return response()->json([
                'success' => true,
                'message' => 'Foto ini sudah merupakan foto utama aset.',
                'data' => new AssetPhotoResource($photo),
            ], Response::HTTP_OK);
        }

        DB::transaction(function () use ($request, $asset, $photoId) {
            $lockedAsset = Asset::lockForUpdate()->findOrFail($asset->id);
            $lockedPhoto = $lockedAsset->photos()->findOrFail($photoId);

            $previousPrimary = $lockedAsset->photos()->where('is_primary', true)->first();

            // Reset foto utama sebelumnya
            $lockedAsset->photos()->where('is_primary', true)->update(['is_primary' => false]);

            // Tetapkan foto pilihan sebagai foto utama
            $lockedPhoto->update(['is_primary' => true]);

            // Catat riwayat mutasi photo_primary_changed
            $lockedAsset->histories()->create([
                'user_id' => $request->user()?->id,
                'action' => 'photo_primary_changed',
                'changes' => [
                    'previous_primary_id' => $previousPrimary?->id,
                    'new_primary_id' => $lockedPhoto->id,
                ],
                'notes' => 'Foto utama aset berhasil diubah.',
            ]);
        });

        return response()->json([
            'success' => true,
            'message' => 'Foto berhasil ditetapkan sebagai foto utama.',
            'data' => new AssetPhotoResource($photo->fresh()),
        ], Response::HTTP_OK);
    }
}
