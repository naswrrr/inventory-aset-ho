<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Category\StoreCategoryRequest;
use App\Http\Requests\Category\UpdateCategoryRequest;
use App\Http\Resources\CategoryResource;
use App\Models\Category;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CategoryController extends Controller
{
    /**
     * Display a listing of categories.
     */
    public function index(Request $request): JsonResponse
    {
        $query = Category::query()->withCount('assets');

        // Filter pencarian (name, code, description)
        if ($request->filled('search')) {
            $search = trim($request->input('search'));
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('code', 'like', "%{$search}%")
                  ->orWhere('description', 'like', "%{$search}%");
            });
        }

        // Urutkan secara konsisten berdasarkan ID
        $query->orderBy('id', 'asc');

        // Mode dropdown seluruh data
        if ($request->boolean('all')) {
            $categories = $query->get();

            return response()->json([
                'success' => true,
                'message' => 'Daftar seluruh kategori berhasil diambil.',
                'data' => CategoryResource::collection($categories),
            ], Response::HTTP_OK);
        }

        // Mode paginasi
        $perPage = min(max((int) $request->input('per_page', 10), 1), 100);
        $paginated = $query->paginate($perPage);

        return response()->json([
            'success' => true,
            'message' => 'Daftar kategori berhasil diambil.',
            'data' => CategoryResource::collection($paginated->items()),
            'meta' => [
                'current_page' => $paginated->currentPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
                'last_page' => $paginated->lastPage(),
            ],
        ], Response::HTTP_OK);
    }

    /**
     * Store a newly created category.
     */
    public function store(StoreCategoryRequest $request): JsonResponse
    {
        $category = Category::create($request->validated());

        return response()->json([
            'success' => true,
            'message' => 'Kategori berhasil ditambahkan.',
            'data' => new CategoryResource($category),
        ], Response::HTTP_CREATED);
    }

    /**
     * Display the specified category.
     */
    public function show(int $id): JsonResponse
    {
        $category = Category::withCount('assets')->find($id);

        if (! $category) {
            return response()->json([
                'success' => false,
                'message' => 'Kategori tidak ditemukan.',
            ], Response::HTTP_NOT_FOUND);
        }

        return response()->json([
            'success' => true,
            'message' => 'Detail kategori berhasil diambil.',
            'data' => new CategoryResource($category),
        ], Response::HTTP_OK);
    }

    /**
     * Update the specified category.
     */
    public function update(UpdateCategoryRequest $request, int $id): JsonResponse
    {
        $category = Category::find($id);

        if (! $category) {
            return response()->json([
                'success' => false,
                'message' => 'Kategori tidak ditemukan.',
            ], Response::HTTP_NOT_FOUND);
        }

        $category->update($request->validated());
        $category->loadCount('assets');

        return response()->json([
            'success' => true,
            'message' => 'Kategori berhasil diperbarui.',
            'data' => new CategoryResource($category),
        ], Response::HTTP_OK);
    }

    /**
     * Remove the specified category.
     */
    public function destroy(int $id): JsonResponse
    {
        $category = Category::find($id);

        if (! $category) {
            return response()->json([
                'success' => false,
                'message' => 'Kategori tidak ditemukan.',
            ], Response::HTTP_NOT_FOUND);
        }

        // Periksa apakah kategori masih digunakan oleh aset
        if ($category->assets()->exists()) {
            $count = $category->assets()->count();

            return response()->json([
                'success' => false,
                'message' => "Kategori tidak dapat dihapus karena masih digunakan oleh {$count} aset.",
            ], Response::HTTP_CONFLICT);
        }

        try {
            $category->delete();
        } catch (QueryException $e) {
            if ($this->isForeignKeyConstraintViolation($e)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Kategori tidak dapat dihapus karena masih digunakan oleh aset lain.',
                ], Response::HTTP_CONFLICT);
            }

            throw $e;
        }

        return response()->json([
            'success' => true,
            'message' => 'Kategori berhasil dihapus.',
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
