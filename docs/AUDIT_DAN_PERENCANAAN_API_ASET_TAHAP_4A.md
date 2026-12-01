# AUDIT DAN PERENCANAAN API ASET (TAHAP 4A)

**Project:** Inventaris Aset HO  
**Root Path:** `C:\laragon\www\inventaris-aset-ho`  
**Waktu Audit:** 2026-11-26  
**Mode Operasi:** **READ-ONLY (Pemeriksaan Struktur, Tanpa Modifikasi Kode / Data)**  
**Target Tahap Berikutnya:** Tahap 4B (Implementasi API Transaksional Aset, Foto, dan Riwayat)  

---

## 1. Kondisi Aktual Tabel dan Migration

Pemeriksaan dilakukan terhadap 6 file migration utama: `assets`, `asset_photos`, `asset_histories`, `categories`, `locations`, dan `persons`.

### A. Tabel `assets` (`2026_11_23_000004_create_assets_table.php`)
- **Struktur Kolom:**
  - `id`: `bigint unsigned`, Primary Key, Auto Increment.
  - `asset_code`: `varchar(50)`, Unique, Not Null (Kode unik inventaris).
  - `qr_token`: `char(36)` (UUID v4), Unique, Not Null (Token publik untuk scan QR code).
  - `name`: `varchar(150)`, Not Null (Nama deskriptif barang/aset).
  - `category_id`: `bigint unsigned`, Foreign Key ke `categories(id)`, `ON DELETE RESTRICT`.
  - `location_id`: `bigint unsigned`, Foreign Key ke `locations(id)`, `ON DELETE RESTRICT`.
  - `person_id`: `bigint unsigned`, Nullable, Foreign Key ke `persons(id)`, `ON DELETE SET NULL`.
  - `status`: `enum('baik', 'rusak_ringan', 'rusak_berat', 'maintenance', 'disimpan')`, Default: `'baik'`.
  - `specifications`: `json`, Nullable (Menyimpan spesifikasi teknis dinamis).
  - `procurement_date`: `date`, Nullable (Tanggal perolehan/pengadaan aset).
  - `notes`: `text`, Nullable (Catatan kondisi/keterangan tambahan).
  - `created_at`, `updated_at`: `timestamp`, Nullable.
  - `deleted_at`: `timestamp`, Nullable (Fitur `softDeletes`).
- **Analisis Integritas:**
  - Penghapusan Kategori atau Lokasi diblokir jika aset masih eksis (`restrictOnDelete`).
  - Penghapusan Person akan membuat `person_id` menjadi `NULL` (`nullOnDelete`), namun pada level controller Tahap 3D telah diamankan agar penghapusan ditolak jika masih memegang aset (HTTP 409).
  - Dukungan `SoftDeletes` memastikan aset yang dihapus tidak langsung hilang fisik dari database, menjaga jejak audit riwayat.

### B. Tabel `asset_photos` (`2026_11_23_000005_create_asset_photos_table.php`)
- **Struktur Kolom:**
  - `id`: `bigint unsigned`, Primary Key, Auto Increment.
  - `asset_id`: `bigint unsigned`, Foreign Key ke `assets(id)`, `ON DELETE CASCADE`.
  - `photo_path`: `varchar(255)`, Not Null (Relatif terhadap disk public).
  - `caption`: `varchar(150)`, Nullable (Keterangan foto).
  - `is_primary`: `tinyint(1)` / `boolean`, Default: `false`.
  - `created_at`, `updated_at`: `timestamp`, Nullable.
- **Analisis Integritas:**
  - Terkait erat dengan `assets`. Jika aset dihapus permanen (`forceDelete`), baris foto terhapus secara *cascade*.
  - Tidak memiliki kolom `deleted_at` (penghapusan foto bersifat *hard delete* pada record DB).

### C. Tabel `asset_histories` (`2026_11_23_000006_create_asset_histories_table.php`)
- **Struktur Kolom:**
  - `id`: `bigint unsigned`, Primary Key, Auto Increment.
  - `asset_id`: `bigint unsigned`, Foreign Key ke `assets(id)`, `ON DELETE RESTRICT`.
  - `user_id`: `bigint unsigned`, Nullable, Foreign Key ke `users(id)`, `ON DELETE SET NULL`.
  - `action`: `varchar(50)`, Not Null (Contoh aksi: `created`, `updated`, `relocated`, `assigned`, `status_changed`, `photo_added`, `photo_deleted`).
  - `changes`: `json`, Nullable (Snapshot diff perubahan atribut).
  - `notes`: `text`, Nullable (Catatan audit transaksional).
  - `created_at`: `timestamp`, Default: `CURRENT_TIMESTAMP`.
- **Analisis Integritas:**
  - **TIDAK MEMILIKI** kolom `updated_at`. Tabel ini dirancang murni **APPEND-ONLY**.
  - `asset_id` menggunakan `restrictOnDelete`: menjaga agar jejak audit aset tidak dapat terhapus secara tidak sengaja.
  - `user_id` mencatat Admin IT yang melakukan mutasi/perubahan.

---

## 2. Kondisi Model dan Relasi Eloquent

| Model | Fillable Attributes | Casts | Relasi Eloquent | Fitur Khusus |
| :--- | :--- | :--- | :--- | :--- |
| **`Asset.php`** | `asset_code`, `name`, `category_id`, `location_id`, `person_id`, `status`, `specifications`, `procurement_date`, `notes` | `'specifications' => 'array'`, `'procurement_date' => 'date'` | `category()` (BelongsTo)<br>`location()` (BelongsTo)<br>`person()` (BelongsTo)<br>`photos()` / `assetPhotos()` (HasMany)<br>`histories()` / `assetHistories()` (HasMany) | `SoftDeletes`<br>Event `booted()`: Otomatis membangkitkan `qr_token` UUID v4 saat pembuatan record baru (`Str::uuid()`). |
| **`AssetPhoto.php`** | `asset_id`, `photo_path`, `caption`, `is_primary` | `'is_primary' => 'boolean'` | `asset()` (BelongsTo) | Menyimpan status foto utama (`is_primary`). |
| **`AssetHistory.php`** | `asset_id`, `user_id`, `action`, `changes`, `notes` | `'changes' => 'array'` | `asset()` (BelongsTo)<br>`user()` (BelongsTo) | `const UPDATED_AT = null;`<br>Event `booted()`: Melempar `LogicException` jika ada instruksi `update` atau `delete` pada lapisan Eloquent (Append-Only Guard). |
| **`Category.php`** | `name`, `code`, `description` | - | `assets()` (HasMany) | Terproteksi dari penghapusan jika memiliki relasi aset. |
| **`Location.php`** | `name`, `building_floor`, `description` | - | `assets()` (HasMany) | Terproteksi dari penghapusan jika memiliki relasi aset. |
| **`Person.php`** | `nip`, `name`, `department`, `email`, `phone`, `is_active` | `'is_active' => 'boolean'` | `assets()` (HasMany) | Terproteksi dari penghapusan jika memegang aset. |
| **`User.php`** | `name`, `email`, `password`, `is_active` | `'is_active' => 'boolean'`, `'password' => 'hashed'` | `histories()` / `assetHistories()` (HasMany) | Single-role Admin IT (ID: 3), otentikasi Sanctum token. |

---

## 3. Kesiapan Struktur Data Aset (Spesifikasi JSON)

Sistem ditujukan untuk inventaris aset operasional Head Office (IT & Non-IT):
- **Perangkat IT:** Laptop, Desktop PC, Monitor, Printer, Scanner, Server, Switch/Router Jaringan.
- **Peralatan Non-IT / Fasilitas:** AC, Air Purifier, Kursi Kerja, Meja Rapat, Lemari Arsip, Kendaraan Operasional.

### Evaluasi Kolom `specifications` (JSON)
Kolom `specifications` berformat JSON sangat fleksibel dan sudah mendukung penuh spesifikasi yang dibutuhkan tanpa perlu migrasi tambahan:
1. **Untuk Laptop/PC/Server:**
   ```json
   {
       "processor": "Intel Core i7-13700H",
       "operating_system": "Windows 11 Pro 64-bit",
       "ram": "16 GB DDR5 5200MHz",
       "storage": "512 GB NVMe PCIe Gen4 SSD",
       "graphics": "Intel Iris Xe Graphics",
       "display": "14 inch WUXGA IPS Non-Touch",
       "performance": "High-performance office multitasking",
       "color": "Storm Grey",
       "serial_number": "PF-4X89AB"
   }
   ```
2. **Untuk Fasilitas / Non-IT (Contoh AC / Air Purifier):**
   ```json
   {
       "brand": "Daikin",
       "model": "Inverter 1.5 PK",
       "power_consumption": "980 Watt",
       "refrigerant": "R32",
       "color": "White"
   }
   ```
Struktur ini memungkinkan penambahan spesifikasi apapun di masa depan tanpa mengubah skema tabel database.

---

## 4. Kesiapan Media Foto Aset

### A. Konfigurasi Filesystem (`config/filesystems.php`)
- Disk bawaan Laravel:
  - `local`: Mengarah ke `storage/app/private`.
  - `public`: Mengarah ke `storage/app/public` dengan URL `$APP_URL/storage`.
- Nilai `.env` saat ini: `FILESYSTEM_DISK=local`.

### B. Temuan Kritis Media Foto
1. **Penyimpanan Foto Wajib Publik:**
   Foto aset harus dapat diakses melalui URL browser/aplikasi web dan scan QR code pengunjung. Oleh karena itu, upload foto wajib disimpan ke disk **`public`** (`Storage::disk('public')`) di bawah folder `asset-photos/`.
2. **Ketiadaan Symlink `public/storage`:**
   Pemeriksaan menemukan direktori `public/storage` **belum ada** (`Test-Path public\storage` = `False`). Sebelum foto dapat diakses secara publik, symlink perlu dibuat melalui perintah `php artisan storage:link`.
3. **Mekanisme Pengelolaan Foto Utama (`is_primary`):**
   - Suatu aset hanya boleh memiliki maksimal 1 foto utama aktif.
   - Jika foto baru diunggah dengan `is_primary = true`, seluruh foto lain milik aset tersebut harus di-reset menjadi `is_primary = false`.
   - Jika foto utama dihapus dan aset masih memiliki foto lain, foto tertua dapat dipromosikan menjadi foto utama, atau status dibiarkan tanpa foto utama sampai admin menetapkannya.
4. **Pencegahan Berkas Sampah (Orphan Files):**
   - Saat foto dihapus melalui API, berkas fisik pada `storage/app/public/...` wajib dihapus (`Storage::disk('public')->delete(...)`).
   - Jika proses transaksi database gagal pada saat upload, berkas fisik yang sempat terunggah harus segera di-cleanup / rollback.

---

## 5. Kondisi QR Token dan Akses Publik

### A. Pembangkitan Token (`qr_token`)
- Telah diimplementasikan secara otomatis pada model `Asset::booted()`:
  ```php
  static::creating(function (Asset $asset) {
      if (empty($asset->qr_token)) {
          $asset->qr_token = (string) Str::uuid();
      }
  });
  ```
- **Karakteristik Keamanan Token:**
  - Menggunakan UUID v4 (128-bit entropy, acak, mustahil ditebak secara berurutan/enumerasi).
  - Kolom `qr_token` pada database memiliki `unique()` index, memastikan tidak akan ada dua aset dengan QR token yang sama.
  - Tidak berada di dalam properti `$fillable`, sehingga terlindung dari manipulasi melalui input form payload.

### B. Kebutuhan Endpoint Scan Publik
- **Karakteristik Akses:**
  - Tanpa header otentikasi Sanctum (bebas diakses dari kamera smartphone siapapun tanpa login).
  - Dipasang rate limiter: `middleware('throttle:60,1')` (maksimal 60 scan per menit per IP) untuk mencegah scraping dan enumerasi.
- **Prinsip *Least Privilege* Informasi Publik:**
  - **Boleh Ditampilkan:** Kode aset, nama aset, nama kategori, lokasi & lantai penempatan, status aset, galeri foto / foto utama, dan spesifikasi umum.
  - **DILARANG Ditampilkan ke Publik:** Informasi sensitif karyawan/PIC (misal: NIP, nomor HP pribadi, email pribadi), catatan internal admin (`notes`), dan riwayat log mutasi admin.
  - Jika yang memindai adalah Administrator IT yang telah login di peramban, aplikasi dapat menyediakan tautan "Kelola Aset (Admin)" menuju panel manajemen.

---

## 6. Kondisi Asset Histories (Audit Log Mutasi)

### A. Integritas dan Immutability
- Model `AssetHistory` memiliki pengaman internal `booted()`:
  - Event `updating` melempar `LogicException('Asset history is append-only and cannot be updated.')`.
  - Event `deleting` melempar `LogicException('Asset history is append-only and cannot be deleted.')`.
  - Properti `const UPDATED_AT = null;` memastikan Eloquent tidak mencari atau mengisi kolom `updated_at`.

### B. Aksi yang Wajib Dicatat (`action`)
Untuk memenuhi standar audit aset korporat, mutasi berikut wajib dicatat:
1. `created`: Aset baru pertama kali didaftarkan oleh Admin IT.
2. `updated`: Perubahan atribut umum (nama, spesifikasi, tanggal pengadaan, catatan).
3. `relocated`: Perubahan lokasi fisik aset (`location_id`).
4. `assigned` / `unassigned`: Penyerahan aset ke PIC atau penarikan aset dari PIC (`person_id`).
5. `status_changed`: Perubahan kondisi aset (misal: dari `baik` ke `maintenance` atau `rusak_berat`).
6. `photo_added`: Penambahan foto baru ke galeri aset.
7. `photo_deleted`: Penghapusan foto dari galeri aset.
8. `photo_primary_changed`: Penggantian foto utama aset.
9. `deleted`: Penghapusan aset (soft delete).
10. `restored`: Pemulihan aset dari status soft delete.

---

## 7. Daftar Endpoint: Kondisi Saat Ini vs Kebutuhan Tahap 4B

### A. Endpoint yang Sudah Tersedia Saat Ini (0 Endpoint Aset)
Saat ini baru tersedia 15 endpoint Master Data dan 3 endpoint Autentikasi. **Belum ada rute atau controller aset yang dibuat.**

### B. Kebutuhan Rute Terproteksi Admin IT (`auth:sanctum`, `EnsureAccountIsActive`)
1. `GET /api/assets` — Daftar aset (Filter Kategori, Lokasi, PIC, Status, Pencarian nama/kode, Paginasi).
2. `POST /api/assets` — Registrasi aset baru (Transaksional dengan pencatatan riwayat).
3. `GET /api/assets/{id}` — Detail lengkap aset beserta relasi kategori, lokasi, PIC, foto, dan ringkasan riwayat.
4. `PUT/PATCH /api/assets/{id}` — Pembaruan aset (Transaksional, mendeteksi mutasi lokasi/PIC/status).
5. `DELETE /api/assets/{id}` — Soft delete aset (Mencatat riwayat penghapusan).
6. `GET /api/assets/{id}/histories` — Jejak riwayat mutasi dan audit log aset.
7. `GET /api/assets/{id}/photos` — Galeri foto aset.
8. `POST /api/assets/{id}/photos` — Upload foto aset baru (Validasi file gambar, kompresi/penyimpanan disk public).
9. `DELETE /api/assets/{id}/photos/{photoId}` — Hapus foto aset (Hapus record DB dan hapus berkas fisik dari disk).
10. `PATCH /api/assets/{id}/photos/{photoId}/primary` — Tetapkan foto sebagai foto utama.

### C. Kebutuhan Rute Publik (Tanpa Autentikasi, Terproteksi Throttle)
1. `GET /api/public/scan/{qr_token}` — Informasi umum aset untuk tampilan pengunjung scan QR code.

---

## 8. Rencana Transaksi Database (`DB::transaction`)

Seluruh operasi mutasi aset melibatkan lebih dari satu tabel dan wajib dibungkus dalam blok transaksi database guna menjamin konsistensi ACID:

```
+---------------------------------------------------------------------------------+
|                       RENCANA TRANSAKSI DATABASE                                |
+---------------------------------------------------------------------------------+

1. REGISTRASI ASET (POST /api/assets):
   DB::beginTransaction();
   - Insert ke tabel `assets`
   - Generate UUID `qr_token` (otomatis lewat model booted)
   - Insert ke tabel `asset_histories` (action: 'created', user_id: auth->id)
   DB::commit();

2. PEMBARUAN ASET (PUT/PATCH /api/assets/{id}):
   DB::beginTransaction();
   - Ambil data awal ($asset->getOriginal())
   - Update tabel `assets` ($asset->update($validated))
   - Hitung selisih perubahan ($asset->getChanges())
   - Tentukan jenis aksi: 'relocated', 'assigned', 'status_changed', atau 'updated'
   - Insert ke tabel `asset_histories` dengan snapshot JSON perubahan
   DB::commit();

3. PENGHAPUSAN ASET (DELETE /api/assets/{id}):
   DB::beginTransaction();
   - Soft delete `assets` ($asset->delete())
   - Insert ke tabel `asset_histories` (action: 'deleted', user_id: auth->id)
   DB::commit();

4. UPLOAD FOTO (POST /api/assets/{id}/photos):
   - Simpan berkas fisik ke disk public (storage/app/public/asset-photos)
   DB::beginTransaction();
   - Jika is_primary == true, update foto lain milik aset: is_primary = false
   - Insert record ke `asset_photos`
   - Insert record ke `asset_histories` (action: 'photo_added')
   DB::commit();
   *Jika DB gagal, catch block wajib menghapus berkas fisik yang terlanjur diunggah.

5. PENGHAPUSAN FOTO (DELETE /api/assets/{id}/photos/{photoId}):
   DB::beginTransaction();
   - Hapus record dari `asset_photos`
   - Jika yang dihapus adalah is_primary, tentukan foto alternatif sebagai primary
   - Insert record ke `asset_histories` (action: 'photo_deleted')
   DB::commit();
   - Setelah commit berhasil, hapus berkas fisik dari storage.
```

---

## 9. Temuan dan Klasifikasi Risiko

### A. Critical: 0 (Nol)
Tidak ditemukan celah keamanan kritis atau inkonsistensi skema yang menghambat jalannya sistem.

### B. High: 0 (Nol)
Struktur foreign key dan relasi antarmodel sudah selaras dan siap digunakan.

### C. Medium: 2 (Dua Temuan)
1. **Belum Ada Tautan Simbolik `public/storage`:**
   - *Kondisi:* Symlink `public/storage` belum terbentuk.
   - *Dampak:* Berkas foto yang diunggah ke `storage/app/public` tidak akan dapat diakses oleh browser/klien API melalui HTTP URL (`404 Not Found`).
   - *Solusi Tahap 4B:* Jalankan `php artisan storage:link` saat memulai tahap implementasi.
2. **Risiko Berkas Sampah (Orphan Storage Files):**
   - *Kondisi:* Operasi I/O filesystem berada di luar mekanisme transaksi MySQL InnoDB.
   - *Dampak:* Jika upload file berhasil disimpan ke disk tetapi `DB::commit()` gagal, berkas tersisa menjadi file sampah. Begitu pula jika delete DB berhasil tetapi file disk gagal dihapus.
   - *Solusi Tahap 4B:* Gunakan penanganan `try...catch` defensif yang menghapus berkas upload jika terjadi kegagalan transaksi database.

### D. Low: 2 (Dua Temuan)
1. **Validasi Skema JSON `specifications`:**
   - *Kondisi:* Format JSON fleksibel tanpa validasi skema tetap di level database.
   - *Mitigasi:* Definisikan struktur rekomendasi pada Form Request (misal: keys: `processor`, `ram`, `storage`, `display`, dll.) agar format data rapi dan konsisten saat dikonsumsi frontend.
2. **Kueri Galeri Foto (N+1 Query pada Index Aset):**
   - *Kondisi:* Menampilkan foto utama aset pada daftar list aset (`/api/assets`).
   - *Mitigasi:* Tambahkan eager loading `with(['category', 'location', 'person', 'photos'])` pada controller index agar query database tetap optimal.

---

## 10. Rekomendasi Rancangan Tahap 4B (Rencana Eksekusi)

Berikut urutan langkah kerja yang disarankan untuk **Tahap 4B (Implementasi API Aset)**:

1. **Persiapan Media Storage:**
   - Eksekusi `php artisan storage:link`.
   - Pastikan direktori `storage/app/public/asset-photos` siap menerima upload.
2. **Pembuatan Form Requests:**
   - `StoreAssetRequest.php` & `UpdateAssetRequest.php` (Validasi kode unik, relasi FK aktif, spesifikasi JSON).
   - `UploadAssetPhotoRequest.php` (Validasi `image`, `mimes:jpeg,png,jpg,webp`, `max:5120`).
3. **Pembuatan API Resources:**
   - `AssetResource.php` (Detail aset lengkap untuk Admin IT).
   - `AssetListResource.php` (Daftar aset ringan dengan foto utama dan relasi singkat).
   - `AssetPublicResource.php` (Output tersaring khusus scan QR publik tanpa data privat).
   - `AssetPhotoResource.php` & `AssetHistoryResource.php`.
4. **Implementasi Controller:**
   - `AssetController.php` (CRUD aset dengan `DB::transaction()` dan auto-history).
   - `AssetPhotoController.php` (Upload, delete, switch primary foto).
   - `PublicScanController.php` (Endpoint publik bebas login untuk scan QR).
5. **Pendaftaran Routes pada `routes/api.php`:**
   - Rute publik di bawah prefix `public` dengan throttle.
   - Rute aset terproteksi di bawah middleware `['auth:sanctum', EnsureAccountIsActive::class]`.
6. **Verifikasi dan Pengujian Komprehensif:**
   - Uji transaksi pembuatan aset + auto-history.
   - Uji upload foto + primary switch.
   - Uji scan QR publik via token UUID.
   - Verifikasi immutability riwayat.
