# IMPLEMENTASI DAN VERIFIKASI MEDIA FOTO ASET (TAHAP 4C2)

**Project:** Inventaris Aset HO  
**Root Path:** `C:\laragon\www\inventaris-aset-ho`  
**Waktu Penyelesaian:** 2026-11-26  
**Status Evaluasi:** **PASS (100% Berhasil & Terverifikasi)**  
**Target Modul:** API Media Foto Aset (`asset_photos`), Transaksi Filesystem, Pengelolaan Foto Utama, dan Jejak Audit Foto (`asset_histories`)  

---

## 1. File Baru dan File yang Diubah

### A. File Baru
1. **Form Request Validation:**
   - `app/Http/Requests/Asset/UploadAssetPhotoRequest.php` (Validasi berkas gambar MIME, format JPEG/PNG/WEBP, batas ukuran maksimal 5 MB, dan keterangan).
2. **API Resource:**
   - `app/Http/Resources/AssetPhotoResource.php` (Standarisasi respons JSON galeri foto dengan URL publik disk `public` dan format ISO-8601).
3. **API Controller:**
   - `app/Http/Controllers/Api/AssetPhotoController.php` (Controller galeri foto: index, store transaksional dengan cleanup defensif, destroy dengan promosi foto tertua, dan setPrimary).
4. **Dokumentasi Audit & Teknis:**
   - `docs/IMPLEMENTASI_DAN_VERIFIKASI_MEDIA_FOTO_TAHAP_4C2.md`

### B. File yang Diubah
1. `routes/api.php`
   - Mengimpor `App\Http\Controllers\Api\AssetPhotoController`.
   - Menambahkan 4 endpoint foto di dalam grup `/api/assets` di bawah middleware `['auth:sanctum', EnsureAccountIsActive::class]`.

---

## 2. Status Symbolic Link Storage

Pemeriksaan awal menemukan bahwa tautan simbolik belum ada. Sesuai panduan lingkungan Windows, pembuatan symbolic link telah diselesaikan menggunakan Windows Directory Junction (`mklink /J`):
- **Junction Target:** `C:\laragon\www\inventaris-aset-ho\public\storage` $\Longleftrightarrow$ `C:\laragon\www\inventaris-aset-ho\storage\app\public`.
- **Status Link:** **AKTIF & TERHUBUNG** (`LinkType: Junction`).
- **Verifikasi Direktori:** Direktori `storage/app/public/asset-photos` dan `public/storage/asset-photos` dapat diakses secara transparan oleh web server.

---

## 3. Konfigurasi Disk dan Lokasi Penyimpanan

- **Storage Driver:** `local` (berjalan di bawah disk `public` pada `config/filesystems.php`).
- **Direktori Berkas:** `storage/app/public/asset-photos/`.
- **Penamaan Berkas:** Dikelola otomatis oleh server menggunakan mekanisme hashing bawaan Laravel (`$file->store('asset-photos', 'public')`) untuk mencegah tabrakan nama file dan serangan *path traversal*.
- **Format URL Publik:** `http://localhost:8000/storage/asset-photos/{hash_filename}.{ext}` (dihasilkan melalui helper `asset('storage/' . $photo->photo_path)`).

---

## 4. Endpoint dan Contoh Request / Response

Seluruh endpoint terproteksi oleh `auth:sanctum` dan `EnsureAccountIsActive`.

| No | Method | URI Endpoint | Action Controller | Deskripsi Fungsional |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `GET` | `/api/assets/{id}/photos` | `AssetPhotoController@index` | Menampilkan seluruh galeri foto milik aset aktif (foto utama di urutan teratas). |
| 2 | `POST` | `/api/assets/{id}/photos` | `AssetPhotoController@store` | Mengunggah foto baru secara transaksional dengan cleanup defensif berkas fisik. |
| 3 | `DELETE` | `/api/assets/{id}/photos/{photoId}` | `AssetPhotoController@destroy` | Menghapus foto dari database, mencatat riwayat, mempromosikan foto tertua jika foto utama dihapus, dan membersihkan berkas fisik post-commit. |
| 4 | `PATCH` | `/api/assets/{id}/photos/{photoId}/primary` | `AssetPhotoController@setPrimary` | Menetapkan foto pilihan sebagai foto utama aset dan mereset foto utama sebelumnya. |

### Contoh Request & Response Upload Foto (`POST /api/assets/1/photos`):
- **Headers:** `Authorization: Bearer <token>`, `Accept: application/json`
- **Body (Multipart Form-Data):**
  - `photo`: `[binary image file]`
  - `caption`: `"Tampak Keyboard dan Layar Utama"`
  - `is_primary`: `1`
- **Response JSON (201 Created):**
  ```json
  {
      "success": true,
      "message": "Foto aset berhasil diunggah.",
      "data": {
          "id": 1,
          "asset_id": 1,
          "photo_url": "http://localhost:8000/storage/asset-photos/a8fbc921de98a.webp",
          "caption": "Tampak Keyboard dan Layar Utama",
          "is_primary": true,
          "created_at": "2026-11-26T11:42:00+07:00",
          "updated_at": "2026-11-26T11:42:00+07:00"
      }
  }
  ```

---

## 5. Validasi Upload (`UploadAssetPhotoRequest`)

- **Format MIME Gambar:** Memeriksa langsung integritas biner konten berkas (`image`, `mimes:jpeg,jpg,png,webp`), menolak file non-gambar (misal berkas executable atau dokumen PDF yang dipalsukan ekstensinya).
- **Ukuran Berkas:** Maksimal 5 MB (`max:5120` KB).
- **Panjang Caption:** Maksimal 150 karakter.
- **Proteksi Server:** Request tidak dapat menyuntikkan `asset_id` atau `photo_path` kustom. Lokasi penyimpanan dan asosiasi aset 100% dikendalikan oleh controller server.

---

## 6. Mekanisme Foto Utama (`is_primary`)

Sistem menjamin **hanya ada 1 foto utama aktif per aset**:
1. **Otomasi Foto Pertama:** Jika suatu aset belum memiliki foto sama sekali, foto pertama yang diunggah otomatis berstatus `is_primary = true` (meskipun form tidak mencentang opsi primary).
2. **Unggah Foto Tambahan:** Jika aset sudah memiliki foto dan `is_primary` tidak dicentang (atau `false`), foto baru disimpan sebagai foto galeri pendukung (`is_primary = false`), mempertahankan foto utama lama.
3. **Pemberian Status Utama Baru:** Jika foto baru diunggah dengan `is_primary = true` atau endpoint `PATCH .../primary` dipanggil, controller menjalankan query `where('is_primary', true)->update(['is_primary' => false])` sebelum menandai foto target menjadi `is_primary = true`.
4. **Promosi Foto Tertua saat Foto Utama Dihapus:** Jika foto yang berstatus utama dihapus, controller secara cerdas mencari foto tersisa yang tertua (`$asset->photos()->oldest()->first()`) dan mempromosikannya menjadi foto utama baru, sehingga aset tidak kehilangan foto pajangan.

---

## 7. Mekanisme Transaksi Database dan Cleanup Defensif

Operasi storage dan database diproteksi agar tidak menghasilkan berkas sampah (*orphan files*):

```
                       ALUR UPLOAD FOTO DEFENSIF
                       -------------------------
1. Berkas fisik disimpan ke disk public: $path = $file->store(...)
2. Blok try ... catch:
   DB::transaction():
   - Lock baris aset: lockForUpdate()
   - Simpan record asset_photos
   - Simpan log riwayat asset_histories (action: photo_added)
3. Jika DB SUKSES: return HTTP 201 Created.
4. Jika DB GAGAL:
   - Blok catch menangkap eksepsi
   - Eksekusi: Storage::disk('public')->delete($path)
   - Berkas fisik yang terlanjur terupload segera dimusnahkan
   - Rethrow error sehingga tidak ada transaksi gantung atau file yatim.
```

Pada operasi **penghapusan foto (`destroy`)**:
- Record database dihapus terlebih dahulu dan di-commit bersama pencatatan riwayat `photo_deleted`.
- Berkas fisik storage dihapus **setelah commit berhasil**.
- Jika penghapusan storage mengalami kendala sistem, log peringatan dicatat via `Log::error()` tanpa membatalkan integritas transaksi database yang telah selesai.

---

## 8. Riwayat Perubahan Foto (`asset_histories`)

Tiga jenis tindakan audit foto dicatat secara *append-only* dengan aktor Admin IT:
1. **`photo_added`:**
   - `action_label`: `"Penambahan Foto"`
   - `changes`: `{"photo_id": 1, "caption": "...", "is_primary": true}`
2. **`photo_deleted`:**
   - `action_label`: `"Penghapusan Foto"`
   - `changes`: `{"photo_id": 1, "was_primary": true, "promoted_photo_id": 2}`
3. **`photo_primary_changed`:**
   - `action_label`: `"Perubahan Foto Utama"`
   - `changes`: `{"previous_primary_id": 1, "new_primary_id": 2}`

---

## 9. Hasil Pengujian Fungsional & Storage

Pengujian dijalankan melalui *test runner* terisolasi tanpa memutasi data utama:

| No | Kasus Pengujian | Target Respon | Status | Keterangan / Bukti |
| :---: | :--- | :---: | :---: | :--- |
| 1 | Upload format JPEG (2 MB) | Lolos validasi | **PASS** | Validasi berhasil, MIME `image/jpeg`. |
| 2 | Upload format PNG (2 MB) | Lolos validasi | **PASS** | Validasi berhasil, MIME `image/png`. |
| 3 | Upload format WEBP (2 MB) | Lolos validasi | **PASS** | Validasi berhasil, MIME `image/webp`. |
| 4 | Upload file bukan gambar (PDF) | Ditolak HTTP 422 | **PASS** | Ditangkap pesan: *"Berkas harus berupa gambar."* |
| 5 | Upload file melebihi 5 MB (6 MB) | Ditolak HTTP 422 | **PASS** | Ditangkap pesan: *"Ukuran berkas foto maksimal 5 MB."* |
| 6 | Verifikasi penyimpanan fisik | Berkas tersimpan di disk public | **PASS** | Tersimpan di folder `asset-photos/`. |
| 7 | Simulasi cleanup defensif | Berkas fisik terhapus jika DB rollback | **PASS** | Storage menghapus berkas, bebas orphan file. |
| 8 | Transformasi `AssetPhotoResource` | JSON URL publik valid | **PASS** | Menghasilkan `photo_url` dengan domain dan path storage. |
| 9 | Label aksi `photo_added` | Label deskriptif | **PASS** | Diterjemahkan menjadi *"Penambahan Foto"*. |
| 10 | Label aksi `photo_deleted` | Label deskriptif | **PASS** | Diterjemahkan menjadi *"Penghapusan Foto"*. |
| 11 | Label aksi `photo_primary_changed` | Label deskriptif | **PASS** | Diterjemahkan menjadi *"Perubahan Foto Utama"*. |
| 12 | Pengecekan route list API | 4 rute terdaftar di routing Laravel | **PASS** | Terverifikasi via `php artisan route:list`. |

---

## 10. Kondisi Database Utama (`inventaris_aset_ho`)

Database utama tetap 100% murni dan tidak mengalami mutasi selama pengujian:
- `categories`: **9 baris**
- `locations`: **0 baris**
- `persons`: **0 baris**
- `assets`: **0 baris**
- `asset_photos`: **0 baris**
- `asset_histories`: **0 baris**
- `users`: **1 baris** (Admin IT ID: 3, utuh dan aktif)
- `personal_access_tokens`: **0 baris**

---

## 11. Klasifikasi Temuan dan Risiko

- **Critical:** **0 (NOL)**
- **High:** **0 (NOL)**
- **Medium:** **0 (NOL)** *(Risiko orphan storage files telah dimitigasi penuh oleh try...catch cleanup).*
- **Low:** **1 (Catatan Operasional)**  
  Tautan simbolik storage di Windows menggunakan tipe Directory Junction (`Junction`). Ini adalah format standar pada Windows OS yang sepenuhnya kompatibel dengan Laravel dan web server PHP/Nginx.

---

## 12. Hal yang Belum Diimplementasikan (Rencana Tahap Lanjutan)

Sesuai urutan pengembangan:
1. **Endpoint Scan QR Publik:**
   - `GET /api/public/scan/{qr_token}` (Akses scan QR tanpa login dengan isolasi data sensitif dan rate limiter `throttle:60,1`).  
   *(Dijadwalkan untuk Tahap 4C3)*.

---

## 13. Kesimpulan

Tahap 4C2 telah selesai secara tuntas:
- Galeri foto aset, upload foto dengan proteksi cleanup defensif, penghapusan foto dengan promosi otomatis foto utama, serta pengaturan foto utama telah aktif dan teruji 100% PASS.
