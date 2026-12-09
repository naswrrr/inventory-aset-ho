<?php

use Illuminate\Support\Facades\Route;

// Root endpoint backend REST API (tidak lagi memuat view Vite frontend yang sudah dipisahkan ke folder frontend/)
Route::get('/', function () {
    return response()->json([
        'success' => true,
        'message' => 'Inventaris Aset HO REST API is running.',
        'environment' => app()->environment(),
    ]);
});

// Halaman frontend pengujian autentikasi sementara (Hanya aktif di environment local)
if (app()->environment('local')) {
    Route::get('/dev-auth', function () {
        abort_unless(app()->environment('local'), 404);
        return view('dev-auth');
    })->name('dev.auth');
}

// Catatan: SPA Fallback Route (/{any} -> view('welcome')) dihapus karena
// frontend React SPA kini berjalan terpisah di folder frontend/ (port 5173).
