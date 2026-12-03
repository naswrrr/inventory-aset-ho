<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Person\StorePersonRequest;
use App\Http\Requests\Person\UpdatePersonRequest;
use App\Http\Resources\PersonResource;
use App\Models\Person;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class PersonController extends Controller
{
    /**
     * Display a listing of persons.
     */
    public function index(Request $request): JsonResponse
    {
        $query = Person::query()->withCount('assets');

        // Filter pencarian (name, nip, department, email, phone)
        if ($request->filled('search')) {
            $search = trim($request->input('search'));
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('nip', 'like', "%{$search}%")
                  ->orWhere('department', 'like', "%{$search}%")
                  ->orWhere('email', 'like', "%{$search}%")
                  ->orWhere('phone', 'like', "%{$search}%");
            });
        }

        // Filter divisi / departemen
        if ($request->filled('department')) {
            $query->where('department', $request->input('department'));
        }

        // Filter status aktif
        if ($request->has('is_active')) {
            $query->where('is_active', $request->boolean('is_active'));
        } elseif ($request->boolean('all')) {
            // Dropdown default hanya menampilkan person yang aktif
            $query->where('is_active', true);
        }

        $query->orderBy('id', 'asc');

        // Mode dropdown
        if ($request->boolean('all')) {
            $persons = $query->get();

            return response()->json([
                'success' => true,
                'message' => 'Daftar seluruh person berhasil diambil.',
                'data' => PersonResource::collection($persons),
            ], Response::HTTP_OK);
        }

        // Mode paginasi
        $perPage = min(max((int) $request->input('per_page', 10), 1), 100);
        $paginated = $query->paginate($perPage);

        return response()->json([
            'success' => true,
            'message' => 'Daftar person berhasil diambil.',
            'data' => PersonResource::collection($paginated->items()),
            'meta' => [
                'current_page' => $paginated->currentPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
                'last_page' => $paginated->lastPage(),
            ],
        ], Response::HTTP_OK);
    }

    /**
     * Store a newly created person.
     */
    public function store(StorePersonRequest $request): JsonResponse
    {
        $person = Person::create($request->validated());

        return response()->json([
            'success' => true,
            'message' => 'Person berhasil ditambahkan.',
            'data' => new PersonResource($person),
        ], Response::HTTP_CREATED);
    }

    /**
     * Display the specified person.
     */
    public function show(int $id): JsonResponse
    {
        $person = Person::withCount('assets')->find($id);

        if (! $person) {
            return response()->json([
                'success' => false,
                'message' => 'Person tidak ditemukan.',
            ], Response::HTTP_NOT_FOUND);
        }

        return response()->json([
            'success' => true,
            'message' => 'Detail person berhasil diambil.',
            'data' => new PersonResource($person),
        ], Response::HTTP_OK);
    }

    /**
     * Update the specified person.
     */
    public function update(UpdatePersonRequest $request, int $id): JsonResponse
    {
        $person = Person::find($id);

        if (! $person) {
            return response()->json([
                'success' => false,
                'message' => 'Person tidak ditemukan.',
            ], Response::HTTP_NOT_FOUND);
        }

        $person->update($request->validated());
        $person->loadCount('assets');

        return response()->json([
            'success' => true,
            'message' => 'Person berhasil diperbarui.',
            'data' => new PersonResource($person),
        ], Response::HTTP_OK);
    }

    /**
     * Remove the specified person.
     */
    public function destroy(int $id): JsonResponse
    {
        $person = Person::find($id);

        if (! $person) {
            return response()->json([
                'success' => false,
                'message' => 'Person tidak ditemukan.',
            ], Response::HTTP_NOT_FOUND);
        }

        // Cegah penghapusan permanen jika masih ada aset yang ditanggung
        if ($person->assets()->exists()) {
            $count = $person->assets()->count();

            return response()->json([
                'success' => false,
                'message' => "Person tidak dapat dihapus permanen karena masih berelasi dengan {$count} aset. Disarankan menonaktifkan status (is_active = false).",
            ], Response::HTTP_CONFLICT);
        }

        $person->delete();

        return response()->json([
            'success' => true,
            'message' => 'Person berhasil dihapus.',
        ], Response::HTTP_OK);
    }
}
