<?php

namespace Tests\Feature;

use App\Models\Asset;
use App\Models\AssetHistory;
use App\Models\AssetPhoto;
use App\Models\Category;
use App\Models\Location;
use App\Models\Person;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;

class ApiIntegrationTest
{
    protected $app;
    protected $results = [];
    protected $passed = 0;
    protected $failed = 0;

    public function __construct($app)
    {
        $this->app = $app;
    }

    /**
     * Jalankan seluruh suite pengujian integrasi.
     */
    public function runAll(): array
    {
        $this->setupDatabase();

        echo "=================================================================\n";
        echo "  PENGUJIAN INTEGRASI API BACKEND (TAHAP 4F, 5A & 5B)            \n";
        echo "  Database: SQLite in-memory (:memory:) [100% TERISOLASI]       \n";
        echo "=================================================================\n\n";

        $this->testAuthenticationGroup();
        $this->testMasterDataGroup();
        $this->testAssetGroup();
        $this->testAssetPhotoGroup();
        $this->testPublicQrScanGroup();
        $this->testEndpointSecurityGroup();
        $this->testExtendedEndpointsGroup();
        $this->testEdgeCaseAndSecurityGroup();

        echo "\n=================================================================\n";
        echo "  HASIL AKHIR: {$this->passed} PASS, {$this->failed} FAIL         \n";
        echo "=================================================================\n";

        return [
            'total' => $this->passed + $this->failed,
            'passed' => $this->passed,
            'failed' => $this->failed,
            'details' => $this->results,
        ];
    }

    /**
     * Setup database SQLite in-memory.
     */
    protected function setupDatabase(): void
    {
        Config::set('database.default', 'sqlite');
        Config::set('database.connections.sqlite.database', ':memory:');

        // Pastikan koneksi aktif adalah sqlite in-memory
        $connectionName = DB::getDefaultConnection();
        $databaseName = Config::get('database.connections.sqlite.database');

        if ($connectionName !== 'sqlite' || $databaseName !== ':memory:') {
            throw new \RuntimeException("FATAL: Database testing tidak terisolasi! Connection: {$connectionName}, DB: {$databaseName}");
        }

        Artisan::call('migrate', ['--database' => 'sqlite']);
    }

    /**
     * Helper request internal kernel.
     */
    protected function callApi(string $method, string $uri, array $data = [], ?string $token = null, array $files = [], array $headers = []): \Symfony\Component\HttpFoundation\Response
    {
        $server = [
            'HTTP_ACCEPT' => 'application/json',
        ];

        if ($token) {
            $server['HTTP_AUTHORIZATION'] = 'Bearer ' . $token;
        }

        foreach ($headers as $k => $v) {
            $key = 'HTTP_' . strtoupper(str_replace('-', '_', $k));
            $server[$key] = $v;
        }

        $parameters = in_array(strtoupper($method), ['POST', 'PUT', 'PATCH']) ? $data : [];
        $cookies = [];
        $content = null;

        if (!empty($data) && empty($files) && in_array(strtoupper($method), ['POST', 'PUT', 'PATCH'])) {
            $content = json_encode($data);
            $server['CONTENT_TYPE'] = 'application/json';
            $parameters = [];
        }

        $request = Request::create(
            $uri,
            $method,
            $parameters,
            $cookies,
            $files,
            $server,
            $content
        );

        // Reset auth guard dan request instance agar state request sebelumnya tidak terbawa
        if ($this->app->bound('auth')) {
            $this->app['auth']->forgetGuards();
        }
        $this->app->forgetInstance('request');
        $this->app->instance('request', $request);

        $response = $this->app->handle($request);

        return $response;
    }

    protected function assert(string $title, bool $condition, string $detail = ''): void
    {
        if ($condition) {
            $this->passed++;
            $this->results[] = ['title' => $title, 'status' => 'PASS', 'detail' => $detail];
            echo " [PASS] {$title}\n";
        } else {
            $this->failed++;
            $this->results[] = ['title' => $title, 'status' => 'FAIL', 'detail' => $detail];
            echo " [FAIL] {$title} -- {$detail}\n";
        }
    }

    // =========================================================================
    // GRUP A: AUTHENTICATION
    // =========================================================================
    protected function testAuthenticationGroup(): void
    {
        echo "\n--- GRUP A: AUTHENTICATION ---\n";

        // Buat user testing di SQLite
        $admin = User::create([
            'name' => 'Testing Admin IT',
            'email' => 'admin.test@example.com',
            'password' => Hash::make('secret123'),
            'is_active' => true,
        ]);

        $inactiveUser = User::create([
            'name' => 'Inactive User',
            'email' => 'inactive@example.com',
            'password' => Hash::make('secret123'),
            'is_active' => false,
        ]);

        // 1. Login berhasil
        $resLogin = $this->callApi('POST', '/api/auth/login', [
            'email' => 'admin.test@example.com',
            'password' => 'secret123',
        ]);
        $bodyLogin = json_decode($resLogin->getContent(), true);
        $token = $bodyLogin['access_token'] ?? null;
        $this->assert('A.1 Login berhasil mengembalikan HTTP 200 dan Bearer Token', $resLogin->getStatusCode() === 200 && !empty($token));

        // 2. Login password salah
        $resWrongPass = $this->callApi('POST', '/api/auth/login', [
            'email' => 'admin.test@example.com',
            'password' => 'salah123',
        ]);
        $this->assert('A.2 Login dengan password salah menghasilkan HTTP 401', $resWrongPass->getStatusCode() === 401);

        // 3. Validasi input login kosong
        $resValLogin = $this->callApi('POST', '/api/auth/login', []);
        $this->assert('A.3 Validasi login gagal menghasilkan HTTP 422', $resValLogin->getStatusCode() === 422);

        // 4. Akses /api/auth/me dengan token valid
        $resMe = $this->callApi('GET', '/api/auth/me', [], $token);
        $bodyMe = json_decode($resMe->getContent(), true);
        $this->assert('A.4 Akses /api/auth/me dengan token valid menghasilkan HTTP 200', $resMe->getStatusCode() === 200 && ($bodyMe['user']['email'] ?? '') === 'admin.test@example.com');

        // 5. Akses /api/auth/me dengan token invalid
        $resMeInvalid = $this->callApi('GET', '/api/auth/me', [], 'invalid-token-12345');
        $this->assert('A.5 Akses dengan token tidak valid menghasilkan HTTP 401', $resMeInvalid->getStatusCode() === 401);

        // 6. Logout
        $resLogout = $this->callApi('POST', '/api/auth/logout', [], $token);
        $this->assert('A.6 Logout berhasil menghasilkan HTTP 200', $resLogout->getStatusCode() === 200);

        // 7. Token yang sudah logout ditolak
        $resMeAfterLogout = $this->callApi('GET', '/api/auth/me', [], $token);
        $this->assert('A.7 Token yang telah di-logout tidak dapat digunakan kembali (HTTP 401)', $resMeAfterLogout->getStatusCode() === 401);

        // 8. Akun nonaktif ditolak
        $inactiveToken = $inactiveUser->createToken('inactive-token')->plainTextToken;
        $resInactive = $this->callApi('GET', '/api/auth/me', [], $inactiveToken);
        $this->assert('A.8 Akun nonaktif ditolak dengan HTTP 403 Forbidden', $resInactive->getStatusCode() === 403);
    }

    // =========================================================================
    // GRUP B: MASTER DATA (Category, Location, Person)
    // =========================================================================
    protected function testMasterDataGroup(): void
    {
        echo "\n--- GRUP B: MASTER DATA ---\n";

        $admin = User::first();
        $token = $admin->createToken('master-data-token')->plainTextToken;

        // 1. POST Category baru
        $resCatStore = $this->callApi('POST', '/api/categories', [
            'code' => 'lap',
            'name' => 'Laptop & Notebook Test',
            'description' => 'Kategori uji coba laptop',
        ], $token);
        $bodyCat = json_decode($resCatStore->getContent(), true);
        $catId = $bodyCat['data']['id'] ?? null;
        $catCode = $bodyCat['data']['code'] ?? null;
        $this->assert('B.1 Tambah Category (HTTP 201) & normalisasi uppercase', $resCatStore->getStatusCode() === 201 && $catCode === 'LAP');

        // 2. GET Category list & pagination
        $resCatList = $this->callApi('GET', '/api/categories?per_page=5', [], $token);
        $this->assert('B.2 GET Category list terpaginasi (HTTP 200)', $resCatList->getStatusCode() === 200);

        // 3. GET Category dropdown ?all=true
        $resCatAll = $this->callApi('GET', '/api/categories?all=true', [], $token);
        $bodyCatAll = json_decode($resCatAll->getContent(), true);
        $this->assert('B.3 GET Category dengan ?all=true mengembalikan array murni', $resCatAll->getStatusCode() === 200 && is_array($bodyCatAll['data']));

        // 4. POST Location baru
        $resLocStore = $this->callApi('POST', '/api/locations', [
            'name' => 'Ruang Server HO',
            'building_floor' => 'Lantai 3',
            'description' => 'Data center utama',
        ], $token);
        $bodyLoc = json_decode($resLocStore->getContent(), true);
        $locId = $bodyLoc['data']['id'] ?? null;
        $this->assert('B.4 Tambah Location (HTTP 201)', $resLocStore->getStatusCode() === 201 && !empty($locId));

        // 5. POST Person baru
        $resPersonStore = $this->callApi('POST', '/api/persons', [
            'nip' => 'HO-9901',
            'name' => 'Ahmad Teknisi',
            'department' => 'IT Infrastructure',
            'email' => 'ahmad@example.com',
            'phone' => '081299990000',
            'is_active' => true,
        ], $token);
        $bodyPerson = json_decode($resPersonStore->getContent(), true);
        $personId = $bodyPerson['data']['id'] ?? null;
        $this->assert('B.5 Tambah Person (HTTP 201)', $resPersonStore->getStatusCode() === 201 && !empty($personId));

        // 6. Validasi duplikasi unik Category
        $resDupCat = $this->callApi('POST', '/api/categories', [
            'code' => 'LAP',
            'name' => 'Laptop Lain',
        ], $token);
        $this->assert('B.6 Validasi kode kategori duplikat ditolak HTTP 422', $resDupCat->getStatusCode() === 422);

        // 7. Search pada Person
        $resSearch = $this->callApi('GET', '/api/persons?search=Ahmad', [], $token);
        $bodySearch = json_decode($resSearch->getContent(), true);
        $this->assert('B.7 Pencarian ?search= menemukan data yang sesuai', $resSearch->getStatusCode() === 200 && count($bodySearch['data']) >= 1);

        // 8. PUT Update Location
        $resLocUpdate = $this->callApi('PUT', "/api/locations/{$locId}", [
            'name' => 'Ruang Server HO Utama',
            'building_floor' => 'Lantai 3 Gedung B',
        ], $token);
        $this->assert('B.8 Update Location berhasil (HTTP 200)', $resLocUpdate->getStatusCode() === 200);

        // 9. DELETE Location tanpa aset
        $tempLoc = Location::create(['name' => 'Lokasi Kosong', 'building_floor' => 'Lantai 1']);
        $resDelLoc = $this->callApi('DELETE', "/api/locations/{$tempLoc->id}", [], $token);
        $this->assert('B.9 Hapus Location tanpa relasi aset berhasil (HTTP 200)', $resDelLoc->getStatusCode() === 200);
    }

    // =========================================================================
    // GRUP C: ASSET CRUD & HISTORY
    // =========================================================================
    protected function testAssetGroup(): void
    {
        echo "\n--- GRUP C: ASSET & HISTORY ---\n";

        $admin = User::first();
        $token = $admin->createToken('asset-token')->plainTextToken;
        $cat = Category::first();
        $loc = Location::first();
        $person = Person::first();

        // 1. POST Tambah Aset
        $resAssetStore = $this->callApi('POST', '/api/assets', [
            'asset_code' => 'HO-LAP-TEST-001',
            'name' => 'ThinkPad T14 Testing',
            'category_id' => $cat->id,
            'location_id' => $loc->id,
            'person_id' => $person->id,
            'status' => 'baik',
            'specifications' => [
                'processor' => 'Intel Core i7-13700H',
                'ram' => '16 GB',
                'storage' => '512 GB SSD',
                'color' => 'Black',
                'serial_number' => 'SN-TEST-8877',
            ],
            'procurement_date' => '2026-01-10',
            'notes' => 'Aset pengujian sistem',
        ], $token);
        $bodyAsset = json_decode($resAssetStore->getContent(), true);
        $assetId = $bodyAsset['data']['id'] ?? null;
        $qrToken = $bodyAsset['data']['qr_token'] ?? null;

        $this->assert('C.1 POST Tambah Aset (HTTP 201) & auto UUID qr_token', $resAssetStore->getStatusCode() === 201 && strlen($qrToken) === 36);

        // 2. Verifikasi riwayat created otomatis
        $historyCreated = AssetHistory::where('asset_id', $assetId)->where('action', 'created')->first();
        $this->assert('C.2 Riwayat action "created" otomatis tersimpan di DB', $historyCreated !== null);

        // 3. GET Detail Aset
        $resAssetShow = $this->callApi('GET', "/api/assets/{$assetId}", [], $token);
        $bodyShow = json_decode($resAssetShow->getContent(), true);
        $this->assert('C.3 GET Detail Aset (HTTP 200) memuat relasi & spesifikasi', $resAssetShow->getStatusCode() === 200 && ($bodyShow['data']['name'] ?? '') === 'ThinkPad T14 Testing');

        // 4. PUT Update Relokasi Lokasi (relocated)
        $newLoc = Location::create(['name' => 'Ruang HRD', 'building_floor' => 'Lantai 1']);
        $resRelocate = $this->callApi('PUT', "/api/assets/{$assetId}", [
            'asset_code' => 'HO-LAP-TEST-001',
            'name' => 'ThinkPad T14 Testing',
            'category_id' => $cat->id,
            'location_id' => $newLoc->id,
            'person_id' => $person->id,
            'status' => 'baik',
        ], $token);
        $historyRelocated = AssetHistory::where('asset_id', $assetId)->where('action', 'relocated')->first();
        $this->assert('C.4 Pemindahan lokasi aset memicu riwayat "relocated"', $resRelocate->getStatusCode() === 200 && $historyRelocated !== null);

        // 5. PUT Penarikan PIC (unassigned)
        $resUnassign = $this->callApi('PUT', "/api/assets/{$assetId}", [
            'asset_code' => 'HO-LAP-TEST-001',
            'name' => 'ThinkPad T14 Testing',
            'category_id' => $cat->id,
            'location_id' => $newLoc->id,
            'person_id' => null,
            'status' => 'baik',
        ], $token);
        $historyUnassigned = AssetHistory::where('asset_id', $assetId)->where('action', 'unassigned')->first();
        $this->assert('C.5 Penarikan person_id menjadi null memicu riwayat "unassigned"', $historyUnassigned !== null);

        // 6. PUT Perubahan Status Fisik (status_changed)
        $resStatus = $this->callApi('PUT', "/api/assets/{$assetId}", [
            'asset_code' => 'HO-LAP-TEST-001',
            'name' => 'ThinkPad T14 Testing',
            'category_id' => $cat->id,
            'location_id' => $newLoc->id,
            'person_id' => null,
            'status' => 'maintenance',
        ], $token);
        $historyStatus = AssetHistory::where('asset_id', $assetId)->where('action', 'status_changed')->first();
        $this->assert('C.6 Perubahan status menjadi maintenance memicu riwayat "status_changed"', $historyStatus !== null);

        // 7. GET /api/assets/{id}/histories
        $resHistories = $this->callApi('GET', "/api/assets/{$assetId}/histories", [], $token);
        $bodyHistories = json_decode($resHistories->getContent(), true);
        $this->assert('C.7 GET /api/assets/{id}/histories mengembalikan riwayat kronologis terpaginasi', $resHistories->getStatusCode() === 200 && count($bodyHistories['data']) >= 4);

        // 8. Proteksi Hapus Kategori yang Memiliki Aset (HTTP 409)
        $resDelCatConflict = $this->callApi('DELETE', "/api/categories/{$cat->id}", [], $token);
        $this->assert('C.8 Menghapus kategori yang masih memiliki aset ditolak HTTP 409 Conflict', $resDelCatConflict->getStatusCode() === 409);

        // 9. DELETE Aset (Soft Delete)
        $resDelAsset = $this->callApi('DELETE', "/api/assets/{$assetId}", [], $token);
        $deletedAsset = Asset::withTrashed()->find($assetId);
        $historyDeleted = AssetHistory::where('asset_id', $assetId)->where('action', 'deleted')->first();
        $this->assert('C.9 Hapus aset menerapkan Soft Delete dan mencatat riwayat "deleted"', $resDelAsset->getStatusCode() === 200 && $deletedAsset->trashed() && $historyDeleted !== null);

        // 10. Aset soft-deleted tidak muncul di list normal
        $resListAfterDelete = $this->callApi('GET', '/api/assets', [], $token);
        $bodyListAfter = json_decode($resListAfterDelete->getContent(), true);
        $foundInList = false;
        foreach ($bodyListAfter['data'] as $item) {
            if ($item['id'] === $assetId) $foundInList = true;
        }
        $this->assert('C.10 Aset soft-deleted tidak muncul pada query daftar aset aktif', !$foundInList);
    }

    // =========================================================================
    // GRUP D: ASSET PHOTOS
    // =========================================================================
    protected function testAssetPhotoGroup(): void
    {
        echo "\n--- GRUP D: ASSET PHOTOS ---\n";

        Storage::fake('public');

        $admin = User::first();
        $token = $admin->createToken('photo-token')->plainTextToken;
        $cat = Category::first();
        $loc = Location::first();

        // Buat aset baru untuk pengujian foto
        $asset = Asset::create([
            'asset_code' => 'HO-PHOTO-001',
            'name' => 'Kamera Uji Foto',
            'category_id' => $cat->id,
            'location_id' => $loc->id,
            'status' => 'baik',
        ]);

        // 1. Upload JPEG valid
        $fileJpg = UploadedFile::fake()->image('photo1.jpg', 600, 600)->size(1024);
        $resUploadJpg = $this->callApi('POST', "/api/assets/{$asset->id}/photos", ['caption' => 'Foto Pertama'], $token, ['photo' => $fileJpg]);
        $bodyPhoto1 = json_decode($resUploadJpg->getContent(), true);
        $photo1Id = $bodyPhoto1['data']['id'] ?? null;
        $this->assert('D.1 Upload JPEG valid berhasil (HTTP 201) & otomatis is_primary=true', $resUploadJpg->getStatusCode() === 201 && ($bodyPhoto1['data']['is_primary'] ?? false) === true);

        // 2. Upload PNG valid tambahan
        $filePng = UploadedFile::fake()->image('photo2.png', 600, 600)->size(1024);
        $resUploadPng = $this->callApi('POST', "/api/assets/{$asset->id}/photos", ['caption' => 'Foto Kedua', 'is_primary' => '0'], $token, ['photo' => $filePng]);
        $bodyPhoto2 = json_decode($resUploadPng->getContent(), true);
        $photo2Id = $bodyPhoto2['data']['id'] ?? null;
        $this->assert('D.2 Upload foto tambahan default is_primary=false', $resUploadPng->getStatusCode() === 201 && ($bodyPhoto2['data']['is_primary'] ?? true) === false);

        // 3. Upload WEBP valid
        $fileWebp = UploadedFile::fake()->image('photo3.webp', 600, 600)->size(1024);
        $resUploadWebp = $this->callApi('POST', "/api/assets/{$asset->id}/photos", ['caption' => 'Foto Ketiga WEBP'], $token, ['photo' => $fileWebp]);
        $this->assert('D.3 Upload format WEBP valid berhasil (HTTP 201)', $resUploadWebp->getStatusCode() === 201);

        // 4. Penolakan file non-gambar (PDF)
        $filePdf = UploadedFile::fake()->create('dokumen.pdf', 500, 'application/pdf');
        $resUploadPdf = $this->callApi('POST', "/api/assets/{$asset->id}/photos", [], $token, ['photo' => $filePdf]);
        $this->assert('D.4 Penolakan file bukan gambar menghasilkan HTTP 422', $resUploadPdf->getStatusCode() === 422);

        // 5. Penolakan file > 5 MB
        $fileBig = UploadedFile::fake()->image('besar.jpg')->size(6144);
        $resUploadBig = $this->callApi('POST', "/api/assets/{$asset->id}/photos", [], $token, ['photo' => $fileBig]);
        $this->assert('D.5 Penolakan file melebihi 5 MB menghasilkan HTTP 422', $resUploadBig->getStatusCode() === 422);

        // 6. Mengubah foto utama (setPrimary)
        $resSetPrimary = $this->callApi('PATCH', "/api/assets/{$asset->id}/photos/{$photo2Id}/primary", [], $token);
        $historyPrimary = AssetHistory::where('asset_id', $asset->id)->where('action', 'photo_primary_changed')->first();
        $this->assert('D.6 Ubah foto utama (HTTP 200) & catat riwayat photo_primary_changed', $resSetPrimary->getStatusCode() === 200 && $historyPrimary !== null);

        // 7. Menghapus foto utama dan mempromosikan foto tertua tersisa
        $resDelPrimary = $this->callApi('DELETE', "/api/assets/{$asset->id}/photos/{$photo2Id}", [], $token);
        $photo1Reloaded = AssetPhoto::find($photo1Id);
        $this->assert('D.7 Hapus foto utama mempromosikan foto tertua tersisa jadi is_primary=true', $resDelPrimary->getStatusCode() === 200 && (bool)$photo1Reloaded->is_primary === true);

        // 8. Menolak manipulasi ID foto milik aset lain
        $assetOther = Asset::create([
            'asset_code' => 'HO-OTHER-001',
            'name' => 'Aset Lain',
            'category_id' => $cat->id,
            'location_id' => $loc->id,
            'status' => 'baik',
        ]);
        $resCrossDel = $this->callApi('DELETE', "/api/assets/{$assetOther->id}/photos/{$photo1Id}", [], $token);
        $this->assert('D.8 Menghapus foto milik aset lain ditolak HTTP 404 Not Found', $resCrossDel->getStatusCode() === 404);
    }

    // =========================================================================
    // GRUP E: PUBLIC QR SCAN
    // =========================================================================
    protected function testPublicQrScanGroup(): void
    {
        echo "\n--- GRUP E: PUBLIC QR SCAN ---\n";

        $cat = Category::first();
        $loc = Location::first();
        $person = Person::first();

        $asset = Asset::create([
            'asset_code' => 'HO-SCAN-PUBLIK-001',
            'name' => 'Laptop Publik Test',
            'category_id' => $cat->id,
            'location_id' => $loc->id,
            'person_id' => $person->id,
            'status' => 'baik',
            'notes' => 'Catatan internal rahasia perusahaan',
            'specifications' => [
                'processor' => 'Intel Core i5-12450H',
                'ram' => '8 GB',
                'serial_number' => 'SECRET-SN-12345',
                'vendor_price' => '12000000',
            ],
        ]);

        $qrToken = $asset->qr_token;

        // 1. Scan QR token valid tanpa token/login
        $resScan = $this->callApi('GET', "/api/public/scan/{$qrToken}");
        $bodyScan = json_decode($resScan->getContent(), true);
        $data = $bodyScan['data'] ?? [];

        $this->assert('E.1 Akses Scan QR publik tanpa login menghasilkan HTTP 200', $resScan->getStatusCode() === 200);

        // 2. Proteksi Kebocoran: qr_token tidak boleh ada
        $this->assert('E.2 Respons publik TIDAK membocorkan qr_token', !array_key_exists('qr_token', $data));

        // 3. Proteksi Kebocoran: serial_number tidak boleh ada
        $this->assert('E.3 Respons publik TIDAK membocorkan serial_number', !isset($data['public_specifications']['serial_number']));

        // 4. Proteksi Kebocoran: data pribadi PIC (nip, email, phone) tidak boleh ada
        $assignedTo = $data['assigned_to'] ?? [];
        $hasPrivatePic = isset($assignedTo['nip']) || isset($assignedTo['email']) || isset($assignedTo['phone']);
        $this->assert('E.4 Respons publik TIDAK membocorkan NIP, email, atau no telepon PIC', !$hasPrivatePic);

        // 5. Proteksi Kebocoran: notes dan asset_histories tidak boleh ada
        $hasNotesOrHistories = array_key_exists('notes', $data) || array_key_exists('histories', $data);
        $this->assert('E.5 Respons publik TIDAK membocorkan notes atau riwayat audit', !$hasNotesOrHistories);

        // 6. Token tidak valid format / tidak ada menghasilkan HTTP 404
        $resScanInvalid = $this->callApi('GET', '/api/public/scan/random-invalid-uuid');
        $this->assert('E.6 Scan token tidak valid format menghasilkan HTTP 404', $resScanInvalid->getStatusCode() === 404);

        // 7. Aset soft-deleted menghasilkan HTTP 404 seragam
        $asset->delete(); // Soft delete
        $resScanSoftDeleted = $this->callApi('GET', "/api/public/scan/{$qrToken}");
        $this->assert('E.7 Scan aset yang sudah soft-delete menghasilkan HTTP 404 seragam', $resScanSoftDeleted->getStatusCode() === 404);
    }

    // =========================================================================
    // GRUP F: PROTEKSI ENDPOINT ADMIN
    // =========================================================================
    protected function testEndpointSecurityGroup(): void
    {
        echo "\n--- GRUP F: PROTEKSI ENDPOINT ADMIN ---\n";

        // 1. Request tanpa token ke endpoint terproteksi
        $resNoToken = $this->callApi('GET', '/api/assets');
        $this->assert('F.1 Akses endpoint admin tanpa token ditolak HTTP 401', $resNoToken->getStatusCode() === 401);

        // 2. Request dengan token invalid
        $resBadToken = $this->callApi('GET', '/api/assets', [], 'token-palsu-123');
        $this->assert('F.2 Akses dengan token rusak/palsu ditolak HTTP 401', $resBadToken->getStatusCode() === 401);

        // 3. Request dari akun is_active = false
        $inactiveAdmin = User::where('is_active', false)->first();
        $inactiveToken = $inactiveAdmin->createToken('blocked-token')->plainTextToken;
        $resInactiveAccess = $this->callApi('GET', '/api/assets', [], $inactiveToken);
        $this->assert('F.3 Akun nonaktif diblokir dengan HTTP 403 Forbidden', $resInactiveAccess->getStatusCode() === 403);
    }

    // =========================================================================
    // GRUP G: PENGUJIAN LANJUTAN 8 ENDPOINT TARGET (TAHAP 5A)
    // =========================================================================
    protected function testExtendedEndpointsGroup(): void
    {
        echo "\n--- GRUP G: PENGUJIAN LANJUTAN 8 ENDPOINT TARGET (TAHAP 5A) ---\n";

        $admin = User::where('is_active', true)->first();
        $token = $admin->createToken('extended-endpoints-token')->plainTextToken;

        $cat = Category::first();
        $loc = Location::first();
        $person = Person::first();

        // ---------------------------------------------------------------------
        // 1. DETAIL KATEGORI (GET /api/categories/{id})
        // ---------------------------------------------------------------------
        // G.1 Detail Kategori ID valid
        $resCatShow = $this->callApi('GET', "/api/categories/{$cat->id}", [], $token);
        $bodyCatShow = json_decode($resCatShow->getContent(), true);
        $this->assert('G.1 GET Detail Kategori valid (HTTP 200) & struktur sesuai', 
            $resCatShow->getStatusCode() === 200 && ($bodyCatShow['data']['id'] ?? null) === $cat->id && isset($bodyCatShow['data']['assets_count'])
        );

        // G.2 Detail Kategori ID tidak ditemukan
        $resCatNotFound = $this->callApi('GET', '/api/categories/999999', [], $token);
        $this->assert('G.2 GET Detail Kategori ID tidak ditemukan menghasilkan HTTP 404', 
            $resCatNotFound->getStatusCode() === 404
        );

        // G.3 Detail Kategori tanpa autentikasi ditolak
        $resCatNoAuth = $this->callApi('GET', "/api/categories/{$cat->id}");
        $this->assert('G.3 GET Detail Kategori tanpa auth ditolak HTTP 401', 
            $resCatNoAuth->getStatusCode() === 401
        );

        // ---------------------------------------------------------------------
        // 2. UPDATE KATEGORI (PUT/PATCH /api/categories/{id})
        // ---------------------------------------------------------------------
        $catToUpdate = Category::create([
            'code' => 'UPCAT',
            'name' => 'Kategori Update Target',
            'description' => 'Deskripsi lama',
        ]);

        // G.4 Update Kategori valid & normalisasi kode uppercase
        $resCatUpdate = $this->callApi('PUT', "/api/categories/{$catToUpdate->id}", [
            'code' => 'upcat-mod',
            'name' => 'Kategori Update Modifikasi',
            'description' => 'Deskripsi baru',
        ], $token);
        $bodyCatUpdate = json_decode($resCatUpdate->getContent(), true);
        $catToUpdate->refresh();
        $this->assert('G.4 PUT Update Kategori valid (HTTP 200) & normalisasi uppercase tersimpan', 
            $resCatUpdate->getStatusCode() === 200 && 
            ($bodyCatUpdate['data']['code'] ?? '') === 'UPCAT-MOD' && 
            $catToUpdate->code === 'UPCAT-MOD' && 
            $catToUpdate->name === 'Kategori Update Modifikasi'
        );

        // G.5 Update Kategori kode duplikat ditolak
        $otherCat = Category::create(['code' => 'DUPL', 'name' => 'Kategori Pemilik Kode']);
        $resCatDup = $this->callApi('PUT', "/api/categories/{$catToUpdate->id}", [
            'code' => 'DUPL',
        ], $token);
        $this->assert('G.5 PUT Update Kategori kode duplikat ditolak HTTP 422', 
            $resCatDup->getStatusCode() === 422
        );

        // G.6 Update Kategori payload tidak valid (nama kosong)
        $resCatInvalid = $this->callApi('PUT', "/api/categories/{$catToUpdate->id}", [
            'name' => '',
        ], $token);
        $this->assert('G.6 PUT Update Kategori payload tidak valid ditolak HTTP 422', 
            $resCatInvalid->getStatusCode() === 422
        );

        // G.7 Update Kategori tanpa auth ditolak
        $resCatUpNoAuth = $this->callApi('PUT', "/api/categories/{$catToUpdate->id}", ['name' => 'Hacker']);
        $this->assert('G.7 PUT Update Kategori tanpa auth ditolak HTTP 401', 
            $resCatUpNoAuth->getStatusCode() === 401
        );

        // ---------------------------------------------------------------------
        // 3. DAFTAR LOKASI (GET /api/locations)
        // ---------------------------------------------------------------------
        // G.8 Listing Lokasi terpaginasi
        $resLocList = $this->callApi('GET', '/api/locations?per_page=5', [], $token);
        $bodyLocList = json_decode($resLocList->getContent(), true);
        $this->assert('G.8 GET Daftar Lokasi terpaginasi (HTTP 200) & struktur paginasi', 
            $resLocList->getStatusCode() === 200 && 
            isset($bodyLocList['meta']['current_page']) && 
            is_array($bodyLocList['data'])
        );

        // G.9 Listing Lokasi filter search
        $resLocSearch = $this->callApi('GET', '/api/locations?search=Server', [], $token);
        $bodyLocSearch = json_decode($resLocSearch->getContent(), true);
        $this->assert('G.9 GET Daftar Lokasi ?search= menemukan hasil yang sesuai (HTTP 200)', 
            $resLocSearch->getStatusCode() === 200 && count($bodyLocSearch['data']) >= 1
        );

        // G.10 Listing Lokasi mode dropdown all=true
        $resLocAll = $this->callApi('GET', '/api/locations?all=true', [], $token);
        $bodyLocAll = json_decode($resLocAll->getContent(), true);
        $this->assert('G.10 GET Daftar Lokasi ?all=true mengembalikan flat array tanpa meta (HTTP 200)', 
            $resLocAll->getStatusCode() === 200 && 
            is_array($bodyLocAll['data']) && 
            !isset($bodyLocAll['meta'])
        );

        // ---------------------------------------------------------------------
        // 4. DETAIL LOKASI (GET /api/locations/{id})
        // ---------------------------------------------------------------------
        // G.11 Detail Lokasi ID valid
        $resLocShow = $this->callApi('GET', "/api/locations/{$loc->id}", [], $token);
        $bodyLocShow = json_decode($resLocShow->getContent(), true);
        $this->assert('G.11 GET Detail Lokasi valid (HTTP 200) memuat assets_count', 
            $resLocShow->getStatusCode() === 200 && 
            ($bodyLocShow['data']['id'] ?? null) === $loc->id && 
            isset($bodyLocShow['data']['assets_count'])
        );

        // G.12 Detail Lokasi ID tidak ditemukan
        $resLocNotFound = $this->callApi('GET', '/api/locations/999999', [], $token);
        $this->assert('G.12 GET Detail Lokasi ID tidak ditemukan menghasilkan HTTP 404', 
            $resLocNotFound->getStatusCode() === 404
        );

        // G.13 Detail Lokasi tanpa auth ditolak
        $resLocNoAuth = $this->callApi('GET', "/api/locations/{$loc->id}");
        $this->assert('G.13 GET Detail Lokasi tanpa auth ditolak HTTP 401', 
            $resLocNoAuth->getStatusCode() === 401
        );

        // ---------------------------------------------------------------------
        // 5. DETAIL PIC / PERSON (GET /api/persons/{id})
        // ---------------------------------------------------------------------
        // G.14 Detail PIC ID valid
        $resPersonShow = $this->callApi('GET', "/api/persons/{$person->id}", [], $token);
        $bodyPersonShow = json_decode($resPersonShow->getContent(), true);
        $this->assert('G.14 GET Detail PIC valid (HTTP 200) memuat struktur PersonResource', 
            $resPersonShow->getStatusCode() === 200 && 
            ($bodyPersonShow['data']['id'] ?? null) === $person->id && 
            isset($bodyPersonShow['data']['department']) && 
            isset($bodyPersonShow['data']['assets_count'])
        );

        // G.15 Detail PIC ID tidak ditemukan
        $resPersonNotFound = $this->callApi('GET', '/api/persons/999999', [], $token);
        $this->assert('G.15 GET Detail PIC ID tidak ditemukan menghasilkan HTTP 404', 
            $resPersonNotFound->getStatusCode() === 404
        );

        // ---------------------------------------------------------------------
        // 6. UPDATE PIC / PERSON (PUT/PATCH /api/persons/{id})
        // ---------------------------------------------------------------------
        $personToUpdate = Person::create([
            'nip' => 'NIP-EDIT-001',
            'name' => 'Staff Aset Pertama',
            'department' => 'Logistik',
            'email' => 'staff1@example.com',
            'phone' => '081211112222',
            'is_active' => true,
        ]);

        // G.16 Update PIC valid tersimpan di database
        $resPersonUpdate = $this->callApi('PUT', "/api/persons/{$personToUpdate->id}", [
            'name' => 'Staff Aset Senior',
            'department' => 'General Affairs',
            'phone' => '081299998888',
        ], $token);
        $personToUpdate->refresh();
        $this->assert('G.16 PUT Update PIC valid (HTTP 200) & data tersimpan di DB', 
            $resPersonUpdate->getStatusCode() === 200 && 
            $personToUpdate->name === 'Staff Aset Senior' && 
            $personToUpdate->department === 'General Affairs'
        );

        // G.17 Update PIC validasi format email salah
        $resPersonEmailErr = $this->callApi('PUT', "/api/persons/{$personToUpdate->id}", [
            'email' => 'format-email-salah',
        ], $token);
        $this->assert('G.17 PUT Update PIC format email salah ditolak HTTP 422', 
            $resPersonEmailErr->getStatusCode() === 422
        );

        // G.18 Update PIC NIP duplikat ditolak
        $otherPerson = Person::create(['nip' => 'NIP-OTHER-99', 'name' => 'Staff Lain']);
        $resPersonNipDup = $this->callApi('PUT', "/api/persons/{$personToUpdate->id}", [
            'nip' => 'NIP-OTHER-99',
        ], $token);
        $this->assert('G.18 PUT Update PIC NIP duplikat ditolak HTTP 422', 
            $resPersonNipDup->getStatusCode() === 422
        );

        // G.19 Update PIC tanpa auth ditolak
        $resPersonUpNoAuth = $this->callApi('PUT', "/api/persons/{$personToUpdate->id}", ['name' => 'Staff Fraud']);
        $this->assert('G.19 PUT Update PIC tanpa auth ditolak HTTP 401', 
            $resPersonUpNoAuth->getStatusCode() === 401
        );

        // ---------------------------------------------------------------------
        // 7. HAPUS PIC / PERSON (DELETE /api/persons/{id})
        // ---------------------------------------------------------------------
        // G.20 Hapus PIC yang masih memiliki aset ditolak HTTP 409 Conflict
        $busyPerson = Person::create(['nip' => 'NIP-BUSY-77', 'name' => 'PIC Memegang Aset']);
        $busyAsset = Asset::create([
            'asset_code' => 'HO-BUSY-ASET-01',
            'name' => 'Aset Penanggung Jawab Terikat',
            'category_id' => $cat->id,
            'location_id' => $loc->id,
            'person_id' => $busyPerson->id,
            'status' => 'baik',
        ]);
        $resDelBusyPerson = $this->callApi('DELETE', "/api/persons/{$busyPerson->id}", [], $token);
        $this->assert('G.20 DELETE PIC yang memegang aset aktif ditolak HTTP 409 Conflict', 
            $resDelBusyPerson->getStatusCode() === 409
        );

        // G.21 Hapus PIC tanpa aset berhasil
        $freePerson = Person::create(['nip' => 'NIP-FREE-88', 'name' => 'PIC Bebas Aset']);
        $resDelFreePerson = $this->callApi('DELETE', "/api/persons/{$freePerson->id}", [], $token);
        $personDeletedCheck = Person::find($freePerson->id);
        $this->assert('G.21 DELETE PIC tanpa aset berhasil (HTTP 200) & terhapus dari DB', 
            $resDelFreePerson->getStatusCode() === 200 && $personDeletedCheck === null
        );

        // G.22 Hapus PIC tanpa auth ditolak
        $resDelPersonNoAuth = $this->callApi('DELETE', "/api/persons/{$busyPerson->id}");
        $this->assert('G.22 DELETE PIC tanpa auth ditolak HTTP 401', 
            $resDelPersonNoAuth->getStatusCode() === 401
        );

        // ---------------------------------------------------------------------
        // 8. DAFTAR FOTO ASET (GET /api/assets/{id}/photos)
        // ---------------------------------------------------------------------
        $galleryAsset = Asset::create([
            'asset_code' => 'HO-GALLERY-TEST-01',
            'name' => 'Aset Uji Galeri Foto',
            'category_id' => $cat->id,
            'location_id' => $loc->id,
            'status' => 'baik',
        ]);
        $photoSecondary = AssetPhoto::create([
            'asset_id' => $galleryAsset->id,
            'photo_path' => 'asset-photos/test-secondary.jpg',
            'caption' => 'Foto Tambahan',
            'is_primary' => false,
        ]);
        $photoPrimary = AssetPhoto::create([
            'asset_id' => $galleryAsset->id,
            'photo_path' => 'asset-photos/test-primary.jpg',
            'caption' => 'Foto Utama',
            'is_primary' => true,
        ]);

        // G.23 Daftar foto aset valid & urutan primary pertama
        $resPhotos = $this->callApi('GET', "/api/assets/{$galleryAsset->id}/photos", [], $token);
        $bodyPhotos = json_decode($resPhotos->getContent(), true);
        $firstItemPrimary = $bodyPhotos['data'][0]['is_primary'] ?? false;
        $this->assert('G.23 GET Daftar Foto Aset valid (HTTP 200) & foto utama urutan pertama', 
            $resPhotos->getStatusCode() === 200 && 
            count($bodyPhotos['data']) === 2 && 
            $firstItemPrimary === true
        );

        // G.24 URL foto memuat path absolut valid
        $firstPhotoUrl = $bodyPhotos['data'][0]['photo_url'] ?? '';
        $this->assert('G.24 GET Daftar Foto Aset memuat photo_url absolut sesuai resource', 
            str_starts_with($firstPhotoUrl, 'http') && str_contains($firstPhotoUrl, 'storage/asset-photos/')
        );

        // G.25 Daftar foto aset ID aset tidak ditemukan
        $resPhotoNotFound = $this->callApi('GET', '/api/assets/999999/photos', [], $token);
        $this->assert('G.25 GET Daftar Foto Aset ID tidak ditemukan menghasilkan HTTP 404', 
            $resPhotoNotFound->getStatusCode() === 404
        );

        // G.26 Daftar foto aset tanpa auth ditolak
        $resPhotoNoAuth = $this->callApi('GET', "/api/assets/{$galleryAsset->id}/photos");
        $this->assert('G.26 GET Daftar Foto Aset tanpa auth ditolak HTTP 401', 
            $resPhotoNoAuth->getStatusCode() === 401
        );
    }

    // =========================================================================
    // GRUP H: PENGUJIAN EDGE CASE, KEAMANAN & TRANSAKSI (TAHAP 5B)
    // =========================================================================
    protected function testEdgeCaseAndSecurityGroup(): void
    {
        echo "\n--- GRUP H: PENGUJIAN EDGE CASE, KEAMANAN & TRANSAKSI (TAHAP 5B) ---\n";

        $admin = User::where('is_active', true)->first();
        $token = $admin->createToken('edge-cases-token')->plainTextToken;

        $cat = Category::first();
        $loc = Location::first();
        $person = Person::first();

        // ---------------------------------------------------------------------
        // 1. RATE LIMITING (LOGIN & PUBLIC SCAN)
        // ---------------------------------------------------------------------
        // H.1 Rate limit login maksimal 5 request per menit
        \Illuminate\Support\Facades\Cache::flush();
        $lastStatusLogin = null;
        for ($i = 1; $i <= 6; $i++) {
            $resThrottle = $this->callApi('POST', '/api/auth/login', [
                'email' => 'admin.test@example.com',
                'password' => 'wrong-pass-' . $i,
            ]);
            $lastStatusLogin = $resThrottle->getStatusCode();
        }
        $this->assert('H.1 Rate limit login (POST /api/auth/login) membatasi 5 req & request ke-6 menghasilkan HTTP 429', 
            $lastStatusLogin === 429
        );

        // H.2 Reset rate limit login mengembalikan respons normal
        \Illuminate\Support\Facades\Cache::flush();
        $resAfterReset = $this->callApi('POST', '/api/auth/login', [
            'email' => 'admin.test@example.com',
            'password' => 'secret123',
        ]);
        $this->assert('H.2 Reset rate limit login mengembalikan akses otentikasi normal (HTTP 200)', 
            $resAfterReset->getStatusCode() === 200
        );

        // H.3 Rate limit public QR scan maksimal 60 request per menit
        \Illuminate\Support\Facades\Cache::flush();
        $testAsset = Asset::first();
        $qrToken = $testAsset->qr_token;
        $scanStatus = null;
        for ($i = 1; $i <= 61; $i++) {
            $resScanThrottle = $this->callApi('GET', "/api/public/scan/{$qrToken}");
            $scanStatus = $resScanThrottle->getStatusCode();
        }
        $this->assert('H.3 Rate limit scan publik (GET /api/public/scan) membatasi 60 req & request ke-61 menghasilkan HTTP 429', 
            $scanStatus === 429
        );
        \Illuminate\Support\Facades\Cache::flush();

        // ---------------------------------------------------------------------
        // 2. PRIVASI PUBLIC QR SCAN (ALLOWLIST FILTERING)
        // ---------------------------------------------------------------------
        $privacyAsset = Asset::create([
            'asset_code' => 'HO-PRIVACY-ADV-01',
            'name' => 'Laptop Privasi Kompleks',
            'category_id' => $cat->id,
            'location_id' => $loc->id,
            'person_id' => $person->id,
            'status' => 'baik',
            'notes' => 'Catatan internal rahasia manajemen',
            'specifications' => [
                'processor' => 'AMD Ryzen 9 7940HS',
                'ram' => '32 GB DDR5',
                'storage' => '1 TB NVMe SSD',
                'serial_number' => 'SECRET-SN-9999',
                'vendor_price' => '25000000',
                'purchase_cost' => '24000000',
                'mac_address' => '00:1B:44:11:3A:B7',
                'supplier_contact' => '081299998888',
                'gps_tracking_id' => 'GPS-TRACK-991',
            ],
        ]);

        $resPrivScan = $this->callApi('GET', "/api/public/scan/{$privacyAsset->qr_token}");
        $bodyPrivScan = json_decode($resPrivScan->getContent(), true)['data'] ?? [];
        $publicSpecs = $bodyPrivScan['public_specifications'] ?? [];

        // H.4 Allowlist spesifikasi membuang atribut sensitif
        $hasSensitive = isset($publicSpecs['serial_number']) || 
                        isset($publicSpecs['vendor_price']) || 
                        isset($publicSpecs['purchase_cost']) || 
                        isset($publicSpecs['mac_address']) || 
                        isset($publicSpecs['supplier_contact']) || 
                        isset($publicSpecs['gps_tracking_id']);
        $hasAllowed = isset($publicSpecs['processor']) && isset($publicSpecs['ram']) && isset($publicSpecs['storage']);
        $this->assert('H.4 Privasi Scan QR: Allowlist spesifikasi membuang seluruh atribut sensitif (serial, harga, MAC, GPS)', 
            $hasAllowed && !$hasSensitive
        );

        // H.5 Proteksi data pribadi PIC
        $assignedTo = $bodyPrivScan['assigned_to'] ?? [];
        $hasPicPrivate = isset($assignedTo['nip']) || isset($assignedTo['email']) || isset($assignedTo['phone']) || isset($assignedTo['is_active']);
        $hasPicPublic = isset($assignedTo['name']) && isset($assignedTo['department']);
        $this->assert('H.5 Privasi Scan QR: Data kontak pribadi PIC (NIP, email, no HP) 100% terlindungi / tidak tampil', 
            $hasPicPublic && !$hasPicPrivate
        );

        // H.6 Proteksi metadata internal pada root respons
        $hasInternalMeta = array_key_exists('id', $bodyPrivScan) || 
                            array_key_exists('qr_token', $bodyPrivScan) || 
                            array_key_exists('notes', $bodyPrivScan) || 
                            array_key_exists('procurement_date', $bodyPrivScan) || 
                            array_key_exists('histories', $bodyPrivScan) || 
                            array_key_exists('created_at', $bodyPrivScan) || 
                            array_key_exists('deleted_at', $bodyPrivScan);
        $this->assert('H.6 Privasi Scan QR: Root response bersih dari id, qr_token, notes internal, tanggal beli, dan histori', 
            !$hasInternalMeta
        );

        // ---------------------------------------------------------------------
        // 3. INTEGRITAS TRANSAKSI & ROLLBACK ASET
        // ---------------------------------------------------------------------
        // H.7 Rollback atomik pada kegagalan pendaftaran aset
        AssetHistory::creating(function ($history) {
            $targetAsset = Asset::find($history->asset_id);
            if ($targetAsset && $targetAsset->asset_code === 'HO-FAIL-TX-001') {
                throw new \RuntimeException('Simulasi Kegagalan Penyimpanan History');
            }
        });

        try {
            $this->callApi('POST', '/api/assets', [
                'asset_code' => 'HO-FAIL-TX-001',
                'name' => 'Aset Gagal Transaksi',
                'category_id' => $cat->id,
                'location_id' => $loc->id,
                'status' => 'baik',
            ], $token);
        } catch (\Throwable $e) {}

        $assetExistsAfterRollback = Asset::where('asset_code', 'HO-FAIL-TX-001')->exists();
        $this->assert('H.7 Integritas Transaksi: Rollback atomik membatalkan pendaftaran aset jika pencatatan histori gagal', 
            !$assetExistsAfterRollback
        );

        // H.8 Rollback atomik pada kegagalan mutasi update aset
        $rollbackAsset = Asset::create([
            'asset_code' => 'HO-ROLLBACK-UP-01',
            'name' => 'Nama Asli Sebelum Gagal',
            'category_id' => $cat->id,
            'location_id' => $loc->id,
            'status' => 'baik',
        ]);
        AssetHistory::creating(function ($history) use ($rollbackAsset) {
            if ($history->asset_id === $rollbackAsset->id && $history->action === 'relocated') {
                throw new \RuntimeException('Simulasi Kegagalan Mutasi Relokasi');
            }
        });

        $dummyLoc = Location::create(['name' => 'Lokasi Batal Pindah', 'building_floor' => 'Lantai 99']);
        try {
            $this->callApi('PUT', "/api/assets/{$rollbackAsset->id}", [
                'asset_code' => 'HO-ROLLBACK-UP-01',
                'name' => 'Nama Baru Tidak Boleh Tersimpan',
                'category_id' => $cat->id,
                'location_id' => $dummyLoc->id,
                'status' => 'baik',
            ], $token);
        } catch (\Throwable $e) {}

        $rollbackAsset->refresh();
        $this->assert('H.8 Integritas Transaksi: Rollback atomik mempertahankan nilai lokasi dan nama lama saat update gagal', 
            $rollbackAsset->location_id === $loc->id && $rollbackAsset->name === 'Nama Asli Sebelum Gagal'
        );

        // ---------------------------------------------------------------------
        // 4. INTEGRITAS UPLOAD FOTO & FILE CLEANUP
        // ---------------------------------------------------------------------
        // H.9 Cleanup defensif berkas fisik jika transaksi database foto gagal
        Storage::fake('public');
        $photoTargetAsset = Asset::create([
            'asset_code' => 'HO-CLEANUP-001',
            'name' => 'Aset Target Cleanup File',
            'category_id' => $cat->id,
            'location_id' => $loc->id,
            'status' => 'baik',
        ]);
        AssetPhoto::creating(function ($photo) {
            if ($photo->caption === 'SIMULASI_GAGAL_DB_FOTO') {
                throw new \RuntimeException('Simulasi Kegagalan DB Simpan Foto');
            }
        });
        $fileCleanupTest = UploadedFile::fake()->image('cleanup_test.jpg', 400, 400)->size(500);
        try {
            $this->callApi('POST', "/api/assets/{$photoTargetAsset->id}/photos", [
                'caption' => 'SIMULASI_GAGAL_DB_FOTO',
            ], $token, ['photo' => $fileCleanupTest]);
        } catch (\Throwable $e) {}

        $filesInDisk = Storage::disk('public')->allFiles('asset-photos');
        $this->assert('H.9 Integritas File: Cleanup defensif menghapus berkas fisik di storage jika transaksi database foto gagal', 
            count($filesInDisk) === 0
        );

        // H.10 Konsistensi foto utama saat upload multiple
        $fileA = UploadedFile::fake()->image('foto_a.jpg', 400, 400);
        $resUpA = $this->callApi('POST', "/api/assets/{$photoTargetAsset->id}/photos", ['caption' => 'Foto Awal'], $token, ['photo' => $fileA]);
        $bodyUpA = json_decode($resUpA->getContent(), true)['data'];
        $fotoAId = $bodyUpA['id'];

        $fileB = UploadedFile::fake()->image('foto_b.jpg', 400, 400);
        $resUpB = $this->callApi('POST', "/api/assets/{$photoTargetAsset->id}/photos", [
            'caption' => 'Foto Baru Ditugaskan Utama',
            'is_primary' => '1',
        ], $token, ['photo' => $fileB]);
        $bodyUpB = json_decode($resUpB->getContent(), true)['data'];

        $fotoAReloaded = AssetPhoto::find($fotoAId);
        $fotoBReloaded = AssetPhoto::find($bodyUpB['id']);
        $this->assert('H.10 Integritas Foto Utama: Upload foto baru dengan is_primary=true otomatis me-reset foto lama menjadi non-primary', 
            (bool)$fotoBReloaded->is_primary === true && (bool)$fotoAReloaded->is_primary === false
        );

        // ---------------------------------------------------------------------
        // 5. CORS PREFLIGHT (OPTIONS REQUEST)
        // ---------------------------------------------------------------------
        // H.11 Preflight POST ke /api/assets
        $resOptPost = $this->callApi('OPTIONS', '/api/assets', [], null, [], [
            'origin' => 'http://localhost:5173',
            'access-control-request-method' => 'POST',
            'access-control-request-headers' => 'authorization,content-type,accept',
        ]);
        $this->assert('H.11 CORS Preflight: OPTIONS /api/assets (POST) dijawab HTTP 204 & Access-Control-Allow-Origin: *', 
            $resOptPost->getStatusCode() === 204 && $resOptPost->headers->get('access-control-allow-origin') === '*'
        );

        // H.12 Preflight PUT/PATCH ke /api/assets/{id}
        $resOptPut = $this->callApi('OPTIONS', "/api/assets/{$photoTargetAsset->id}", [], null, [], [
            'origin' => 'http://localhost:5173',
            'access-control-request-method' => 'PUT',
            'access-control-request-headers' => 'authorization,content-type,accept',
        ]);
        $this->assert('H.12 CORS Preflight: OPTIONS /api/assets/{id} (PUT/PATCH) dijawab HTTP 204', 
            $resOptPut->getStatusCode() === 204
        );

        // H.13 Preflight DELETE ke /api/assets/{id}
        $resOptDel = $this->callApi('OPTIONS', "/api/assets/{$photoTargetAsset->id}", [], null, [], [
            'origin' => 'http://localhost:5173',
            'access-control-request-method' => 'DELETE',
            'access-control-request-headers' => 'authorization,accept',
        ]);
        $this->assert('H.13 CORS Preflight: OPTIONS /api/assets/{id} (DELETE) dijawab HTTP 204', 
            $resOptDel->getStatusCode() === 204
        );

        // ---------------------------------------------------------------------
        // 6. VALIDASI BATAS INPUT & EDGE CASES
        // ---------------------------------------------------------------------
        // H.14 Penolakan status kondisi aset di luar enum
        $resInvalidStatus = $this->callApi('POST', '/api/assets', [
            'asset_code' => 'HO-STATUS-ERR',
            'name' => 'Aset Status Salah',
            'category_id' => $cat->id,
            'location_id' => $loc->id,
            'status' => 'hancur_lebur',
        ], $token);
        $this->assert('H.14 Validasi Input: Penolakan nilai status kondisi di luar enum menghasilkan HTTP 422', 
            $resInvalidStatus->getStatusCode() === 422
        );

        // H.15 Penolakan tanggal pengadaan masa depan
        $resFutureDate = $this->callApi('POST', '/api/assets', [
            'asset_code' => 'HO-DATE-ERR',
            'name' => 'Aset Tanggal Masa Depan',
            'category_id' => $cat->id,
            'location_id' => $loc->id,
            'status' => 'baik',
            'procurement_date' => '2099-12-31',
        ], $token);
        $this->assert('H.15 Validasi Input: Penolakan tanggal pengadaan masa depan (before_or_equal:today) menghasilkan HTTP 422', 
            $resFutureDate->getStatusCode() === 422
        );

        // H.16 Penolakan foreign key relasi tidak ada
        $resInvalidFk = $this->callApi('POST', '/api/assets', [
            'asset_code' => 'HO-FK-ERR',
            'name' => 'Aset FK Salah',
            'category_id' => 999999,
            'location_id' => 999999,
            'status' => 'baik',
        ], $token);
        $this->assert('H.16 Validasi Input: Penolakan relasi category_id dan location_id non-eksisten menghasilkan HTTP 422', 
            $resInvalidFk->getStatusCode() === 422
        );

        // H.17 Penolakan string melebihi batas (nama > 150 atau asset_code > 50)
        $resMaxLen = $this->callApi('POST', '/api/assets', [
            'asset_code' => str_repeat('A', 55),
            'name' => str_repeat('B', 160),
            'category_id' => $cat->id,
            'location_id' => $loc->id,
            'status' => 'baik',
        ], $token);
        $this->assert('H.17 Validasi Input: Penolakan panjang kode aset > 50 dan nama > 150 menghasilkan HTTP 422', 
            $resMaxLen->getStatusCode() === 422
        );

        // H.18 Penolakan catatan notes melebihi batas 1000 karakter
        $resMaxNotes = $this->callApi('POST', '/api/assets', [
            'asset_code' => 'HO-NOTES-ERR',
            'name' => 'Aset Notes Panjang',
            'category_id' => $cat->id,
            'location_id' => $loc->id,
            'status' => 'baik',
            'notes' => str_repeat('X', 1005),
        ], $token);
        $this->assert('H.18 Validasi Input: Penolakan catatan notes melebihi 1000 karakter menghasilkan HTTP 422', 
            $resMaxNotes->getStatusCode() === 422
        );

        // H.19 Penolakan upload file bukan ekstensi gambar
        $fileScript = UploadedFile::fake()->create('malicious.sh', 100, 'application/x-sh');
        $resBadExt = $this->callApi('POST', "/api/assets/{$photoTargetAsset->id}/photos", [], $token, ['photo' => $fileScript]);
        $this->assert('H.19 Validasi Input: Penolakan berkas upload bukan format gambar menghasilkan HTTP 422', 
            $resBadExt->getStatusCode() === 422
        );
    }
}
