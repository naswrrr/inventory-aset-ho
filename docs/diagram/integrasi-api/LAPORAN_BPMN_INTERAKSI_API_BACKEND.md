# LAPORAN REVISI & PENYERAGAMAN VISUAL BPMN INTERAKSI API BACKEND
**Project:** Inventaris Aset Kantor Operasional HO (`inventaris-aset-ho`)  
**Fokus Dokumentasi:** Full Backend Laravel 12 REST API + MySQL (`API CLIENT → HTTP REQUEST → BACKEND PROCESSING → DATABASE / STORAGE → HTTP RESPONSE`)  
**Format Output:** Gambar Diagram BPMN 2.0 PNG Resolusi Tinggi (Skala 2x / Siap Cetak Laporan KP)  
**Tanggal:** 3 Desember 2026  
**Mode Pengerjaan:** READ-ONLY terhadap source code, database, `.env`, token, dan storage.

---

## 1. Daftar Gambar Diagram BPMN yang Dihasilkan

Seluruh berkas gambar disimpan pada direktori `docs/diagram/integrasi-api/`:

| No | Berkas Gambar PNG | Dimensi Piksel | Ukuran | Cakupan Proses Backend |
|---|---|---|---|---|
| 1 | [`BPMN_01_AUTHENTICATION_BACKEND.png`](file:///c:/laragon/www/inventaris-aset-ho/docs/diagram/integrasi-api/BPMN_01_AUTHENTICATION_BACKEND.png) | 5160 &times; 2040 px | ~425 KB | `POST /api/auth/login` (throttle, validasi, kredensial, `is_active`, token Sanctum), `GET /api/auth/me`, dan `POST /api/auth/logout` dalam 3 alur terpisah beserta Data Store `users` & `personal_access_tokens`. |
| 2 | [`BPMN_02_API_MASTER_KATEGORI.png`](file:///c:/laragon/www/inventaris-aset-ho/docs/diagram/integrasi-api/BPMN_02_API_MASTER_KATEGORI.png) | 5280 &times; 2520 px | ~604 KB | Operasi `GET` (daftar, search, `?all=true`/pagination), `GET /{id}`, `POST`, `PUT/PATCH`, dan `DELETE` pada `/api/categories` beserta Data Store `categories` & relasi `assets`. |
| 3 | [`BPMN_03_API_MASTER_LOKASI.png`](file:///c:/laragon/www/inventaris-aset-ho/docs/diagram/integrasi-api/BPMN_03_API_MASTER_LOKASI.png) | 5280 &times; 2520 px | ~583 KB | Operasi `GET` (daftar, search, filter `building_floor`, pagination), `GET /{id}`, `POST`, `PUT/PATCH`, dan `DELETE` pada `/api/locations` beserta proteksi konflik relasi `assets`. |
| 4 | [`BPMN_04_API_MASTER_PIC.png`](file:///c:/laragon/www/inventaris-aset-ho/docs/diagram/integrasi-api/BPMN_04_API_MASTER_PIC.png) | 5280 &times; 2520 px | ~593 KB | Operasi `GET` (daftar, search, filter `department` & `is_active`, pagination), `GET /{id}`, `POST`, `PUT/PATCH`, dan `DELETE` pada `/api/persons` dengan Data Store `persons` & `assets`. |
| 5 | [`BPMN_05_API_PENGELOLAAN_ASET.png`](file:///c:/laragon/www/inventaris-aset-ho/docs/diagram/integrasi-api/BPMN_05_API_PENGELOLAAN_ASET.png) | 5760 &times; 4240 px | ~1015 KB | Pengelolaan Aset (`/api/assets`), validasi FK (`categories`, `locations`, `persons`), auto UUID `qr_token`, `DB::transaction`, append-only `asset_histories`, soft delete, serta sub-modul galeri foto (`AssetPhotoController` + `lockForUpdate()` + `Storage::disk('public')`). |
| 6 | [`BPMN_06_PUBLIC_QR_SCAN_API.png`](file:///c:/laragon/www/inventaris-aset-ho/docs/diagram/integrasi-api/BPMN_06_PUBLIC_QR_SCAN_API.png) | 4640 &times; 1920 px | ~412 KB | Pemindaian publik tanpa autentikasi (`GET /api/public/scan/{qr_token}`), `throttle:60,1`, validasi UUID regex, eksklusi soft delete, eager load `assets`, `categories`, `locations`, `persons`, `asset_photos`, dan sanitasi via `PublicAssetScanResource`. |

---

## 2. Standar Penyeragaman Visual Antar-Diagram

Keenam diagram memakai bahasa visual yang konsisten:
1. **Orientasi Horizontal & Collaboration Pools:**
   - **Pool 1: API Client** (Biru): Berperan murni sebagai pengirim HTTP Request dan penerima HTTP Response tanpa menggambarkan UI React.
   - **Pool 2: Backend Laravel API** (Hijau): Fokus utama yang merinci route, middleware (`auth:sanctum`, `EnsureAccountIsActive`, `throttle`), validasi `FormRequest`, controller, logika transaksi, dan `API Resource`.
   - **Data Store** (Kuning/Oranye): Silinder tabel MySQL aktual dan blok *Local File Storage* dihubungkan lewat garis putus-putus *Data Association* dengan label operasi (`SELECT`, `INSERT`, `UPDATE`, `DELETE`, `SOFT DELETE`, `EXISTS`, `STORE FILE`).
2. **Simbol & Aliran BPMN 2.0 Lengkap:**
   - *Start Event* (lingkaran hijau), *End Event* (lingkaran merah tebal pada setiap jalur sukses maupun error), *Service Task* (persegi bersudut tumpul dengan deskripsi aktivitas & komponen teknis), *Exclusive Gateway* (ketupat kuning dengan label kondisi `Ya`/`Tidak` yang jelas), *Sequence Flow* (panah solid), dan *Message Flow* (panah putus-putus biru berawal lingkaran & berujung segitiga berongga).

---

## 3. Ringkasan Endpoint, Proses Backend, dan Response HTTP

### BPMN 01 — Authentication Backend
- `POST /api/auth/login` (`throttle:5,1` → `LoginRequest` → `AuthController@login`):
  - **200 OK:** `{ message, access_token, token_type: "Bearer", expires_at (+8h), user }` (`INSERT` ke `personal_access_tokens`).
  - **429:** Rate limit > 5/menit; **422:** Validasi payload gagal; **401:** Email/password tidak cocok (`SELECT users`); **403:** `users.is_active == false`.
- `GET /api/auth/me` (`auth:sanctum` → `EnsureAccountIsActive` → `AuthController@me`):
  - **200 OK:** `{ user: { id, name, email, is_active, created_at } }`; **401** jika token tidak valid; **403** jika akun nonaktif.
- `POST /api/auth/logout` (`auth:sanctum` → `EnsureAccountIsActive` → `AuthController@logout`):
  - **200 OK:** `{ message: "Logout berhasil." }` (`DELETE` token aktif di `personal_access_tokens`); **401 / 403** pada kegagalan middleware.

### BPMN 02 — API Master Data Kategori
- **Endpoints:** `GET /api/categories`, `GET /api/categories/{id}`, `POST /api/categories`, `PUT/PATCH /api/categories/{id}`, `DELETE /api/categories/{id}` (`auth:sanctum` + `EnsureAccountIsActive`).
- **Response Aktual:** `200 OK`, `201 Created`, `401 Unauthenticated`, `403 Akun Nonaktif`, `404 Not Found`, `409 Conflict` (jika masih dipakai aset / `QueryException` FK 1451), `422 Unprocessable Entity` (`Store/UpdateCategoryRequest` + normalisasi `code` uppercase). *(Catatan: `DELETE` mengembalikan `200 OK`, bukan `204`).*

### BPMN 03 — API Master Data Lokasi
- **Endpoints:** `GET /api/locations`, `GET /api/locations/{id}`, `POST /api/locations`, `PUT/PATCH /api/locations/{id}`, `DELETE /api/locations/{id}` (`auth:sanctum` + `EnsureAccountIsActive`).
- **Response Aktual:** `200 OK`, `201 Created`, `401`, `403`, `404`, `409 Conflict` (pemeriksaan `$location->assets()->exists()` & FK 1451 terhadap tabel `assets`), `422`.

### BPMN 04 — API Master Data PIC
- **Endpoints:** `GET /api/persons`, `GET /api/persons/{id}`, `POST /api/persons`, `PUT/PATCH /api/persons/{id}`, `DELETE /api/persons/{id}` (`auth:sanctum` + `EnsureAccountIsActive`).
- **Tabel Aktual:** `persons` (sesuai migration `2026_11_23_000002_create_persons_table.php`) dan `assets` (FK `person_id`).
- **Response Aktual:** `200 OK`, `201 Created`, `401`, `403`, `404`, `409 Conflict` (jika masih memegang aset, disarankan set `is_active = false`), `422` (termasuk NIP duplikat).

### BPMN 05 — API Pengelolaan Aset, Histori & Foto
- **Endpoints `AssetController`:** `GET /api/assets`, `GET /api/assets/{id}`, `POST /api/assets`, `PUT/PATCH /api/assets/{id}`, `DELETE /api/assets/{id}`, `GET /api/assets/{id}/histories`.
- **Endpoints `AssetPhotoController`:** `GET /api/assets/{id}/photos`, `POST /api/assets/{id}/photos`, `DELETE /api/assets/{id}/photos/{photoId}`, `PATCH /api/assets/{id}/photos/{photoId}/primary`.
- **Detail Teknis Aktual:** Validasi FK (`categories`, `locations`, `persons`) pada `Store/UpdateAssetRequest`; pembuatan UUID `qr_token` otomatis pada `Asset::booted()`; pencatatan otomatis ke tabel append-only `asset_histories` (`created`, `updated`, `relocated`, `assigned`, `unassigned`, `status_changed`, `deleted`, `photo_added`, `photo_deleted`, `photo_primary_changed`); Soft Delete (`deleted_at`); penguncian baris `Asset::lockForUpdate()` dan penyimpanan berkas pada `Storage::disk('public')` (`asset-photos/`).

### BPMN 06 — Public QR Scan API
- **Endpoint:** `GET /api/public/scan/{qr_token}` (`PublicAssetScanController@show`, middleware `throttle:60,1`, **tanpa** `auth:sanctum` maupun `EnsureAccountIsActive`).
- **Detail Teknis Aktual:** Validasi format UUID dengan `preg_match()`; jika format tidak sah atau aset tidak ditemukan/soft-deleted mengembalikan **HTTP 404** seragam (`"Aset tidak ditemukan atau QR Code tidak valid."`, bukan HTTP 400, untuk mencegah enumerasi); rate limit > 60 req/menit mengembalikan **HTTP 429**; data disanitasi melalui `PublicAssetScanResource` (allowlist 14 key `specifications`, hanya mengekspos `name` & `department` pada `assigned_to`, serta menyembunyikan `serial_number`, `notes`, `qr_token`, `histories`, `nip`, `email`, `phone`).

---

## 4. Source Code yang Dijadikan Acuan (READ-ONLY)

- `routes/api.php`, `bootstrap/app.php`
- `app/Http/Middleware/EnsureAccountIsActive.php`
- `app/Http/Controllers/Api/{AuthController,CategoryController,LocationController,PersonController,AssetController,AssetPhotoController,PublicAssetScanController}.php`
- `app/Http/Requests/{BaseApiRequest,Auth/*,Category/*,Location/*,Person/*,Asset/*}.php`
- `app/Http/Resources/{CategoryResource,LocationResource,PersonResource,AssetResource,AssetPhotoResource,AssetHistoryResource,PublicAssetScanResource}.php`
- `app/Models/{User,Category,Location,Person,Asset,AssetPhoto,AssetHistory}.php`
- `database/migrations/2026_11_23_000001..000006_*.php` & `2026_11_23_150232_create_personal_access_tokens_table.php`

---

## 5. Status Pemeriksaan Visual & Hal yang Belum Dapat Diverifikasi

- **Status Pemeriksaan Visual:** Keenam berkas PNG telah dibuka dan diperiksa langsung secara visual. Seluruh elemen pool, label gateway (`Ya`/`Tidak`), garis *Sequence Flow*, *Message Flow*, *Data Association*, *Start/End Event*, serta response sukses dan error tampil konsisten, tajam, terbaca jelas, dan bebas tumpang tindih.
- **Keterbatasan / Hal yang Belum Dapat Diverifikasi:**
  1. Tahap ini berfokus khusus pada dokumentasi gambar PNG (tanpa pengujian impor ke aplikasi desktop Bizagi Modeler).
  2. Pengerjaan dilakukan secara *READ-ONLY* terhadap source code dan migration tanpa eksekusi uji beban (*load testing*) langsung terhadap MySQL maupun pengiriman HTTP request ke server produksi.
