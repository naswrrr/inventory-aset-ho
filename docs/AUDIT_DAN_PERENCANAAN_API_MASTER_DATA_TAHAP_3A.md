# AUDIT DAN PERENCANAAN API MASTER DATA (TAHAP 3A)

**Project:** Inventaris Aset HO  
**Root Path:** `C:\laragon\www\inventaris-aset-ho`  
**Waktu Audit:** 2026-11-25 10:58 WIB  
**Framework:** Laravel 13.43.0 (PHP 8.4.12)  
**Tujuan:** Audit menyeluruh dan perencanaan arsitektur API Master Data (`Categories`, `Locations`, `Persons`) sebelum implementasi (READ-ONLY).

---

## 1. Ringkasan Kondisi Backend

Proses pengembangan backend saat ini berada pada kondisi yang sangat stabil:
1. **Autentikasi (Tahap 1):** Selesai dan terverifikasi. Endpoint `/api/auth/login`, `/api/auth/me`, dan `/api/auth/logout` menggunakan Laravel Sanctum Bearer Token dengan masa berlaku 8 jam.
2. **Database & Seeder (Tahap 2):** Seluruh 16 tabel telah dimigrasikan. Audit schema drift menghasilkan 100% konsisten. Sembilan (9) kategori standar Head Office telah disemai dan lolos uji *idempotency*.
3. **Kesiapan Master Data (Tahap 3A):** Model Eloquent telah tersedia lengkap. Struktur database memiliki constraint integritas yang kokoh. Belum ada controller, Form Request, maupun route API untuk ketiga master data.

---

## 2. Hasil Audit Route (`routes/api.php`)

Berdasarkan pemeriksaan file `routes/api.php` dan keluaran perintah `php artisan route:list`:

### A. Rute API yang Saat Ini Terdaftar:
- `POST api/auth/login` (Controller: `Api\AuthController@login`, Middleware: `throttle:5,1`)
- `GET api/auth/me` (Controller: `Api\AuthController@me`, Middleware: `auth:sanctum`)
- `POST api/auth/logout` (Controller: `Api\AuthController@logout`, Middleware: `auth:sanctum`)

### B. Evaluasi Prefix & Middleware:
- Seluruh rute autentikasi terisolasi rapi di dalam prefix `auth`.
- Middleware `auth:sanctum` aktif dan melindungi rute privat.
- Exception handler di `bootstrap/app.php` telah dikonfigurasi untuk merespons JSON otomatis (`shouldRenderJsonWhen`) pada setiap prefix `api/*`.

### C. Analisis Benturan Nama & URL:
- Belum ada rute untuk master data (`categories`, `locations`, `persons`).
- Rencana penamaan rute RESTful (`api/categories`, `api/locations`, `api/persons`) **bersih 100% dari potensi konflik URL maupun nama rute** terhadap rute autentikasi yang sudah ada.

---

## 3. Hasil Audit Controller (`app/Http/Controllers/`)

Pemeriksaan direktori controller menemukan berkas berikut:
1. `app/Http/Controllers/Controller.php` (Base abstract controller)
2. `app/Http/Controllers/Api/AuthController.php` (Menangani login, me, logout Admin IT)

### Status Ketersediaan Controller Master Data:
- `CategoryController`: **Belum Tersedia**
- `LocationController`: **Belum Tersedia**
- `PersonController`: **Belum Tersedia**

*Catatan: Sesuai batasan Tahap 3A, belum ada controller baru yang dibuat.*

---

## 4. Hasil Audit Model dan Relasi

Pemeriksaan terhadap berkas model di `app/Models/`:

### A. `Category.php`
- **Tabel:** `categories`
- **Fillable:** `name`, `code`, `description`
- **Relasi:** `assets(): HasMany` -> `App\Models\Asset`
- **Evaluasi:** Model sudah siap dan terhubung langsung ke aset.

### B. `Location.php`
- **Tabel:** `locations`
- **Fillable:** `name`, `building_floor`, `description`
- **Relasi:** `assets(): HasMany` -> `App\Models\Asset`
- **Evaluasi:** Model siap dan terhubung ke aset.

### C. `Person.php`
- **Tabel:** `persons`
- **Fillable:** `nip`, `name`, `department`, `email`, `phone`, `is_active`
- **Casts:** `is_active => boolean`
- **Relasi:** `assets(): HasMany` -> `App\Models\Asset`
- **Evaluasi:** Model siap dan mendukung status aktif PIC.

### D. `Asset.php`
- **Tabel:** `assets`
- **Traits:** `HasFactory`, `SoftDeletes`
- **Relasi Terkait:**
  - `category(): BelongsTo` -> `App\Models\Category`
  - `location(): BelongsTo` -> `App\Models\Location`
  - `person(): BelongsTo` -> `App\Models\Person`
- **Evaluasi:** Relasi dua arah (*bidirectional*) sudah terdefinisi sempurna di seluruh entitas.

---

## 5. Hasil Audit Struktur Database Aktual

Refleksi terhadap skema MySQL `inventaris_aset_ho`:

| Tabel | Kolom Utama | Tipe Data & Atribut | Constraint & Index | Aturan Terhadap Tabel `assets` |
| :--- | :--- | :--- | :--- | :--- |
| **`categories`** | `id`<br>`code`<br>`name`<br>`description`<br>`timestamps` | `bigint unsigned`<br>`varchar(20) NOT NULL`<br>`varchar(100) NOT NULL`<br>`text NULL` | PK Auto Increment<br>UNIQUE (`categories_code_unique`)<br>UNIQUE (`categories_name_unique`) | `assets.category_id` berstatus **`ON DELETE RESTRICT`**. Deletion pada kategori yang masih memiliki aset diblokir di level database. |
| **`locations`** | `id`<br>`name`<br>`building_floor`<br>`description`<br>`timestamps` | `bigint unsigned`<br>`varchar(100) NOT NULL`<br>`varchar(50) NULL`<br>`text NULL` | PK Auto Increment<br>Index standar | `assets.location_id` berstatus **`ON DELETE RESTRICT`**. Deletion pada lokasi yang masih memiliki aset diblokir di level database. |
| **`persons`** | `id`<br>`nip`<br>`name`<br>`department`<br>`email`<br>`phone`<br>`is_active`<br>`timestamps` | `bigint unsigned`<br>`varchar(50) NULL`<br>`varchar(150) NOT NULL`<br>`varchar(100) NULL`<br>`varchar(100) NULL`<br>`varchar(30) NULL`<br>`tinyint(1) default 1` | PK Auto Increment<br>UNIQUE (`persons_nip_unique`) | `assets.person_id` berstatus **`ON DELETE SET NULL`**. Deletion pada person akan mengubah `person_id` pada aset terkait menjadi `NULL` (unassigned). |
| **`assets`** | `id`<br>`asset_code`<br>`qr_token`<br>`category_id`<br>`location_id`<br>`person_id`<br>`status`<br>`timestamps`<br>`deleted_at` | Core transaksional aset | Foreign Keys & Unique Code/UUID | Memegang referensi FK ke ketiga master data di atas. |

---

## 6. Hasil Verifikasi Data Aktual

Pemeriksaan kuantitas data aktual (READ-ONLY) pada saat audit:
1. **`categories`:** Tepat **9 baris** data hasil *CategorySeeder* (`LAPTOP`, `PC`, `MONITOR`, `PRINTER`, `NETWORK`, `SERVER`, `PERIPHERAL`, `FURNITURE`, `KENDARAAN`).
2. **`locations`:** **0 baris** (Murni kosong sesuai keputusan, menunggu data resmi perusahaan).
3. **`persons`:** **0 baris** (Murni kosong sesuai keputusan, tanpa data fiktif).
4. **`assets`:** **0 baris** (Belum ada aset terdaftar).
5. **`users`:** **1 baris** (Admin IT ID: 3, `admin.it@gmail.com`, `is_active: true`, utuh).
   - *Catatan Kritis:* Tabel `users` terbukti **tidak memiliki kolom `role`**.

---

## 7. Audit Keamanan dan Hak Akses

### A. Kebutuhan Middleware `auth:sanctum`
- Seluruh endpoint Master Data (`/api/categories/*`, `/api/locations/*`, `/api/persons/*`) **wajib dilindungi oleh middleware `auth:sanctum`**.
- Tanpa middleware ini, data inventaris sensitif perusahaan dapat dimanipulasi oleh pihak tanpa autentikasi.

### B. Mekanisme Otorisasi Pengguna Saat Ini
- **Fakta Project:** Saat ini **TIDAK ADA kolom `role`**, tidak ada tabel `roles`/`permissions`, dan tidak ada package otorisasi (seperti Spatie Permission).
- **Mekanisme yang Tersedia:**
  1. Pemeriksaan sesi autentikasi Sanctum Bearer Token aktif.
  2. Pemeriksaan status akun aktif: `User::$is_active == true`.
  3. Token abilities bawaan Sanctum (saat ini token diterbitkan dengan ability wildcard `['*']`).
- **Analisis Hak Akses Tim IT vs Tim Keuangan:**
  - Di dalam kode project saat ini, **belum tersedia mekanisme pembeda hak akses antara Tim IT dan Tim Keuangan**. Sistem saat ini murni berjalan dengan satu identitas: **Admin IT**.
  - Jika di masa mendatang dibutuhkan pemisahan hak akses (misal: Tim IT memiliki akses CRUD penuh, sedangkan Tim Keuangan hanya memiliki akses Read-Only terhadap data tertentu), hal ini membutuhkan keputusan arsitektur (lihat Bagian 11).

---

## 8. Rancangan Endpoint API: Categories (`/api/categories`)

Endpoint pengelolaan klasifikasi kategori aset. Seluruh endpoint menggunakan middleware: `auth:sanctum`.

| Method | Endpoint | Fungsi | Input / Query Params | Validasi | Respon Sukses | Respon Error |
| :--- | :--- | :--- | :--- | :--- | :---: | :---: |
| `GET` | `/api/categories` | Daftar kategori aset | `search` (opsional), `all=true` (untuk dropdown), `per_page` (default 10) | Sanitasi string search | `200 OK`<br>(List + Pagination) | `401 Unauthorized` |
| `POST` | `/api/categories` | Tambah kategori baru | JSON: `name`, `code`, `description` | - `name`: required\|string\|max:100\|unique:categories,name<br>- `code`: required\|string\|max:20\|uppercase\|unique:categories,code<br>- `description`: nullable\|string | `201 Created` | `401 Unauthorized`<br>`422 Unprocessable Content` |
| `GET` | `/api/categories/{id}` | Detail kategori aset | Parameter URL: `id` | Exists di tabel `categories` | `200 OK`<br>(Detail + `assets_count`) | `401 Unauthorized`<br>`404 Not Found` |
| `PUT/PATCH` | `/api/categories/{id}` | Ubah data kategori | JSON: `name`, `code`, `description` | - `name`: required\|string\|max:100\|unique:categories,name,{id}<br>- `code`: required\|string\|max:20\|uppercase\|unique:categories,code,{id}<br>- `description`: nullable\|string | `200 OK` | `401 Unauthorized`<br>`404 Not Found`<br>`422 Unprocessable Content` |
| `DELETE` | `/api/categories/{id}` | Hapus kategori | Parameter URL: `id` | Pengecekan relasi aset: `$category->assets()->exists()` | `200 OK` | `401 Unauthorized`<br>`404 Not Found`<br>`409 Conflict` (Jika aset masih ada) |

### Penanganan Khusus Penghapusan (`DELETE`):
Karena `assets.category_id` memiliki foreign key `ON DELETE RESTRICT`, controller harus memeriksa `$category->assets()->exists()`. Jika masih ada aset yang menggunakan kategori ini, sistem **tidak boleh** mencoba mengeksekusi raw delete, melainkan langsung mengembalikan **HTTP 409 Conflict** dengan pesan:
`"Kategori tidak dapat dihapus karena masih digunakan oleh X aset."`

---

## 9. Rancangan Endpoint API: Locations (`/api/locations`)

Endpoint pengelolaan lokasi penempatan fisik aset di Head Office. Middleware: `auth:sanctum`.

| Method | Endpoint | Fungsi | Input / Query Params | Validasi | Respon Sukses | Respon Error |
| :--- | :--- | :--- | :--- | :--- | :---: | :---: |
| `GET` | `/api/locations` | Daftar lokasi aset | `search`, `building_floor`, `all=true`, `per_page` | Sanitasi string filter | `200 OK` | `401 Unauthorized` |
| `POST` | `/api/locations` | Tambah lokasi baru | JSON: `name`, `building_floor`, `description` | - `name`: required\|string\|max:100<br>- `building_floor`: nullable\|string\|max:50<br>- `description`: nullable\|string | `201 Created` | `401 Unauthorized`<br>`422 Unprocessable Content` |
| `GET` | `/api/locations/{id}` | Detail lokasi | Parameter URL: `id` | Exists di tabel `locations` | `200 OK`<br>(Detail + `assets_count`) | `401 Unauthorized`<br>`404 Not Found` |
| `PUT/PATCH` | `/api/locations/{id}` | Ubah lokasi | JSON: `name`, `building_floor`, `description` | - `name`: required\|string\|max:100<br>- `building_floor`: nullable\|string\|max:50<br>- `description`: nullable\|string | `200 OK` | `401 Unauthorized`<br>`404 Not Found`<br>`422 Unprocessable Content` |
| `DELETE` | `/api/locations/{id}` | Hapus lokasi | Parameter URL: `id` | Pengecekan relasi aset: `$location->assets()->exists()` | `200 OK` | `401 Unauthorized`<br>`404 Not Found`<br>`409 Conflict` (Jika aset masih ada) |

### Penanganan Khusus Penghapusan (`DELETE`):
`assets.location_id` memiliki foreign key `ON DELETE RESTRICT`. Jika lokasi masih memuat aset, kembalikan **HTTP 409 Conflict**:
`"Lokasi tidak dapat dihapus karena masih digunakan oleh X aset."`

---

## 10. Rancangan Endpoint API: Persons (`/api/persons`)

Endpoint pengelolaan master data PIC karyawan / pemegang aset kantor. Middleware: `auth:sanctum`.

| Method | Endpoint | Fungsi | Input / Query Params | Validasi | Respon Sukses | Respon Error |
| :--- | :--- | :--- | :--- | :--- | :---: | :---: |
| `GET` | `/api/persons` | Daftar karyawan/PIC | `search`, `department`, `is_active`, `all=true`, `per_page` | Sanitasi filter | `200 OK` | `401 Unauthorized` |
| `POST` | `/api/persons` | Tambah karyawan | JSON: `nip`, `name`, `department`, `email`, `phone`, `is_active` | - `nip`: nullable\|string\|max:50\|unique:persons,nip<br>- `name`: required\|string\|max:150<br>- `department`: nullable\|string\|max:100<br>- `email`: nullable\|email\|max:100<br>- `phone`: nullable\|string\|max:30<br>- `is_active`: nullable\|boolean | `201 Created` | `401 Unauthorized`<br>`422 Unprocessable Content` |
| `GET` | `/api/persons/{id}` | Detail karyawan | Parameter URL: `id` | Exists di tabel `persons` | `200 OK`<br>(Detail + `assets_count`) | `401 Unauthorized`<br>`404 Not Found` |
| `PUT/PATCH` | `/api/persons/{id}` | Ubah data karyawan | JSON field terkait | - `nip`: nullable\|string\|max:50\|unique:persons,nip,{id}<br>- `name`: required\|string\|max:150<br>- field lainnya opsional sesuai tipe | `200 OK` | `401 Unauthorized`<br>`404 Not Found`<br>`422 Unprocessable Content` |
| `DELETE` | `/api/persons/{id}` | Hapus karyawan | Parameter URL: `id` | Pengecekan relasi aset | `200 OK` | `401 Unauthorized`<br>`404 Not Found` |

### Penanganan Khusus Relasi & Keamanan:
- Database memiliki relasi `ON DELETE SET NULL` pada `assets.person_id`. Artinya, jika person dihapus, aset tidak terhapus tetapi `person_id` menjadi `NULL` (aset berstatus tidak memiliki penanggung jawab).
- **Rekomendasi Bisnis:** Pada antarmuka dan API, sebaiknya disediakan opsi *Soft Deactivation* (`is_active = false`) sebagai tindakan utama bagi karyawan resign/mutasi, agar jejak nama pemegang historis aset tetap terlacak di masa lampau.

---

## 11. Risiko dan Hal yang Membutuhkan Keputusan

1. **Ketiadaan Kolom `role` pada Skema Pengguna:**
   - **Kondisi:** Sistem saat ini adalah *Single Role (Admin IT)*.
   - **Pertanyaan Bisnis:** Apakah di masa depan dibutuhkan peran terpisah untuk "Tim Keuangan" atau "Auditor"?
   - **Rekomendasi:** Untuk Tahap 3B, pertahankan proteksi murni `auth:sanctum` untuk Admin IT aktif. Jika peran baru dibutuhkan, buat migrasi penambahan peran secara terpisah di tahap arsitektur multi-role mendatang.
2. **Format Response JSON Terstandar:**
   - Rekomendasi penggunaan format respons konsisten pada seluruh controller:
     ```json
     {
       "success": true,
       "message": "Data kategori berhasil diambil.",
       "data": { ... }
     }
     ```
3. **Penyediaan Dropdown Ringkas vs Pagination:**
   - Form pembuatan aset di frontend React membutuhkan daftar master data lengkap (tanpa terpotong pagination) untuk mengisi elemen `<select>`.
   - **Solusi:** Endpoint `index` akan mendukung parameter query `?all=true` yang mengembalikan seluruh data aktif tanpa pagination untuk kebutuhan form selector, dan default paginasi (`per_page=10`) untuk kebutuhan tabel data master.

---

## 12. Rekomendasi Urutan Implementasi Tahap 3B

Apabila rancangan ini disetujui, urutan implementasi bertahap pada **Tahap 3B** adalah:

1. **Langkah 1 — Standarisasi Respons & Resource API:**
   - Membuat `CategoryResource`, `LocationResource`, dan `PersonResource` di `app/Http/Resources/`.
2. **Langkah 2 — Form Request Validation:**
   - Membuat Form Request terpisah untuk validasi Store dan Update masing-masing entitas di `app/Http/Requests/`.
3. **Langkah 3 — Controller Master Data:**
   - Mengimplementasikan `CategoryController` terlebih dahulu (karena datanya sudah tersedia 9 kategori untuk pengujian langsung).
   - Mengimplementasikan `LocationController`.
   - Mengimplementasikan `PersonController`.
4. **Langkah 4 — Pendaftaran Route API:**
   - Mendaftarkan route di `routes/api.php` dengan pembungkusan `Route::middleware('auth:sanctum')`.
5. **Langkah 5 — Verifikasi Pengujian API:**
   - Menguji CRUD menggunakan token Admin IT dan memvalidasi penanganan proteksi penghapusan.

---

## 13. Kesimpulan

Backend Laravel project `inventaris-aset-ho` memiliki kesiapan arsitektur 100% untuk mengimplementasikan API Master Data. Seluruh model dan database telah terhubung dengan benar. Perencanaan ini menjamin keamanan relasi referensial dan integritas aset tanpa mengubah fondasi autentikasi yang telah berhasil dibangun.
