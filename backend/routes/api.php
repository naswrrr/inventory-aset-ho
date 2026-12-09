<?php

use App\Http\Controllers\Api\AssetController;
use App\Http\Controllers\Api\AssetPhotoController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\LocationController;
use App\Http\Controllers\Api\PersonController;
use App\Http\Controllers\Api\PublicAssetScanController;
use App\Http\Controllers\Api\ScanHistoryController;
use App\Http\Middleware\EnsureAccountIsActive;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes
|--------------------------------------------------------------------------
|
| Rute API untuk Sistem Informasi Inventaris Aset HO.
| Seluruh endpoint master data terproteksi oleh auth:sanctum dan EnsureAccountIsActive.
|
*/

// Rute Autentikasi Publik (Rate Limit maksimal 5 percobaan per menit)
Route::prefix('auth')->group(function () {
    Route::post('/login', [AuthController::class, 'login'])
        ->middleware('throttle:5,1');
});

// Rute Publik Scan QR Aset (Bebas Login, Rate Limit 60 per menit)
Route::prefix('public')->group(function () {
    Route::get('/scan/{qr_token}', [PublicAssetScanController::class, 'show'])
        ->middleware('throttle:60,1');
});

// Rute Autentikasi Terproteksi (Admin IT)
Route::prefix('auth')->middleware(['auth:sanctum', EnsureAccountIsActive::class])->group(function () {
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);
});

// Rute Master Data & Dashboard Terproteksi
Route::middleware(['auth:sanctum', EnsureAccountIsActive::class])->group(function () {
    // 0. Dashboard Summary & Scan Histories
    Route::get('/dashboard', [DashboardController::class, 'index']);
    Route::post('/scan-histories', [ScanHistoryController::class, 'store']);

    // 1. Categories
    Route::prefix('categories')->group(function () {
        Route::get('/', [CategoryController::class, 'index']);
        Route::post('/', [CategoryController::class, 'store']);
        Route::get('/{id}', [CategoryController::class, 'show']);
        Route::match(['put', 'patch'], '/{id}', [CategoryController::class, 'update']);
        Route::delete('/{id}', [CategoryController::class, 'destroy']);
    });

    // 2. Locations
    Route::prefix('locations')->group(function () {
        Route::get('/', [LocationController::class, 'index']);
        Route::post('/', [LocationController::class, 'store']);
        Route::get('/{id}', [LocationController::class, 'show']);
        Route::match(['put', 'patch'], '/{id}', [LocationController::class, 'update']);
        Route::delete('/{id}', [LocationController::class, 'destroy']);
    });

    // 3. Persons
    Route::prefix('persons')->group(function () {
        Route::get('/', [PersonController::class, 'index']);
        Route::post('/', [PersonController::class, 'store']);
        Route::get('/{id}', [PersonController::class, 'show']);
        Route::match(['put', 'patch'], '/{id}', [PersonController::class, 'update']);
        Route::delete('/{id}', [PersonController::class, 'destroy']);
    });

    // 4. Assets
    Route::prefix('assets')->group(function () {
        Route::get('/', [AssetController::class, 'index']);
        Route::get('/next-code', [AssetController::class, 'nextCode']);
        Route::post('/', [AssetController::class, 'store']);
        Route::get('/{id}', [AssetController::class, 'show']);
        Route::match(['put', 'patch'], '/{id}', [AssetController::class, 'update']);
        Route::delete('/{id}', [AssetController::class, 'destroy']);
        Route::get('/{id}/histories', [AssetController::class, 'histories']);

        // Galeri dan Pengelolaan Foto Aset
        Route::get('/{id}/photos', [AssetPhotoController::class, 'index']);
        Route::post('/{id}/photos', [AssetPhotoController::class, 'store']);
        Route::delete('/{id}/photos/{photoId}', [AssetPhotoController::class, 'destroy']);
        Route::patch('/{id}/photos/{photoId}/primary', [AssetPhotoController::class, 'setPrimary']);
    });
});
