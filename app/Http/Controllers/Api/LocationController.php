<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Location\StoreLocationRequest;
use App\Http\Requests\Location\UpdateLocationRequest;
use App\Http\Resources\LocationResource;
use App\Models\Location;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class LocationController extends Controller
{
    /**
     * Display a listing of locations.
     */
    public function index(Request $request): JsonResponse
    {
        $query = Location::query()->withCount('assets');

        // Filter pencarian (name, building_floor, description)
        if ($request->filled('search')) {
            $search = trim($request->input('search'));
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('building_floor', 'like', "%{$search}%")
                  ->orWhere('description', 'like', "%{$search}%");
            });
        }

        // Filter spesifik lantai/gedung
        if ($request->filled('building_floor')) {
            $query->where('building_floor', $request->input('building_floor'));
        }

        $query->orderBy('id', 'asc');

        // Mode dropdown
        if ($request->boolean('all')) {
            $locations = $query->get();

            return response()->json([
                'success' => true,
                'message' => 'Daftar seluruh lokasi berhasil diambil.',
                'data' => LocationResource::collection($locations),
            ], Response::HTTP_OK);
        }

        // Mode paginasi
        $perPage = min(max((int) $request->input('per_page', 10), 1), 100);
        $paginated = $query->paginate($perPage);

        return response()->json([
            'success' => true,
            'message' => 'Daftar lokasi berhasil diambil.',
            'data' => LocationResource::collection($paginated->items()),
            'meta' => [
                'current_page' => $paginated->currentPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
                'last_page' => $paginated->lastPage(),
            ],
        ], Response::HTTP_OK);
    }

    /**
     * Store a newly created location.
     */
    public function store(StoreLocationRequest $request): JsonResponse
    {
        $location = Location::create($request->validated());

        return response()->json([
            'success' => true,
            'message' => 'Lokasi berhasil ditambahkan.',
            'data' => new LocationResource($location),
        ], Response::HTTP_CREATED);
    }

    /**
     * Display the specified location.
     */
    public function show(int $id): JsonResponse
    {
        $location = Location::withCount('assets')->find($id);

        if (! $location) {
            return response()->json([
                'success' => false,
                'message' => 'Lokasi tidak ditemukan.',
            ], Response::HTTP_NOT_FOUND);
        }

        return response()->json([
            'success' => true,
            'message' => 'Detail lokasi berhasil diambil.',
            'data' => new LocationResource($location),
        ], Response::HTTP_OK);
    }

    /**
     * Update the specified location.
     */
    public function update(UpdateLocationRequest $request, int $id): JsonResponse
    {
        $location = Location::find($id);

        if (! $location) {
            return response()->json([
                'success' => false,
                'message' => 'Lokasi tidak ditemukan.',
            ], Response::HTTP_NOT_FOUND);
        }

        $location->update($request->validated());
        $location->loadCount('assets');

        return response()->json([
            'success' => true,
            'message' => 'Lokasi berhasil diperbarui.',
            'data' => new LocationResource($location),
        ], Response::HTTP_OK);
    }

    /**
     * Remove the specified location.
     */
    public function destroy(int $id): JsonResponse
    {
        $location = Location::find($id);

        if (! $location) {
            return response()->json([
                'success' => false,
                'message' => 'Lokasi tidak ditemukan.',
            ], Response::HTTP_NOT_FOUND);
        }

        // Periksa relasi aset
        if ($location->assets()->exists()) {
            $count = $location->assets()->count();

            return response()->json([
                'success' => false,
                'message' => "Lokasi tidak dapat dihapus karena masih digunakan oleh {$count} aset.",
            ], Response::HTTP_CONFLICT);
        }

        try {
            $location->delete();
        } catch (QueryException $e) {
            if ($this->isForeignKeyConstraintViolation($e)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Lokasi tidak dapat dihapus karena masih digunakan oleh aset lain.',
                ], Response::HTTP_CONFLICT);
            }

            throw $e;
        }

        return response()->json([
            'success' => true,
            'message' => 'Lokasi berhasil dihapus.',
        ], Response::HTTP_OK);
    }

    /**
     * Memeriksa apakah QueryException disebabkan oleh pelanggaran foreign key constraint (MySQL 1451 / SQLSTATE 23000).
     */
    protected function isForeignKeyConstraintViolation(QueryException $e): bool
    {
        $errorCode = $e->errorInfo[1] ?? null;

        // MySQL Error 1451: Cannot delete or update a parent row: a foreign key constraint fails
        if ($errorCode === 1451) {
            return true;
        }

        // Kompatibilitas environment testing (SQLite 19 / 787 SQLITE_CONSTRAINT_FOREIGNKEY)
        if (in_array($errorCode, [19, 787], true) && str_contains($e->getMessage(), 'FOREIGN KEY')) {
            return true;
        }

        return false;
    }
}
