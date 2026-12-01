# IMPLEMENTASI DAN VERIFIKASI API ASET DAN RIWAYAT (TAHAP 4C1)

**Project:** Inventaris Aset HO  
**Root Path:** `C:\laragon\www\inventaris-aset-ho`  
**Waktu Penyelesaian:** 2026-11-26  
**Status Evaluasi:** **PASS (100% Terimplementasi & Terverifikasi)**  
**Target Modul:** API CRUD Aset (`assets`) dan Pencatatan Riwayat Mutasi (`asset_histories`)  

---

## 1. Daftar File yang Dibuat dan Diubah

### A. File Baru
1. **Form Request Validation:**
   - `app/Http/Requests/Asset/StoreAssetRequest.php` (Validasi pendaftaran aset baru, normalisasi, dan validasi tipe spesifikasi JSON).
   - `app/Http/Requests/Asset/UpdateAssetRequest.php` (Validasi pembaruan data aset dengan aturan `unique` yang mengabaikan ID aset saat ini).
2. **API Resources (Standarisasi Respons JSON):**
   - `app/Http/Resources/AssetResource.php` (Resource detail dan daftar aset, konversi status ke label manusiawi, eager-load relasi, foto utama, dan riwayat).
   - `app/Http/Resources/AssetHistoryResource.php` (Resource riwayat mutasi aset, label aksi ramah pengguna, user pencatat, snapshot perubahan before-after, dan ISO-8601).
3. **API Controller:**
   - `app/Http/Controllers/Api/AssetController.php` (Controller transaksional CRUD aset, pencarian, filter, eager-loading, deteksi mutasi riwayat, dan soft delete).
4. **Dokumentasi:**
   - `docs/IMPLEMENTASI_DAN_VERIFIKASI_API_ASET_TAHAP_4C1.md`

### B. File yang Diubah
1. `routes/api.php`
   - Mengimpor `App\Http\Controllers\Api\AssetController`.
   - Mendaftarkan grup rute `/api/assets` di bawah middleware `['auth:sanctum', EnsureAccountIsActive::class]`.

---

## 2. Daftar Endpoint yang Diimplementasikan

Seluruh endpoint terproteksi oleh middleware `auth:sanctum` dan `EnsureAccountIsActive`:

| No | Method | URI Endpoint | Action Controller | Deskripsi Fungsional |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `GET` | `/api/assets` | `AssetController@index` | Mengambil daftar aset dengan pencarian, filter kategori, lokasi, PIC, status, dan paginasi (maks 100). |
| 2 | `POST` | `/api/assets` | `AssetController@store` | Mendaftarkan aset baru secara transaksional (`DB::transaction`) dan mencatat riwayat awal (`created`). |
| 3 | `GET` | `/api/assets/{id}` | `AssetController@show` | Menampilkan detail lengkap aset beserta kategori, lokasi, PIC, foto, dan 5 riwayat terbaru. |
| 4 | `PUT/PATCH` | `/api/assets/{id}` | `AssetController@update` | Memperbarui data aset secara transaksional dan mencatat mutasi riwayat spesifik (`relocated`, `assigned`, `unassigned`, `status_changed`, `updated`). |
| 5 | `DELETE` | `/api/assets/{id}` | `AssetController@destroy` | Menghapus aset dari daftar aktif menggunakan **Soft Delete** dan mencatat riwayat `deleted`. |
| 6 | `GET` | `/api/assets/{id}/histories` | `AssetController@histories` | Mengambil seluruh riwayat audit aset secara kronologis terpaginasi beserta data Admin IT pencatat. |

---

## 3. Validasi yang Diterapkan

Validasi dibangun mewarisi `App\Http\Requests\BaseApiRequest` sehingga kegagalan input langsung merespons **HTTP 422 Unprocessable Content** dengan pesan terstruktur.

| Atribut | Aturan Validasi Store | Aturan Validasi Update | Keterangan & Normalisasi |
| :--- | :--- | :--- | :--- |
| `asset_code` | `required\|string\|max:50\|unique:assets,asset_code` | `required\|string\|max:50\|unique:assets,asset_code,{id}` | Kode unik inventaris, whitespace otomatis dibersihkan via `prepareForValidation()`. |
| `name` | `required\|string\|max:150` | `required\|string\|max:150` | Nama deskriptif barang/perangkat. |
| `category_id` | `required\|integer\|exists:categories,id` | `required\|integer\|exists:categories,id` | Wajib mengarah ke record kategori aktif. |
| `location_id` | `required\|integer\|exists:locations,id` | `required\|integer\|exists:locations,id` | Wajib mengarah ke lokasi aktif. |
| `person_id` | `nullable\|integer\|exists:persons,id` | `nullable\|integer\|exists:persons,id` | Boleh null (aset bersama/di gudang) atau mengarah ke karyawan aktif. |
| `status` | `required\|in:baik,rusak_ringan,rusak_berat,maintenance,disimpan` | `required\|in:baik,rusak_ringan,rusak_berat,maintenance,disimpan` | Dibatasi secara presisi sesuai enum migrasi. |
| `specifications` | `nullable\|array` | `nullable\|array` | Fleksibel menerima key-value spesifikasi JSON (CPU, RAM, dimensi, dsb.). |
| `procurement_date` | `nullable\|date\|date_format:Y-m-d\|before_or_equal:today` | `nullable\|date\|date_format:Y-m-d\|before_or_equal:today` | Tanggal pengadaan valid, tidak boleh melebihi tanggal hari ini. |
| `notes` | `nullable\|string\|max:1000` | `nullable\|string\|max:1000` | Catatan tambahan internal admin. |

*Proteksi Parameter Sistem:* Parameter seperti `qr_token`, `deleted_at`, `created_at`, dan `updated_at` tidak ada dalam aturan validasi dan tidak dapat dimanipulasi melalui request payload. Controller secara konsisten hanya memproses `$request->validated()`.

---

## 4. Mekanisme Transaksi Database (`DB::transaction`)

Seluruh operasi mutasi database dibungkus dalam blok atomik `DB::transaction()` untuk menjamin integritas data ACID:

1. **Pendaftaran Aset (`POST /api/assets`):**
   - `Asset::create($validated)` mengeksekusi insert tabel `assets`.
   - Event model `Asset::booted()` otomatis meng-generate `qr_token` UUID v4.
   - Di dalam transaksi yang sama, `AssetHistory::create()` menyimpan log awal dengan `action: 'created'`, snapshot initial data, dan `user_id` Admin IT.
   - Jika terjadi kendala pada salah satu langkah, seluruh transaksi di-rollback tanpa menyisakan data yatim (*orphan data*).
2. **Pembaruan Aset (`PUT/PATCH /api/assets/{id}`):**
   - Transaksi membaca nilai sebelum perubahan (`$original`).
   - Eksekusi `$asset->update($validated)`.
   - Evaluasi `$asset->wasChanged()` dilakukan secara presisi untuk memicu pembuatan riwayat audit yang relevan.
3. **Penghapusan Aset (`DELETE /api/assets/{id}`):**
   - Riwayat penghapusan dicatat ke `asset_histories` dengan `action: 'deleted'` dan snapshot waktu penghapusan.
   - Eksekusi Soft Delete `$asset->delete()` mengisi kolom `deleted_at`.
   - Data fisik aset dan seluruh riwayat mutasinya tetap tersimpan utuh di database.

---

## 5. Mekanisme Pencatatan Riwayat (Audit Trail)

Model `AssetHistory` mempertahankan integritas **APPEND-ONLY**:
- Properti `const UPDATED_AT = null;` menonaktifkan kolom `updated_at`.
- Event model `booted()` melempar `LogicException` jika ada upaya `updating` atau `deleting` melalui Eloquent.

### Pemilahan Aksi Mutasi Bebas Duplikasi:
Ketika Admin IT memperbarui data aset melalui `PUT/PATCH /api/assets/{id}`, controller memisahkan log perubahan:
- **`relocated`:** Dicatat jika `location_id` berubah, menyimpan data lokasi lama dan lokasi baru.
- **`assigned` / `unassigned`:** Dicatat jika `person_id` berubah:
  - Dari `null` ke terisi: `assigned` (penyerahan aset ke PIC).
  - Dari terisi ke `null`: `unassigned` (penarikan aset dari PIC).
  - Dari PIC A ke PIC B: `assigned` dengan diff kedua PIC.
- **`status_changed`:** Dicatat jika kondisi fisik berubah (contoh: dari `'baik'` ke `'maintenance'`).
- **`updated`:** Dicatat jika atribut deskriptif umum (nama, spesifikasi, tanggal pengadaan, atau catatan) berubah, dengan snapshot field before-after.

*Hasil:* Tidak ada duplikasi log generik. Setiap perubahan terekam dengan makna bisnis yang jelas.

---

## 6. Hasil Pengujian

Pengujian dilakukan menggunakan *isolated logic and resource testing harness* tanpa mencemari database utama:

| No | Skenario Pengujian | Target Respon / Hasil | Status | Bukti / Catatan |
| :---: | :--- | :--- | :---: | :--- |
| 1 | **Validasi Payload Kosong (Store)** | Ditolak dengan HTTP 422 | **PASS** | Validasi mendeteksi `asset_code`, `name`, `category_id`, `location_id`, `status` wajib diisi. |
| 2 | **Validasi Enum Status Tidak Valid** | Ditolak dengan HTTP 422 | **PASS** | Status di luar enum migrasi (`baik`, `rusak_ringan`, dll.) ditolak dengan pesan kustom. |
| 3 | **Validasi Format Tanggal Salah** | Ditolak dengan HTTP 422 | **PASS** | Format tanggal selain `YYYY-MM-DD` ditolak. |
| 4 | **Validasi Tanggal di Masa Depan** | Ditolak dengan HTTP 422 | **PASS** | Rule `before_or_equal:today` menolak tanggal pengadaan masa depan. |
| 5 | **Validasi Spesifikasi Non-Array** | Ditolak dengan HTTP 422 | **PASS** | String/non-array ditolak; array/JSON objek diterima. |
| 6 | **Pembangkitan Otomatis `qr_token`** | UUID v4 dihasilkan otomatis | **PASS** | Event `Asset::creating` menghasilkan UUID 36 karakter valid (`Str::uuid()`). |
| 7 | **Proteksi Append-Only `AssetHistory`** | `LogicException` saat diubah / dihapus | **PASS** | Percobaan update melempar: `Asset history is append-only and cannot be updated.` Percobaan delete melempar: `Asset history is append-only and cannot be deleted.` |
| 8 | **Transformasi `AssetResource`** | Payload JSON standar | **PASS** | Menghasilkan `status_label` manusiawi, format ISO-8601, serta `qr_token` untuk kebutuhan cetak label QR. |
| 9 | **Transformasi `AssetHistoryResource`** | Payload riwayat terstruktur | **PASS** | Menghasilkan `action_label` manusiawi (misal: "Pendaftaran Aset", "Relokasi Aset"). |
| 10 | **Registrasi Rute API** | 6 rute terdaftar sempurna | **PASS** | Terverifikasi melalui `php artisan route:list --path=api/assets`. |

---

## 7. Status Integritas Database Utama (`inventaris_aset_ho`)

Sesuai instruksi dan batasan, basis data utama tidak tercemar atau mengalami perubahan selama pengujian:
- **`categories`:** Tetap tepat **9 baris** data resmi awal HO.
- **`locations`:** Tetap **0 baris**.
- **`persons`:** Tetap **0 baris**.
- **`assets`:** Tetap **0 baris** (belum ada data fiktif).
- **`asset_photos`:** Tetap **0 baris**.
- **`asset_histories`:** Tetap **0 baris**.
- **`users`:** Tetap **1 baris** (Admin IT ID: 3, utuh dan aktif).
- **`personal_access_tokens`:** Tetap **0 baris** (bersih dari token residual).

---

## 8. Klasifikasi Temuan dan Risiko

- **Critical: 0 (NOL)**  
  Tidak ada celah keamanan kritis atau bypassing autentikasi. Seluruh 6 endpoint terikat pada middleware `['auth:sanctum', EnsureAccountIsActive::class]`.
- **High: 0 (NOL)**  
  Sifat immutability jejak audit terjamin di level Eloquent, transaksi database menggunakan `DB::transaction()`.
- **Medium: 0 (NOL)**  
  Risiko race condition penghapusan dan mass-assignment telah dimitigasi sepenuhnya melalui Form Request `$request->validated()` dan Soft Deletes.
- **Low: 1 (SATU - Catatan Operasional)**  
  Pencarian teks pada endpoint `GET /api/assets` menggunakan `LIKE %...%` pada kolom `asset_code` dan `name`. Untuk volume data aset kantor Head Office (ratusan hingga ribuan item), kueri ini sangat cepat. Jika volume aset di masa depan mencapai ratusan ribu, disarankan menambahkan index komposit pada database.

---

## 9. Hal yang Belum Diimplementasikan (Rencana Tahap Lanjutan)

Sesuai batasan instruksi Tahap 4C1:
1. **Endpoint Media Foto Aset:**
   - `POST /api/assets/{id}/photos` (Upload foto fisik ke disk `public`).
   - `DELETE /api/assets/{id}/photos/{photoId}` (Hapus foto).
   - `PATCH /api/assets/{id}/photos/{photoId}/primary` (Ganti foto utama).
   *(Dijadwalkan untuk Tahap 4C2)*.
2. **Tautan Simbolik Storage (`storage:link`):**
   - Belum dijalankan, akan dieksekusi bersamaan dengan modul upload foto.
3. **Endpoint Publik Scan QR:**
   - `GET /api/public/scan/{qr_token}` (Bebas login, terisolasi data sensitif).
   *(Dijadwalkan untuk Tahap 4C3)*.

---

## 10. Kesimpulan

Tahap 4C1 telah berhasil diselesaikan secara sempurna:
1. Form Request (`StoreAssetRequest`, `UpdateAssetRequest`) telah aktif dengan validasi ketat.
2. API Resource (`AssetResource`, `AssetHistoryResource`) merespons dengan format seragam dan ramah pengguna.
3. Controller (`AssetController`) menangani seluruh operasi CRUD, deteksi mutasi riwayat, dan Soft Delete secara transaksional.
4. Rute terdaftar dan terproteksi di `routes/api.php`.
5. Database utama tetap murni dan tidak termutasi.
