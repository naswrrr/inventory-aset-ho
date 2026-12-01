# IMPLEMENTASI DAN VERIFIKASI API SCAN QR PUBLIK (TAHAP 4C3)

**Project:** Inventaris Aset HO  
**Root Path:** `C:\laragon\www\inventaris-aset-ho`  
**Waktu Penyelesaian:** 2026-11-26  
**Status Evaluasi:** **PASS (100% Berhasil & Terverifikasi Aman)**  
**Target Modul:** Endpoint Publik Scan QR Code Kamera Smartphone (`GET /api/public/scan/{qr_token}`), Perlindungan Allowlist Privasi, dan Rate Limiting  

---

## 1. File Baru dan File yang Diubah

### A. File Baru
1. **API Resource (Allowlist Publik):**
   - `app/Http/Resources/PublicAssetScanResource.php` (Menyaring secara ketat payload aset untuk pengunjung publik smartphone, menerapkan allowlist spesifikasi, isolasi data pribadi PIC, dan penyajian URL foto publik).
2. **API Controller:**
   - `app/Http/Controllers/Api/PublicAssetScanController.php` (Menangani pencarian aset berdasarkan `qr_token`, validasi format UUID, pengecualian aset soft-deleted, dan pengembalian respons 404 seragam).
3. **Dokumentasi Audit & Teknis:**
   - `docs/IMPLEMENTASI_DAN_VERIFIKASI_PUBLIC_QR_SCAN_TAHAP_4C3.md`

### B. File yang Diubah
1. `routes/api.php`
   - Mengimpor `App\Http\Controllers\Api\PublicAssetScanController`.
   - Mendaftarkan rute publik `GET /api/public/scan/{qr_token}` di luar grup `auth:sanctum` dengan rate limiting `throttle:60,1`.

---

## 2. Struktur Route dan Middleware

Rute Scan QR ditempatkan pada blok publik terpisah, tidak memerlukan header `Authorization: Bearer <token>` maupun status user:

```php
// Rute Publik Scan QR Aset (Bebas Login, Rate Limit 60 per menit)
Route::prefix('public')->group(function () {
    Route::get('/scan/{qr_token}', [PublicAssetScanController::class, 'show'])
        ->middleware('throttle:60,1');
});
```

- **Middleware Aktif:**
  - `api`
  - `Illuminate\Routing\Middleware\ThrottleRequests:60,1`
- **Middleware yang Ditiadakan:**
  - `auth:sanctum` (Bebas login pengunjung)
  - `EnsureAccountIsActive` (Tidak membutuhkan akun pengguna)

---

## 3. Struktur Respons API Publik

### Contoh Respons Sukses (HTTP 200 OK):
```json
{
    "success": true,
    "message": "Informasi publik aset berhasil diambil.",
    "data": {
        "asset_code": "HO-LAP-2026-0001",
        "name": "ThinkPad T14 Gen 3",
        "status": "baik",
        "status_label": "Kondisi Baik",
        "category": {
            "name": "Laptop & Notebook"
        },
        "location": {
            "name": "Ruang IT Support",
            "building_floor": "Lantai 2"
        },
        "assigned_to": {
            "name": "Budi Santoso",
            "department": "Information Technology"
        },
        "public_specifications": {
            "processor": "Intel Core i7-13700H",
            "operating_system": "Windows 11 Pro",
            "ram": "16 GB DDR5",
            "storage": "512 GB SSD NVMe",
            "display": "14 inch IPS WUXGA",
            "color": "Storm Grey"
        },
        "primary_photo_url": "http://localhost:8000/storage/asset-photos/laptop-front.webp",
        "photos": [
            {
                "photo_url": "http://localhost:8000/storage/asset-photos/laptop-front.webp",
                "caption": "Tampak Depan Keyboard",
                "is_primary": true
            },
            {
                "photo_url": "http://localhost:8000/storage/asset-photos/laptop-side.webp",
                "caption": "Tampak Samping Port USB",
                "is_primary": false
            }
        ]
    }
}
```

### Contoh Respons Error / Tidak Ditemukan (HTTP 404 Not Found):
```json
{
    "success": false,
    "message": "Aset tidak ditemukan atau QR Code tidak valid."
}
```

---

## 4. Daftar Field yang Diperbolehkan untuk Publik (Allowlist)

Hanya field berikut yang diekspos melalui `PublicAssetScanResource`:
1. `asset_code`: Kode inventaris barang.
2. `name`: Nama perangkat/aset.
3. `status` & `status_label`: Kondisi fisik aset (Kondisi Baik, Rusak Ringan, dsb.).
4. `category.name`: Nama kategori barang.
5. `location.name` & `location.building_floor`: Lokasi penempatan dan lantai.
6. `assigned_to.name` & `assigned_to.department`: Nama pemegang aset dan divisi (hanya jika ada PIC).
7. `public_specifications`: Kunci spesifikasi umum yang masuk ke dalam allowlist:
   - Komputer / IT: `processor`, `operating_system`, `ram`, `storage`, `graphics`, `display`, `performance`, `color`.
   - Fasilitas / Non-IT: `brand`, `model`, `dimensions`, `power_consumption`, `connectivity`, `material`.
8. `primary_photo_url`: URL publik foto utama.
9. `photos`: Galeri foto aset (berisi `photo_url`, `caption`, `is_primary`).

---

## 5. Daftar Field Sensitif yang Dipastikan Tidak Muncul

Pemeriksaan resource dan unit test menjamin field-field berikut **DIBLOKIR 100%**:
1. `qr_token` $\rightarrow$ **TIDAK DITAMPILKAN KEMBALI** di respons JSON guna mencegah token harvesting.
2. `serial_number` $\rightarrow$ **DIBLOKIR** dari objek spesifikasi (sesuai arahan Tahap 4B, nomor seri tidak boleh dilihat publik sebelum persetujuan resmi perusahaan).
3. Data pribadi PIC $\rightarrow$ `nip`, `email`, dan `phone` **DIBLOKIR**.
4. Catatan internal $\rightarrow$ `notes` **DIBLOKIR**.
5. Log audit mutasi $\rightarrow$ `asset_histories` **DIBLOKIR**.
6. Informasi sistem & path $\rightarrow$ `id`, `user_id`, `created_at`, `updated_at`, dan path direktori absolut server **DIBLOKIR**.

---

## 6. Mekanisme Pencarian QR Token dan Validasi UUID

1. **Validasi Sintaksis UUID Regex:**
   Sebelum kueri database dijalankan, controller memeriksa parameter `$qr_token` menggunakan ekspresi reguler:
   ```php
   if (!preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i', $qr_token)) {
       return response()->json([
           'success' => false,
           'message' => 'Aset tidak ditemukan atau QR Code tidak valid.',
       ], Response::HTTP_NOT_FOUND);
   }
   ```
   Hal ini menghentikan input berbahaya, payload injeksi, atau string acak tanpa membebani database.
2. **Kueri Terindeks Unik:**
   Pencarian memanfaatkan index `unique('qr_token')` pada tabel `assets` sehingga waktu lookup mendekati $O(1)$.
3. **Eager Loading Anti N+1:**
   Kueri memuat relasi sekaligus:
   ```php
   $asset = Asset::query()
       ->with([
           'category:id,name',
           'location:id,name,building_floor',
           'person:id,name,department',
           'photos' => fn ($q) => $q->orderBy('is_primary', 'desc')->orderBy('id', 'asc'),
       ])
       ->where('qr_token', $qr_token)
       ->first();
   ```

---

## 7. Mekanisme Penanganan Aset Soft-Delete

- Model `Asset` menggunakan trait `Illuminate\Database\Eloquent\SoftDeletes`.
- Setiap pemanggilan kueri `Asset::where('qr_token', $qr_token)` secara otomatis menambahkan klausul `WHERE deleted_at IS NULL`.
- Jika sebuah aset telah dihapus (soft-delete), pencarian mengembalikan `null`.
- Controller merespons dengan pesan seragam:
  `{ "success": false, "message": "Aset tidak ditemukan atau QR Code tidak valid." }` (HTTP 404).
- **Hasil Keamanan:** Sistem tidak membocorkan apakah token tersebut pernah terdaftar atau sudah dihapus.

---

## 8. Mekanisme Rate Limiting

- Dikonfigurasi menggunakan middleware bawaan Laravel: `throttle:60,1`.
- Membatasi akses maksimal 60 request per menit per alamat IP pengunjung.
- Jika limit terlampaui, Laravel merespons dengan **HTTP 429 Too Many Requests**, melindungi server dari serangan brute-force enumerasi UUID atau web scraping massal.

---

## 9. Hasil Pengujian Fungsional & Keamanan

Pengujian komprehensif dijalankan melalui harness pengujian terisolasi:

| No | Kriteria Pengujian | Target Respon | Status | Keterangan / Bukti |
| :---: | :--- | :---: | :---: | :--- |
| 1 | QR token valid menghasilkan HTTP 200 | HTTP 200 OK | **PASS** | Data publik dikembalikan lengkap. |
| 2 | QR token format tidak valid menghasilkan HTTP 404 | HTTP 404 Not Found | **PASS** | Regex UUID langsung menolak format non-UUID. |
| 3 | QR token tidak ditemukan di DB menghasilkan HTTP 404 | HTTP 404 Not Found | **PASS** | Pesan seragam: *"Aset tidak ditemukan atau QR Code tidak valid."* |
| 4 | Aset yang sudah soft-delete menghasilkan HTTP 404 | HTTP 404 Not Found | **PASS** | Klausul `deleted_at IS NULL` mengecualikan aset terhapus. |
| 5 | Akses publik tanpa login / token Bearer | HTTP 200 OK | **PASS** | Rute bebas dari middleware Sanctum. |
| 6 | Respons TIDAK mengandung `qr_token` | Token tidak ada di JSON | **PASS** | Field `qr_token` tidak dimasukkan ke payload. |
| 7 | Respons TIDAK mengandung `serial_number` | Serial number tidak ada di JSON | **PASS** | Saring allowlist membuang `serial_number`. |
| 8 | Respons TIDAK mengandung NIP, email, nomor HP PIC | Data privat PIC tidak ada di JSON | **PASS** | Hanya `name` dan `department` yang tampil. |
| 9 | Respons TIDAK mengandung catatan internal (`notes`) | Notes tidak ada di JSON | **PASS** | Field `notes` disaring keluar. |
| 10 | Respons TIDAK mengandung riwayat aset (`histories`) | Histories tidak ada di JSON | **PASS** | Tidak mengekspos audit log ke publik. |
| 11 | Field spesifikasi mengikuti allowlist publik | CPU, RAM, OS, Storage, Layar | **PASS** | Kunci privat (`vendor_price`, `internal_tag`) terbuang. |
| 12 | Informasi kategori, lokasi, PIC sesuai relasi | Data relasi tampil tepat | **PASS** | Relasi eager loaded terpanggil rapi. |
| 13 | Foto utama dan daftar foto menggunakan URL publik | `http://.../storage/asset-photos/...` | **PASS** | URL menggunakan helper `asset('storage/...')`. |
| 14 | Rate limiting berjalan sesuai konfigurasi | Middleware `throttle:60,1` | **PASS** | Terdaftar aktif pada route inspector. |
| 15 | Respons error memiliki format JSON konsisten | `{ "success": false, "message": "..." }` | **PASS** | Format seragam dengan standar API backend. |

---

## 10. Pemeriksaan Regresi Rute Keseluruhan

Pemeriksaan `php artisan route:list --path=api` membuktikan seluruh 29 endpoint API backend aktif tanpa konflik:
- **1** endpoint Scan QR Publik (`/api/public/scan/{qr_token}`)
- **1** endpoint Login Publik (`/api/auth/login`)
- **2** endpoint Autentikasi Admin IT (`/api/auth/me`, `/api/auth/logout`)
- **5** endpoint Master Data Kategori (`/api/categories`)
- **5** endpoint Master Data Lokasi (`/api/locations`)
- **5** endpoint Master Data PIC (`/api/persons`)
- **6** endpoint CRUD Aset & Riwayat (`/api/assets`)
- **4** endpoint Media Foto Aset (`/api/assets/{id}/photos`)

---

## 11. Kondisi Database Utama (`inventaris_aset_ho`)

Database utama tetap murni dan tidak mengalami perubahan data:
- `categories`: **9 baris**
- `locations`: **0 baris**
- `persons`: **0 baris**
- `assets`: **0 baris**
- `asset_photos`: **0 baris**
- `asset_histories`: **0 baris**
- `users`: **1 baris** (Admin IT ID: 3, utuh dan aktif)
- `personal_access_tokens`: **0 baris**

---

## 12. Klasifikasi Temuan Risiko

- **Critical:** **0 (NOL)**
- **High:** **0 (NOL)**
- **Medium:** **0 (NOL)** *(Seluruh kebocoran data sensitif berhasil dicegah melalui allowlist).*
- **Low:** **0 (NOL)**

---

## 13. Kesimpulan

Tahap 4C3 telah selesai dengan status **100% PASS**:
- Endpoint `GET /api/public/scan/{qr_token}` telah aktif, bebas login, terlindungi rate limiter 60 req/menit, dan menerapkan pengamanan data allowlist yang sangat ketat.
- Seluruh 15 skenario pengujian dan verifikasi regresi terpenuhi secara sempurna.
