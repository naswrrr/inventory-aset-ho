<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Asset\StoreAssetRequest;
use App\Http\Requests\Asset\UpdateAssetRequest;
use App\Http\Resources\AssetHistoryResource;
use App\Http\Resources\AssetResource;
use App\Models\Asset;
use App\Models\AssetHistory;
use App\Models\Location;
use App\Models\Person;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

class AssetController extends Controller
{
    /**
     * Display a listing of assets with search, filters, and pagination.
     */
    public function index(Request $request): JsonResponse
    {
        $query = Asset::query()
            ->with([
                'category:id,code,name',
                'location:id,name,building_floor',
                'person:id,nip,name,department',
                'photos' => fn ($q) => $q->where('is_primary', true),
            ])
            ->withCount('photos');

        // Pencarian teks (asset_code atau name)
        if ($request->filled('search')) {
            $search = trim($request->input('search'));
            $query->where(function ($q) use ($search) {
                $q->where('asset_code', 'like', "%{$search}%")
                  ->orWhere('name', 'like', "%{$search}%");
            });
        }

        // Filter Kategori
        if ($request->filled('category_id')) {
            $query->where('category_id', $request->input('category_id'));
        }

        // Filter Lokasi
        if ($request->filled('location_id')) {
            $query->where('location_id', $request->input('location_id'));
        }

        // Filter PIC / Penanggung Jawab
        if ($request->filled('person_id')) {
            $personId = $request->input('person_id');
            if ($personId === 'unassigned' || $personId === 'null') {
                $query->whereNull('person_id');
            } else {
                $query->where('person_id', $personId);
            }
        }

        // Filter Status Kondisi tunggal
        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        // Filter Kelompok Kondisi UI (Baik, Perlu Perawatan, Rusak) memakai aturan terpusat di Asset
        if ($request->filled('condition')) {
            $conditionStatuses = Asset::statusesForCondition($request->input('condition'));
            if ($conditionStatuses !== null) {
                $query->whereIn('status', $conditionStatuses);
            } else {
                $query->whereRaw('1 = 0');
            }
        }

        // Pengurutan konsisten (terbaru berdasarkan ID)
        $query->orderBy('id', 'desc');

        // Mode paginasi (default 15, min 1, max 100)
        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);
        $paginated = $query->paginate($perPage);

        return response()->json([
            'success' => true,
            'message' => 'Daftar aset berhasil diambil.',
            'data' => AssetResource::collection($paginated->items()),
            'meta' => [
                'current_page' => $paginated->currentPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
                'last_page' => $paginated->lastPage(),
            ],
        ], Response::HTTP_OK);
    }

    /**
     * Menghasilkan usulan kode aset berikutnya (default format AST-00001, 5 digit)
     * berdasarkan kode terbesar di tabel assets termasuk data soft delete.
     */
    public function nextCode(): JsonResponse
    {
        // Ikuti aturan unique tabel assets: kode pada data soft delete tetap diperhitungkan agar tidak bentrok
        $codes = Asset::withTrashed()
            ->whereNotNull('asset_code')
            ->pluck('asset_code');

        $maxNum = 0;
        $bestPrefix = 'AST-';
        $padLength = 5;

        foreach ($codes as $code) {
            if (preg_match('/^(.*?)(\d+)$/', (string) $code, $matches)) {
                $num = (int) $matches[2];
                if ($num >= $maxNum) {
                    $maxNum = $num;
                    $bestPrefix = $matches[1] !== '' ? $matches[1] : 'AST-';
                    $padLength = max(strlen($matches[2]), 5);
                }
            }
        }

        $nextNum = $maxNum + 1;
        $nextCode = $bestPrefix . str_pad((string) $nextNum, $padLength, '0', STR_PAD_LEFT);

        while (Asset::withTrashed()->where('asset_code', $nextCode)->exists()) {
            $nextNum++;
            $nextCode = $bestPrefix . str_pad((string) $nextNum, $padLength, '0', STR_PAD_LEFT);
        }

        return response()->json([
            'success' => true,
            'message' => 'Usulan kode aset berikutnya berhasil dibuat.',
            'data' => [
                'next_code' => $nextCode,
            ],
        ], Response::HTTP_OK);
    }

    /**
     * Store a newly created asset and record initial history in DB transaction.
     */
    public function store(StoreAssetRequest $request): JsonResponse
    {
        $asset = DB::transaction(function () use ($request) {
            $validated = $request->validated();

            // qr_token otomatis dibangkitkan oleh booted() model Asset
            $asset = Asset::create($validated);

            // Catat riwayat pendaftaran aset awal (append-only)
            AssetHistory::create([
                'asset_id' => $asset->id,
                'user_id' => $request->user()?->id,
                'action' => 'created',
                'changes' => [
                    'initial_data' => [
                        'asset_code' => $asset->asset_code,
                        'name' => $asset->name,
                        'category_id' => $asset->category_id,
                        'location_id' => $asset->location_id,
                        'person_id' => $asset->person_id,
                        'status' => $asset->status,
                        'procurement_date' => $asset->procurement_date?->format('Y-m-d'),
                    ],
                ],
                'notes' => 'Pendaftaran aset baru ke dalam sistem inventaris.',
            ]);

            return $asset;
        });

        // Eager load relasi untuk payload response
        $asset->load([
            'category:id,code,name',
            'location:id,name,building_floor',
            'person:id,nip,name,department,email,phone',
            'photos',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Aset baru berhasil didaftarkan.',
            'data' => new AssetResource($asset),
        ], Response::HTTP_CREATED);
    }

    /**
     * Display the specified asset with full details, photos, and recent histories.
     */
    public function show(int $id): JsonResponse
    {
        $asset = Asset::with([
            'category:id,code,name',
            'location:id,name,building_floor',
            'person:id,nip,name,department,email,phone',
            'photos',
            'histories' => fn ($q) => $q->with('user:id,name,email')->latest()->limit(5),
        ])
        ->withCount('photos')
        ->findOrFail($id);

        return response()->json([
            'success' => true,
            'message' => 'Detail aset berhasil diambil.',
            'data' => new AssetResource($asset),
        ], Response::HTTP_OK);
    }

    /**
     * Update the specified asset and record lifecycle histories in DB transaction.
     */
    public function update(UpdateAssetRequest $request, int $id): JsonResponse
    {
        $asset = Asset::findOrFail($id);

        DB::transaction(function () use ($request, $asset) {
            $original = [
                'asset_code' => $asset->asset_code,
                'name' => $asset->name,
                'category_id' => $asset->category_id,
                'location_id' => $asset->location_id,
                'person_id' => $asset->person_id,
                'status' => $asset->status,
                'specifications' => $asset->specifications,
                'procurement_date' => $asset->procurement_date?->format('Y-m-d'),
                'notes' => $asset->notes,
            ];

            $validated = $request->validated();
            $asset->update($validated);

            $userId = $request->user()?->id;

            // 1. Deteksi mutasi perpindahan lokasi (relocated)
            if ($asset->wasChanged('location_id')) {
                $oldLoc = Location::find($original['location_id']);
                $newLoc = Location::find($asset->location_id);

                AssetHistory::create([
                    'asset_id' => $asset->id,
                    'user_id' => $userId,
                    'action' => 'relocated',
                    'changes' => [
                        'location' => [
                            'old' => $oldLoc ? ['id' => $oldLoc->id, 'name' => $oldLoc->name, 'building_floor' => $oldLoc->building_floor] : null,
                            'new' => $newLoc ? ['id' => $newLoc->id, 'name' => $newLoc->name, 'building_floor' => $newLoc->building_floor] : null,
                        ],
                    ],
                    'notes' => 'Lokasi penempatan aset dipindahkan.',
                ]);
            }

            // 2. Deteksi serah terima / penarikan PIC (assigned / unassigned)
            if ($asset->wasChanged('person_id')) {
                $oldPerson = $original['person_id'] ? Person::find($original['person_id']) : null;
                $newPerson = $asset->person_id ? Person::find($asset->person_id) : null;
                $action = is_null($asset->person_id) ? 'unassigned' : 'assigned';
                $notes = is_null($asset->person_id) ? 'Aset ditarik dari PIC.' : 'Aset diserahkan kepada PIC.';

                AssetHistory::create([
                    'asset_id' => $asset->id,
                    'user_id' => $userId,
                    'action' => $action,
                    'changes' => [
                        'person' => [
                            'old' => $oldPerson ? ['id' => $oldPerson->id, 'nip' => $oldPerson->nip, 'name' => $oldPerson->name] : null,
                            'new' => $newPerson ? ['id' => $newPerson->id, 'nip' => $newPerson->nip, 'name' => $newPerson->name] : null,
                        ],
                    ],
                    'notes' => $notes,
                ]);
            }

            // 3. Deteksi perubahan kondisi fisik (status_changed)
            if ($asset->wasChanged('status')) {
                AssetHistory::create([
                    'asset_id' => $asset->id,
                    'user_id' => $userId,
                    'action' => 'status_changed',
                    'changes' => [
                        'status' => [
                            'old' => $original['status'],
                            'new' => $asset->status,
                        ],
                    ],
                    'notes' => "Status kondisi aset diubah dari '{$original['status']}' menjadi '{$asset->status}'.",
                ]);
            }

            // 4. Deteksi pembaruan informasi deskriptif umum (updated)
            $generalFields = ['asset_code', 'name', 'category_id', 'specifications', 'procurement_date', 'notes'];
            $generalChanges = [];

            foreach ($generalFields as $field) {
                if ($asset->wasChanged($field)) {
                    $oldVal = $original[$field] ?? null;
                    $newVal = $field === 'procurement_date' ? $asset->procurement_date?->format('Y-m-d') : $asset->$field;

                    $generalChanges[$field] = [
                        'old' => $oldVal,
                        'new' => $newVal,
                    ];
                }
            }

            if (!empty($generalChanges)) {
                AssetHistory::create([
                    'asset_id' => $asset->id,
                    'user_id' => $userId,
                    'action' => 'updated',
                    'changes' => $generalChanges,
                    'notes' => 'Informasi umum aset diperbarui.',
                ]);
            }
        });

        // Muat ulang relasi terkini
        $asset->load([
            'category:id,code,name',
            'location:id,name,building_floor',
            'person:id,nip,name,department,email,phone',
            'photos',
            'histories' => fn ($q) => $q->with('user:id,name,email')->latest()->limit(5),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Informasi aset berhasil diperbarui.',
            'data' => new AssetResource($asset),
        ], Response::HTTP_OK);
    }

    /**
     * Remove the specified asset using soft delete and record deletion history in DB transaction.
     */
    public function destroy(Request $request, int $id): JsonResponse
    {
        $asset = Asset::findOrFail($id);

        DB::transaction(function () use ($request, $asset) {
            // Catat riwayat soft delete sebelum record aset di-soft-delete
            AssetHistory::create([
                'asset_id' => $asset->id,
                'user_id' => $request->user()?->id,
                'action' => 'deleted',
                'changes' => [
                    'deleted_at' => now()->toIso8601String(),
                    'asset_code' => $asset->asset_code,
                    'name' => $asset->name,
                ],
                'notes' => 'Aset dihapus dari daftar aktif (Soft Delete).',
            ]);

            $asset->delete();
        });

        return response()->json([
            'success' => true,
            'message' => 'Aset berhasil dihapus (soft delete).',
        ], Response::HTTP_OK);
    }

    /**
     * Display a paginated listing of histories for the specified asset.
     */
    public function histories(Request $request, int $id): JsonResponse
    {
        $asset = Asset::findOrFail($id);

        $perPage = min(max((int) $request->input('per_page', 20), 1), 100);

        $paginated = $asset->histories()
            ->with('user:id,name,email')
            ->latest()
            ->paginate($perPage);

        return response()->json([
            'success' => true,
            'message' => 'Riwayat mutasi aset berhasil diambil.',
            'data' => AssetHistoryResource::collection($paginated->items()),
            'meta' => [
                'current_page' => $paginated->currentPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
                'last_page' => $paginated->lastPage(),
            ],
        ], Response::HTTP_OK);
    }
}
