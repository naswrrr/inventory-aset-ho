<?php

use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

// Halaman frontend pengujian autentikasi sementara (Hanya aktif di environment local)
if (app()->environment('local')) {
    Route::get('/dev-auth', function () {
        abort_unless(app()->environment('local'), 404);
        return view('dev-auth');
    })->name('dev.auth');
}

/**
 * SPA Fallback Route:
 * Mengarahkan seluruh request URL frontend non-API ke view welcome.blade.php
 * agar rute client-side React Router (seperti /login, /admin, /scan/{qrToken})
 * dapat diakses secara langsung melalui address bar maupun saat browser refresh (F5).
 * 
 * Pola regex ^(?!api(?:\/|$)).* mengecualikan rute yang diawali dengan /api
 * sehingga request API yang tidak dikenal tetap menghasilkan respons JSON 404.
 */
Route::get('/{any}', function () {
    return view('welcome');
})->where('any', '^(?!api(?:\/|$)).*');
