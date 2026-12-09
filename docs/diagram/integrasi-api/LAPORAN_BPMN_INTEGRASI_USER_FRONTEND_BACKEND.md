# LAPORAN BPMN INTEGRASI USER, FRONTEND, DAN BACKEND
## Sistem Informasi Inventaris Aset Kantor Operasional (HO)

**Project:** `inventaris-aset-ho`  
**Direktori Keluaran:** `docs/diagram/integrasi-api/`  
**Stack Aktual:** React 19 SPA (`frontend/`) + Laravel REST API (`backend/`) + MySQL & Local Public Storage  
**Tanggal Penyusunan:** 7 Desember 2026  
**Mode Pengerjaan:** **READ-ONLY** terhadap seluruh source code frontend, source code backend, database, migration, `.env`, dan dokumentasi lama.

---

## 1. Tujuan Pembuatan BPMN Integrasi

Pembuatan lima diagram BPMN 2.0 ini bertujuan memetakan alur proses bisnis sistem **Inventaris Aset Kantor Operasional (HO)** secara menyeluruh (*end-to-end*), bukan secara terpisah antara sisi antarmuka dan sisi server. Setiap diagram memperlihatkan rantai interaksi utuh:

> **USER (Admin IT / Pengguna Umum) → FRONTEND REACT SPA → BACKEND LARAVEL REST API → DATABASE MYSQL / FILE STORAGE → HTTP RESPONSE → FRONTEND REACT SPA → USER**

Seluruh elemen pada kelima diagram—mulai dari rute React, nama service API, endpoint, HTTP method, middleware, Form Request, Controller, Eloquent Model, API Resource, tabel database, hingga kode status HTTP—disusun murni berdasarkan hasil audit *read-only* atas source code aktual project.

---

## 2. Daftar Berkas Diagram yang Dihasilkan

| No | Nama Diagram | Berkas Utama (PNG) | Berkas Vektor (SVG) | Cakupan Proses |
|---|---|---|---|---|
| 1 | Diagram 01 | [BPMN_INTEGRASI_01_AUTHENTICATION.png](file:///c:/laragon/www/inventory-aset-ho/docs/diagram/integrasi-api/BPMN_INTEGRASI_01_AUTHENTICATION.png) | [BPMN_INTEGRASI_01_AUTHENTICATION.svg](file:///c:/laragon/www/inventory-aset-ho/docs/diagram/integrasi-api/BPMN_INTEGRASI_01_AUTHENTICATION.svg) | Login Admin IT (`POST /api/auth/login`), verifikasi sesi & profil (`GET /api/auth/me`), logout (`POST /api/auth/logout`), serta pemisahan link publik `/scan`. |
| 2 | Diagram 02 | [BPMN_INTEGRASI_02_DASHBOARD.png](file:///c:/laragon/www/inventory-aset-ho/docs/diagram/integrasi-api/BPMN_INTEGRASI_02_DASHBOARD.png) | [BPMN_INTEGRASI_02_DASHBOARD.svg](file:///c:/laragon/www/inventory-aset-ho/docs/diagram/integrasi-api/BPMN_INTEGRASI_02_DASHBOARD.svg) | Pemuatan Dashboard Admin, agregasi statistik/grafik *client-side* via `GET /api/assets`, polling 5 aset terbaru via `GET /api/assets/{id}`, dan gap endpoint dashboard/histori global. |
| 3 | Diagram 03 | [BPMN_INTEGRASI_03_MASTER_DATA.png](file:///c:/laragon/www/inventory-aset-ho/docs/diagram/integrasi-api/BPMN_INTEGRASI_03_MASTER_DATA.png) | [BPMN_INTEGRASI_03_MASTER_DATA.svg](file:///c:/laragon/www/inventory-aset-ho/docs/diagram/integrasi-api/BPMN_INTEGRASI_03_MASTER_DATA.svg) | Pengelolaan Master Data Kategori, Lokasi, dan PIC/Person (`GET`, `POST`, `PUT/PATCH`, `DELETE`), konflik FK `409 Conflict`, serta gap halaman `Persons` di frontend. |
| 4 | Diagram 04 | [BPMN_INTEGRASI_04_PENGELOLAAN_ASET.png](file:///c:/laragon/www/inventory-aset-ho/docs/diagram/integrasi-api/BPMN_INTEGRASI_04_PENGELOLAAN_ASET.png) | [BPMN_INTEGRASI_04_PENGELOLAAN_ASET.svg](file:///c:/laragon/www/inventory-aset-ho/docs/diagram/integrasi-api/BPMN_INTEGRASI_04_PENGELOLAAN_ASET.svg) | Daftar & filter aset, tambah/edit aset (auto-create lokasi/PIC & audit trail), detail & histori aset, soft delete aset, serta upload/primary/hapus foto aset dengan `lockForUpdate()`. |
| 5 | Diagram 05 | [BPMN_INTEGRASI_05_PUBLIC_QR_SCAN.png](file:///c:/laragon/www/inventory-aset-ho/docs/diagram/integrasi-api/BPMN_INTEGRASI_05_PUBLIC_QR_SCAN.png) | [BPMN_INTEGRASI_05_PUBLIC_QR_SCAN.svg](file:///c:/laragon/www/inventory-aset-ho/docs/diagram/integrasi-api/BPMN_INTEGRASI_05_PUBLIC_QR_SCAN.svg) | Pemindaian QR publik tanpa login (`GET /api/public/scan/{qr_token}`), validasi UUID v4, rate limiter `throttle:60,1`, allowlist 14 atribut spesifikasi, serta kontrasnya dengan alur Admin Scan. |

---

## 3. Struktur Pool, Lane, dan Aturan Penghubung BPMN 2.0

Kelima diagram menggunakan standar struktur tiga Pool yang konsisten:

1. **POOL 1 — USER** (`Lane: Admin IT / Pengguna Umum`)
   - Merepresentasikan aktivitas pengguna pada browser atau kamera ponsel (membuka halaman, mengisi form, memilih menu, memindai QR, melihat hasil atau error).
   - Memisahkan secara tegas peran **Admin IT** (terautentikasi Sanctum) dengan **Pengguna Umum / Guest** (hanya akses `/scan` dan `/scan/{qrToken}` tanpa login).
2. **POOL 2 — FRONTEND REACT SPA** (`Lane: Frontend React SPA`)
   - Merepresentasikan perilaku komponen halaman React (`LoginPage`, `DashboardPage`, `CategoriesPage`, `LocationsPage`, `AssetsPage`, `AssetFormPage`, `AssetDetailPage`, `AdminScanPage`, `UserScanPage`, `UserAssetDetailPage`), `AuthContext`, `ProtectedRoute`, `assetHelpers.js`, instance Axios `api.js`, serta service API (`authService`, `categoryService`, `locationService`, `personService`, `assetService`).
3. **POOL 3 — BACKEND LARAVEL REST API** (3 Lane Internal):
   - **Lane 1 — API Request Handling:** Menerima HTTP Request dari Frontend, mencocokkan route dan endpoint pada `backend/routes/api.php`, menjalankan middleware (`auth:sanctum`, `EnsureAccountIsActive`, rate limiter `throttle:5,1` atau `throttle:60,1`), serta menjalankan validasi request melalui Form Request (`LoginRequest`, `Store*/Update*Request`, `UploadAssetPhotoRequest`) maupun validasi format token UUID v4.
   - **Lane 2 — Controller & Business Logic:** Menjalankan Controller (`AuthController`, `CategoryController`, `LocationController`, `PersonController`, `AssetController`, `AssetPhotoController`, `PublicAssetScanController`), memproses aturan bisnis (verifikasi hash & status aktif, penerbitan token Sanctum, transaksi `DB::transaction()`, penguncian `lockForUpdate()`, auto-UUID `qr_token`, pencatatan `AssetHistory`, soft delete, pengecekan FK `409 Conflict`), menggunakan Eloquent Model & relasinya, menyusun API Resource (`AssetResource`, `PublicAssetScanResource`, dll.), serta menghasilkan HTTP Response (`200`, `201`, `401`, `403`, `404`, `409`, `422`, `429`) ke Frontend.
   - **Lane 3 — Data Access:** Mengakses database MySQL, mengambil dan menyimpan data, memproses relasi database (*eager loading* dan *FK constraint*), serta mengakses file storage (`backend/storage/app/public/asset-photos`) jika diperlukan. Database MySQL dan File Storage ditampilkan sebagai **Data Store** yang terhubung dengan aktivitas pada Lane 3 melalui **Data Association** (bukan sebagai lane tambahan).

**Aturan Konektor:**
- **Sequence Flow (garis solid):** Hanya menghubungkan aktivitas di dalam satu Pool yang sama.
- **Message Flow (garis putus-putus biru/hijau/merah):** Menghubungkan komunikasi lintas Pool (User ↔ Frontend dan Frontend ↔ Backend).
- **Data Association (garis titik-titik):** Menghubungkan aktivitas pada Lane 3 (*Data Access*) dengan Data Store MySQL dan File Storage.
- **Exclusive Gateway (`X`):** Percabangan eksklusif untuk kondisi sukses vs gagal (`200/201` vs `401/403/404/409/422/429`).

---

## 4. Rincian Audit & Penjelasan Setiap Diagram

### 4.1 Diagram 01 — Authentication Admin IT (`BPMN_INTEGRASI_01_AUTHENTICATION.png`)

- **Aktivitas User / Admin IT:**
  1. Membuka aplikasi (`/`), lalu memilih/membuka halaman login (`/login`) atau melalui redirect `ProtectedRoute`. (Alternatif: menekan tombol publik **Scan QR Code** menuju `/scan` tanpa login).
  2. Mengisi email dan password (serta opsi *Ingat saya*), lalu menekan tombol **Masuk sebagai Admin** (Login).
  3. Menunggu hasil autentikasi (`isSubmitting`); jika gagal, melihat pesan kesalahan dan mengulangi input login.
  4. Jika berhasil, Admin masuk ke Dashboard (`/admin`), dapat membuka/memuat ulang rute `/admin/*` dengan profil tampil di `Header.jsx`, serta melakukan **Logout** lewat `Sidebar.jsx` dan `LogoutModal.jsx`.
- **Proses Frontend (`LoginPage.jsx`, `AuthContext.jsx`, `AdminLayout.jsx`, `authService.js`, `api.js`):**
  - `ProtectedRoute` dan `LoginPage.jsx` menerima aktivitas login dan menampilkan form login.
  - Validasi lokal di `LoginPage.jsx` memastikan `email` dan `password` tidak kosong; jika kosong langsung menampilkan `fieldErrors` tanpa memanggil API.
  - Memanggil `AuthContext.login()` → `authService.login(credentials)` (`api.js`) → mengirim `POST /api/auth/login`.
  - Menerima HTTP Response dan memeriksa statusnya: jika `200 OK`, `saveStoredToken(access_token, rememberMe)` menyimpan token dengan kunci `auth_token_inventaris` ke `localStorage` (`rememberMe = true`) atau `sessionStorage` (`rememberMe = false`), mengatur state `user` & `token` di `AuthContext`, dan mengarahkan Admin ke `/admin`. Jika gagal (`422`, `401`, `403`, `429`), menampilkan pesan kesalahan sesuai response Backend.
  - Pada pemuatan awal/reload, `AuthContext.checkAuth()` menyisipkan header `Authorization: Bearer <token>` via request interceptor `api.js` dan memanggil `authService.getProfile()` → `GET /api/auth/me`. Jika interceptor menerima `401`, token dihapus dan event `auth:unauthorized` mengarahkan ulang ke `/login`.
  - Saat logout, `AuthContext.logout()` memanggil `authService.logout()` → `POST /api/auth/logout`, lalu di blok `finally` selalu menjalankan `clearStoredToken()` dan navigasi ke `/login` dengan banner sukses.
- **Proses Backend (`routes/api.php`, `AuthController.php`, `LoginRequest.php`, `EnsureAccountIsActive.php`):**
  - **Lane 1 (API Request Handling):** Mencocokkan route `POST /api/auth/login`, menjalankan middleware `throttle:5,1` (maks 5 percobaan/menit → `429` jika terlampaui), dan memvalidasi payload melalui `LoginRequest` (`email` required/email, `password` required/string → `422` jika gagal). Untuk `/me` dan `/logout`, menjalankan `['auth:sanctum', EnsureAccountIsActive::class]` (`401`/`403` jika token invalid atau akun nonaktif).
  - **Lane 2 (Controller & Business Logic):** Menjalankan `AuthController@login`, mengambil data user dari Lane 3, memverifikasi password via `Hash::check()` (`401` jika tidak cocok), memeriksa `$user->is_active` (`403` jika nonaktif), membuat token Sanctum `$user->createToken('admin-it-token', ['*'], now()->addHours(8))`, dan menyusun JSON response `200 OK` (`access_token`, `token_type: Bearer`, `expires_at`, `user`).
  - **Lane 3 (Data Access):** Mengambil data Admin dari Data Store `MySQL: users` (`SELECT WHERE email = ?`) dan mengembalikannya ke controller, serta menyimpan token ke Data Store `MySQL: personal_access_tokens` (atau mencabut token saat logout).
- **HTTP Response:**
  - Sukses: `200 OK` (login mengembalikan `access_token`, `token_type: Bearer`, `expires_at`, `user`; `/me` mengembalikan `user`; `/logout` mengembalikan pesan sukses).
  - Gagal: `422 Unprocessable Entity` (validasi payload), `401 Unauthorized` (kredensial salah atau token tidak valid), `403 Forbidden` (akun nonaktif), `429 Too Many Requests` (rate limit > 5/menit).
- **Tabel Database:** `users`, `personal_access_tokens`.

---

### 4.2 Diagram 02 — Dashboard (`BPMN_INTEGRASI_02_DASHBOARD.png`)

- **Aktivitas User (Admin IT):**
  1. Membuka `/admin` (`DashboardPage.jsx`).
  2. Melihat 4 kartu statistik (`Total Aset`, `Kondisi Baik`, `Perlu Perawatan`, `Rusak`), grafik batang ringkasan aset 6 bulan terakhir, dan grafik donat kondisi fisik aset.
  3. Mengklik segmen grafik donat atau item legenda untuk menyaring tabel **Daftar Aset: Kondisi ...** (maks 5 baris) atau menekan `Lihat semua →` menuju `/admin/assets?kondisi=...`.
  4. Melihat daftar **Aktivitas Terbaru** (maks 5 item) dan menekan **Lihat detail** untuk membaca kotak **Detail perubahan**.
- **Proses Frontend (`DashboardPage.jsx`, `assetService.js`, `assetHelpers.js`):**
  - Tidak ada endpoint dashboard khusus; fungsi `loadDashboardOverview()` melakukan *loop* paginasi berurutan `assetService.getAssets({ page: p, per_page: 100 })` (`GET /api/assets`) hingga `last_page`.
  - Seluruh 4 kartu statistik, pengelompokan status (`Baik` = `baik`+`disimpan`, `Perlu Perawatan` = `maintenance`+`rusak_ringan`, `Rusak` = `rusak_berat`), grafik batang 6 bulan (`buildSixMonthCounts`), persentase donat, dan filter tabel kondisi dihitung **secara *client-side* dengan `useMemo()`**.
  - Untuk **Aktivitas Terbaru**, frontend mengambil maksimal 5 aset teratas (`collected.slice(0, 5)`), lalu memanggil `assetService.getAsset(item.id)` (`GET /api/assets/{id}`) secara berurutan untuk mengekstrak `recent_histories`, menggabungkannya dengan riwayat scan lokal dari `localStorage` (`getScanHistory()`), mengurutkan terbaru, dan mengambil 5 entri teratas.
  - Interaksi klik kondisi donat dan klik **Lihat detail** aktivitas hanya mengubah state lokal React (`selectedCondition`, `selectedActivityId`) tanpa memanggil API baru.
- **Proses Backend (`AssetController.php`, `AssetResource.php`, `AssetHistoryResource.php`):**
  - `GET /api/assets` (`auth:sanctum`, `EnsureAccountIsActive`) → `AssetController@index` mengembalikan daftar aset terpaginasi (`per_page` maks 100, urut `id DESC`) beserta relasi `category`, `location`, `person`, foto utama, dan `photos_count`.
  - `GET /api/assets/{id}` (`auth:sanctum`, `EnsureAccountIsActive`) → `AssetController@show` memuat detail aset beserta 5 entri `histories` terbaru (`latest()->limit(5)`) dan relasi `user`.
- **HTTP Response:**
  - Sukses: `200 OK` (`AssetResource::collection` + `meta`, dan `AssetResource` + `recent_histories`).
  - Gagal: `401 Unauthorized`, `403 Forbidden`, `404 Not Found` (pada `GET /api/assets/{id}`).
- **Tabel Database:** `assets`, `categories`, `locations`, `persons`, `asset_photos`, `asset_histories`, `users`.

---

### 4.3 Diagram 03 — Master Data (`BPMN_INTEGRASI_03_MASTER_DATA.png`)

- **Aktivitas User (Admin IT):**
  1. Membuka `/admin/categories` (`CategoriesPage.jsx`), `/admin/locations` (`LocationsPage.jsx`), atau mengakses dropdown/auto-create PIC & Lokasi dari `AssetFormPage.jsx`.
  2. Melihat daftar paginasi (`per_page: 10`), mengetik kata kunci pencarian, dan berpindah halaman.
  3. Membuka modal **Tambah** atau **Edit**, mengisi form, dan menyimpan.
  4. Menekan **Hapus** lalu mengonfirmasi pada modal hapus.
- **Proses Frontend (`CategoriesPage.jsx`, `LocationsPage.jsx`, `AssetFormPage.jsx`, `categoryService.js`, `locationService.js`, `personService.js`):**
  - Memanggil `getCategories` / `getLocations` / `getPersons` (`GET /api/categories`, `/locations`, `/persons`) atau `getAllOptions()` (`?all=true`).
  - Pada form Tambah/Edit, melakukan validasi lokal dasar (wajib isi, batas karakter; khusus kode kategori dinormalisasi `.toUpperCase()`), lalu memanggil `create*` (`POST`) atau `update*` (`PUT`).
  - Menangani error `422` (menampilkan error per field seperti duplikat kode/nama), `404`, dan khususnya **`409 Conflict`** saat penghapusan ditolak karena masih direlasikan oleh aset.
- **Proses Backend (`CategoryController.php`, `LocationController.php`, `PersonController.php`, Form Requests, Resources):**
  - Semua endpoint terproteksi `['auth:sanctum', EnsureAccountIsActive::class]`.
  - `index()`: pencarian `LIKE`, filter opsional (`building_floor` pada lokasi; `department` & `is_active` pada person), `withCount('assets')`, mode `all=true` atau paginasi.
  - `store()` & `update()`: validasi via `Store*/Update*Request` (misal `StoreCategoryRequest` melakukan uppercase `code` & cek unik `name`/`code`; `StorePersonRequest` cek unik `nip`).
  - `destroy($id)`: memeriksa keberadaan data (`404` jika tidak ada), lalu memeriksa `$model->assets()->exists()` serta menangkap `QueryException` kode MySQL `1451` (*foreign key constraint `RESTRICT`*). Jika masih dipakai aset, mengembalikan **`409 Conflict`**. Khusus `PersonController` menyarankan menonaktifkan `is_active = false`.
- **HTTP Response:**
  - Sukses: `200 OK` (index/show/update/destroy), `201 Created` (store).
  - Gagal: `401`, `403`, `404 Not Found`, `409 Conflict`, `422 Unprocessable Entity`.
- **Tabel Database:** `categories`, `locations`, `persons`, `assets` (pengecekan FK).

---

### 4.4 Diagram 04 — Pengelolaan Data Aset (`BPMN_INTEGRASI_04_PENGELOLAAN_ASET.png`)

- **Aktivitas User (Admin IT):**
  1. Membuka menu **Data Aset** (`/admin/assets`), melihat tabel aset, mencari berdasarkan nama/kode, menyaring berdasarkan kategori dan kondisi (`Baik`, `Perlu Perawatan`, `Rusak`), atau mengekspor CSV/PDF.
  2. Menambah atau mengedit aset melalui `AssetFormPage.jsx` (termasuk memilih file foto).
  3. Melihat detail aset pada `AssetDetailPage.jsx` (informasi lengkap, galeri foto, QR Code label, cetak/unduh QR).
  4. Menghapus aset dengan modal konfirmasi.
  5. Mengelola foto pada `AssetDetailPage.jsx` (unggah foto baru, tetapkan foto utama, hapus foto).
- **Proses Frontend (`AssetsPage.jsx`, `AssetFormPage.jsx`, `AssetDetailPage.jsx`, `assetService.js`):**
  - **List & Filter:** Memanggil `GET /api/assets` dan `GET /api/categories?all=true`. Karena kondisi UI `"Baik"` memetakan dua status backend (`baik`, `disimpan`) dan `"Perlu Perawatan"` memetakan dua status (`maintenance`, `rusak_ringan`), frontend melakukan *parallel GET* per status lalu menggabungkan hasilnya di browser. Ekspor CSV (Excel) dan PDF (`jsPDF`) dilakukan seluruhnya di client.
  - **Tambah/Edit:** Sebelum mengirim `POST /api/assets` atau `PUT /api/assets/{id}`, `AssetFormPage.jsx` memeriksa nama lokasi & PIC; jika belum ada di daftar master, frontend otomatis memanggil `POST /api/locations` dan `POST /api/persons`. Jika backend mengembalikan `422` karena `asset_code` duplikat saat tambah aset, frontend menaikkan saran kode otomatis (`incrementAssetCode`). Jika ada file foto dipilih, frontend melanjutkan unggah berurutan via `POST /api/assets/{id}/photos` (`FormData`).
  - **Detail & Foto:** Memanggil `GET /api/assets/{id}`, serta untuk foto memanggil `POST /api/assets/{id}/photos`, `PATCH /api/assets/{id}/photos/{photoId}/primary`, dan `DELETE /api/assets/{id}/photos/{photoId}`.
  - **Hapus:** Memanggil `DELETE /api/assets/{id}`.
- **Proses Backend (`AssetController.php`, `AssetPhotoController.php`, `Asset.php`, Form Requests, Resources):**
  - Seluruh route `/api/assets*` terproteksi `['auth:sanctum', EnsureAccountIsActive::class]`.
  - **Store/Update:** Validasi lewat `StoreAssetRequest` / `UpdateAssetRequest` (cek `asset_code` unik, `exists:categories,id`, `exists:locations,id`, `nullable|exists:persons,id`, `status` enum, `procurement_date <= today`). Di dalam `DB::transaction()`, `Asset::booted()` otomatis membangkitkan UUID `qr_token` saat create, lalu mencatat audit trail ke `asset_histories` (`created`, `relocated`, `assigned`, `unassigned`, `status_changed`, `updated`).
  - **Detail & Histori:** `AssetController@show` memuat relasi + 5 `recent_histories`; `AssetController@histories` menyediakan `GET /api/assets/{id}/histories` terpaginasi.
  - **Delete:** `AssetController@destroy` membungkus pencatatan `AssetHistory` (`action: 'deleted'`) dan `$asset->delete()` (**Soft Delete**, mengisi `deleted_at`) di dalam `DB::transaction()` agar integritas FK `RESTRICT` pada `asset_histories.asset_id` tetap terjaga.
  - **Pengelolaan Foto:** `UploadAssetPhotoRequest` memvalidasi file gambar (`jpeg, jpg, png, webp`, maks 5 MB). `AssetPhotoController` menyimpan berkas ke `storage/app/public/asset-photos`, mengunci baris aset via `Asset::lockForUpdate()` di dalam `DB::transaction()` untuk mencegah *race condition* `is_primary`, mencatat histori (`photo_added`, `photo_primary_changed`, `photo_deleted`), mempromosikan foto tertua jika foto utama dihapus, membersihkan file jika transaksi gagal, dan menghapus berkas fisik pasca-commit.
- **HTTP Response:**
  - Sukses: `200 OK` (index, show, update, destroy, histories, photo index/destroy/setPrimary), `201 Created` (store asset & store photo).
  - Gagal: `401`, `403`, `404 Not Found` (`findOrFail`), `422 Unprocessable Entity` (validasi payload/file).
- **Tabel Database & Storage:** `assets`, `categories`, `locations`, `persons`, `asset_photos`, `asset_histories`, `users`, serta direktori `backend/storage/app/public/asset-photos`.

---

### 4.5 Diagram 05 — Public QR Scan (`BPMN_INTEGRASI_05_PUBLIC_QR_SCAN.png`)

- **Aktivitas User (Pengguna Umum vs Admin IT):**
  1. **Pengguna Umum (Tanpa Login):** Memindai QR Code pada aset via kamera ponsel di halaman `/scan` (`UserScanPage.jsx`) atau langsung membuka tautan `/scan/{qr_token}` (`UserAssetDetailPage.jsx`). Jika aset ditemukan, hanya melihat informasi publik aset (*read-only*). Jika gagal, melihat pesan *"Aset tidak ditemukan"* dan opsi Scan Lagi / Kembali ke Login.
  2. **Admin IT (Sudah Login):** Membuka `/admin/scan` (`AdminScanPage.jsx`) dengan dua tab: **Kamera Scan** (memindai QR, melihat hasil + tombol `Lihat Detail`, `Edit Aset`, `Cetak QR`, `Download`, serta tabel `Riwayat Scan Terbaru`) dan **Kumpulan QR Aset** (mencari dan mencetak/mengunduh stiker QR).
- **Proses Frontend (`UserScanPage.jsx`, `UserAssetDetailPage.jsx`, `AdminScanPage.jsx`, `assetService.js`, `api.js`, `assetHelpers.js`):**
  - `Html5Qrcode` membaca teks QR → `extractQrToken()` mengekstrak UUID v4 dari URL/teks.
  - Memanggil `assetService.scanPublicQr(qrToken)` → `GET /api/public/scan/{qr_token}`. Request interceptor pada `api.js` mendeteksi prefix `/public/` dan **secara eksplisit tidak menyisipkan header `Authorization: Bearer`**.
  - Pada mode **Pengguna Umum**, `UserAssetDetailPage.jsx` langsung menampilkan respons publik tersebut.
  - Pada mode **Admin IT**, setelah `GET /api/public/scan/{qr_token}` mengembalikan `200 OK`, `AdminScanPage.jsx` melakukan pemanggilan kedua ke `GET /api/assets?search={asset_code}&per_page=10` **dengan Bearer Token** untuk memperoleh `id` internal dan `qr_token`, lalu mencatat riwayat scan **hanya ke `localStorage` (`bkl_riwayat_scan`, maks 10 entri)**.
  - Tab **Kumpulan QR Aset** memanggil `GET /api/assets?page=p&per_page=100` (dengan Bearer Token), lalu membuat gambar QR (`QRCodeSVG`), ekspor PNG (`Canvas`), dan cetak stiker (`PrintQrLabel` + `window.print()`) seluruhnya di sisi client.
- **Proses Backend (`routes/api.php`, `PublicAssetScanController.php`, `PublicAssetScanResource.php`):**
  - Route `GET /api/public/scan/{qr_token}` **TIDAK memakai middleware `auth:sanctum` maupun `EnsureAccountIsActive`**; hanya memakai `throttle:60,1` (maks 60 permintaan/menit).
  - `PublicAssetScanController@show($qr_token)` melakukan validasi cepat regex UUID v4 (`8-4-4-4-12` hex) sebelum menyentuh database; jika format tidak valid langsung mengembalikan `404` seragam (mencegah enumerasi & query DB sia-sia).
  - Query `Asset::with(['category:id,name', 'location:id,name,building_floor', 'person:id,name,department', 'photos'])->where('qr_token', $qr_token)->first()` otomatis mengecualikan aset berstatus *soft-deleted* (`deleted_at IS NULL`).
  - `PublicAssetScanResource` menerapkan **allowlist ketat 14 kunci spesifikasi** (`processor`, `operating_system`, `ram`, `storage`, `graphics`, `display`, `performance`, `color`, `brand`, `model`, `dimensions`, `power_consumption`, `connectivity`, `material`) dan menyembunyikan `id`, `qr_token`, `serial_number`, `price`, `notes`, data audit `user`, serta timestamp.
- **HTTP Response:**
  - Sukses: `200 OK` (`PublicAssetScanResource`).
  - Gagal: `404 Not Found` (format UUID salah, token tidak ada, atau aset *soft-deleted*), `429 Too Many Requests` (rate limit > 60/menit).
- **Tabel Database:** `assets`, `categories`, `locations`, `persons`, `asset_photos`.

---

## 5. Matriks Endpoint, Middleware, Controller, dan Database

| Modul | Endpoint & Method | Middleware | Controller & Form Request | Tabel Database & Storage | HTTP Response |
|---|---|---|---|---|---|
| **Auth** | `POST /api/auth/login` | `throttle:5,1` | `AuthController@login` (`LoginRequest`) | `users`, `personal_access_tokens` | `200`, `401`, `403`, `422`, `429` |
| **Auth** | `GET /api/auth/me` | `auth:sanctum`, `EnsureAccountIsActive` | `AuthController@me` | `users`, `personal_access_tokens` | `200`, `401`, `403` |
| **Auth** | `POST /api/auth/logout` | `auth:sanctum`, `EnsureAccountIsActive` | `AuthController@logout` | `personal_access_tokens` | `200`, `401`, `403` |
| **Master Kategori** | `GET/POST/PUT/PATCH/DELETE /api/categories` (`/{id}`) | `auth:sanctum`, `EnsureAccountIsActive` | `CategoryController` (`Store/UpdateCategoryRequest`) | `categories`, `assets` (FK check) | `200`, `201`, `401`, `403`, `404`, `409`, `422` |
| **Master Lokasi** | `GET/POST/PUT/PATCH/DELETE /api/locations` (`/{id}`) | `auth:sanctum`, `EnsureAccountIsActive` | `LocationController` (`Store/UpdateLocationRequest`) | `locations`, `assets` (FK check) | `200`, `201`, `401`, `403`, `404`, `409`, `422` |
| **Master PIC** | `GET/POST/PUT/PATCH/DELETE /api/persons` (`/{id}`) | `auth:sanctum`, `EnsureAccountIsActive` | `PersonController` (`Store/UpdatePersonRequest`) | `persons`, `assets` (FK check) | `200`, `201`, `401`, `403`, `404`, `409`, `422` |
| **Aset CRUD** | `GET/POST /api/assets`, `GET/PUT/PATCH/DELETE /api/assets/{id}` | `auth:sanctum`, `EnsureAccountIsActive` | `AssetController` (`Store/UpdateAssetRequest`) | `assets`, `categories`, `locations`, `persons`, `asset_photos`, `asset_histories`, `users` | `200`, `201`, `401`, `403`, `404`, `422` |
| **Histori Aset** | `GET /api/assets/{id}/histories` | `auth:sanctum`, `EnsureAccountIsActive` | `AssetController@histories` | `assets`, `asset_histories`, `users` | `200`, `401`, `403`, `404` |
| **Foto Aset** | `GET/POST /api/assets/{id}/photos`, `DELETE /photos/{photoId}`, `PATCH .../primary` | `auth:sanctum`, `EnsureAccountIsActive` | `AssetPhotoController` (`UploadAssetPhotoRequest`) | `assets`, `asset_photos`, `asset_histories`, `storage/app/public/asset-photos` | `200`, `201`, `401`, `403`, `404`, `422` |
| **Public QR Scan** | `GET /api/public/scan/{qr_token}` | `throttle:60,1` *(Tanpa Sanctum)* | `PublicAssetScanController@show` | `assets`, `categories`, `locations`, `persons`, `asset_photos` | `200`, `404`, `429` |

*(Catatan tabel pendukung framework Laravel pada migrasi: `cache`, `jobs`, `password_reset_tokens`, dan `sessions` tersedia di skema basis data, namun alur REST API SPA berjalan secara stateless menggunakan Sanctum `personal_access_tokens`.)*

---

## 6. Gap Integrasi dan Temuan Teknis (Berdasarkan Audit Source Code Aktual)

Seluruh temuan berikut **tidak diubah** pada program dan dicatat secara objektif dalam laporan serta ditandai pada diagram dengan kotak **GAP INTEGRASI BACKEND**:

1. **Gap pada Modul Autentikasi (Diagram 01):**
   - `LoginPage.jsx` menyediakan tombol *"Lupa password?"*, namun backend belum memiliki endpoint reset password. Tombol tersebut hanya membuka dialog statis yang mengarahkan Admin untuk menghubungi Administrator IT.
2. **Gap pada Modul Dashboard (Diagram 02):**
   - **Belum ada endpoint statistik dashboard (`/api/dashboard` atau `/api/dashboard/stats`):** Empat kartu statistik, grafik batang 6 bulan, grafik donat kondisi fisik, dan tabel ringkasan kondisi dihitung seluruhnya di browser (`DashboardPage.jsx`) dengan menarik semua halaman `GET /api/assets?per_page=100`.
   - **Belum ada endpoint global histori aktivitas (`/api/histories` atau `/api/histories/{id}`):** Backend hanya menyediakan histori per aset (`/api/assets/{id}/histories` dan 5 `recent_histories` di dalam `GET /api/assets/{id}`). Karena itu frontend melakukan pemanggilan `GET /api/assets/{id}` untuk maksimal 5 aset terbaru, dan tombol *"Lihat detail"* pada aktivitas hanya membaca state lokal.
   - **Aktivitas scan pada Dashboard tidak tersimpan di DB:** Aktivitas bertipe `scanned` diambil dari `localStorage` browser (`bkl_riwayat_scan`).
3. **Gap pada Modul Master Data (Diagram 03):**
   - **Belum ada halaman manajemen PIC di Frontend (`frontend/src/`):** Backend `PersonController` sudah mendukung CRUD penuh (`/api/persons`), tetapi `frontend/src/App.jsx` belum memiliki rute `/admin/persons` dan `personService.js` baru memiliki `getPersons`, `getAllOptions`, dan `createPerson` (belum ada `updatePerson` dan `deletePerson`).
   - **Navigasi Sidebar belum menampilkan menu Kategori & Lokasi:** Rute `/admin/categories` dan `/admin/locations` sudah terdaftar di `App.jsx`, tetapi `Sidebar.jsx` baru menampilkan menu `Dashboard`, `Data Aset`, dan `Scan QR`.
4. **Gap pada Modul Pengelolaan Aset (Diagram 04):**
   - Backend (`AssetController@histories`) dan `assetService.getAssetHistories()` sudah menyediakan endpoint `GET /api/assets/{id}/histories`, tetapi halaman `AssetDetailPage.jsx` belum menampilkan komponen daftar/timeline riwayat mutasi aset tersebut.
5. **Gap pada Modul Scan QR Code (Diagram 05):**
   - **Belum ada endpoint scan khusus Admin (`/api/assets/scan/{qr_token}`):** `AdminScanPage.jsx` memanggil endpoint publik `GET /api/public/scan/{qr_token}` (tanpa Bearer Token), lalu melakukan query kedua ke `GET /api/assets?search={asset_code}` (dengan Bearer Token) untuk memperoleh `id` internal aset agar tombol *Lihat Detail* dan *Edit Aset* dapat bekerja.
   - **Riwayat scan tidak disimpan di database:** Tabel *"Riwayat Scan Terbaru"* pada `AdminScanPage.jsx` hanya disimpan di `localStorage` (`bkl_riwayat_scan`, maksimal 10 entri).
   - **Pembuatan gambar QR dan pencetakan dilakukan 100% di client:** Backend hanya menyimpan dan mengembalikan string UUID `qr_token`; rendering `QRCodeSVG`, unduhan PNG via `Canvas`, dan cetak stiker via `window.print()` diproses di React. Pemindaian lewat unggah file gambar QR juga belum diimplementasikan (hanya kamera `Html5Qrcode`).

---

## 7. Hasil Verifikasi Kesesuaian Diagram dan Kepatuhan Read-Only

| Aspek Verifikasi | Status | Keterangan |
|---|---|---|
| **Alur End-to-End 3 Pool & 3 Lane Backend** | **Terpenuhi** | Kelima diagram menggambarkan alur `USER → FRONTEND → BACKEND (3 Lane) → DATA STORE → RESPONSE → FRONTEND → USER`. |
| **Kesesuaian Endpoint & HTTP Method** | **Terpenuhi** | Seluruh endpoint pada diagram cocok 100% dengan `backend/routes/api.php` dan `frontend/src/services/*.js`. |
| **Pemisahan Public QR vs Admin Auth** | **Terpenuhi** | `GET /api/public/scan/{qr_token}` digambarkan tanpa `auth:sanctum` (hanya `throttle:60,1`), terpisah dari endpoint admin. |
| **Kepatuhan Aturan BPMN 2.0** | **Terpenuhi** | Sequence Flow hanya di dalam Pool, Message Flow untuk komunikasi antar-Pool, Data Association menghubungkan Lane 3 (*Data Access*) ke Data Store MySQL/Storage, dan Gateway `X` untuk percabangan. |
| **Kualitas Visual PNG** | **Terpenuhi** | Seluruh 5 file PNG dirender pada skala 2x (resolusi tinggi 5840–6960 px lebar) dan telah diperiksa langsung bebas teks terpotong maupun garis bertumpuk. |
| **Kepatuhan Larangan Ubah Kode** | **Terpenuhi** | Tidak ada perubahan pada `frontend/`, `backend/`, route, database, migration, `.env`, dependency, maupun penghapusan dokumentasi lama. |
