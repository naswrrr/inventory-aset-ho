# LAPORAN PENGUJIAN EDGE CASE, KEAMANAN, DAN INTEGRITAS TRANSAKSI (TAHAP 5B)

**Project:** `inventaris-aset-ho`  
**Lokasi Project:** `C:\laragon\www\inventaris-aset-ho`  
**Tanggal Pengujian:** 26 November 2026  
**Status Evaluasi:** **100% PASS (90 dari 90 Skenario Lolos)**  
**Cakupan Endpoint:** **29 Endpoint REST API + Edge Cases & Security Gate**  
**Dokumen Acuan:**
- [`docs/PENGUJIAN_INTEGRASI_API_TAHAP_4F.md`](file:///c:/laragon/www/inventaris-aset-ho/docs/PENGUJIAN_INTEGRASI_API_TAHAP_4F.md)
- [`docs/PENGUJIAN_LANJUTAN_8_ENDPOINT_TAHAP_5A.md`](file:///c:/laragon/www/inventaris-aset-ho/docs/PENGUJIAN_LANJUTAN_8_ENDPOINT_TAHAP_5A.md)
- [`docs/AUDIT_FINAL_KESIAPAN_SERAH_TERIMA_BACKEND_TAHAP_4G.md`](file:///c:/laragon/www/inventaris-aset-ho/docs/AUDIT_FINAL_KESIAPAN_SERAH_TERIMA_BACKEND_TAHAP_4G.md)

---

## 1. Tujuan Pengujian

Pengujian Tahap 5B bertujuan untuk memvalidasi ketahanan backend Laravel pada kondisi ekstrem, celah keamanan, batas rate limiting, konsistensi data transaksi, dan mitigasi kegagalan penyimpanan media:
1. **Keamanan & Rate Limiting:** Memverifikasi pembatasan permintaan berulang pada endpoint autentikasi (`POST /api/auth/login`) dan endpoint scan publik (`GET /api/public/scan/{qr_token}`).
2. **Kerahasiaan Data Publik:** Memastikan mekanisme allowlist pada `PublicAssetScanResource` secara konsisten membuang atribut sensitif seperti serial number, harga vendor/pembelian, kontak privat PIC, catatan internal, dan identitas token.
3. **Integritas Transaksi Database:** Memverifikasi bahwa rollback atomik (`DB::transaction`) berjalan sempurna dan tidak meninggalkan *orphan records* apabila terjadi kegagalan sistem saat pendaftaran aset maupun mutasi status.
4. **Konsistensi Filesystem & Defensive Cleanup:** Memverifikasi bahwa berkas fisik foto aset yang sempat diunggah ke storage otomatis dihapus (*unlink*) apabila transaksi database mengalami interupsi atau kegagalan.
5. **Kesesuaian CORS Preflight:** Memverifikasi respons preflight HTTP `OPTIONS` untuk metode mutasi `POST`, `PUT`, `PATCH`, dan `DELETE`.
6. **Ketahanan Validasi Input:** Memastikan batas maksimal string, format tanggal, enum status, dan relasi foreign key menolak muatan tidak valid dengan respons seragam HTTP `422 Unprocessable Content`.

---

## 2. Rincian 19 Skenario Tambahan (Grup H: H.1 s/d H.19)

Pengujian diimplementasikan pada metode `testEdgeCaseAndSecurityGroup()` di dalam file [`tests/Feature/ApiIntegrationTest.php`](file:///c:/laragon/www/inventaris-aset-ho/tests/Feature/ApiIntegrationTest.php):

| Kode | Area Pengujian | Target Endpoint | Skenario Uji | Ekspektasi | Hasil |
|:---:|---|---|---|---|:---:|
| **H.1** | Rate Limiting | `POST /api/auth/login` | 5 percobaan login gagal berturut-turut | Request ke-6 ditolak dengan HTTP 429 Too Many Requests | **PASS** |
| **H.2** | Rate Limiting | `POST /api/auth/login` | Reset limit window / cache flush | Login kembali dapat memproses kredensial normal (HTTP 200) | **PASS** |
| **H.3** | Rate Limiting | `GET /api/public/scan/{token}` | 60 permintaan scan berulang dalam 1 menit | Request ke-61 ditolak dengan HTTP 429 Too Many Requests | **PASS** |
| **H.4** | Privasi Data | `GET /api/public/scan/{token}` | Spesifikasi aset memuat data sensitif (serial, harga, MAC, GPS) | Allowlist hanya meloloskan spek publik; atribut sensitif 100% dibuang | **PASS** |
| **H.5** | Privasi Data | `GET /api/public/scan/{token}` | PIC memiliki NIP, email, nomor HP, status aktif | Respons publik hanya memuat `name` & `department`; data privat 100% disembunyikan | **PASS** |
| **H.6** | Privasi Data | `GET /api/public/scan/{token}` | Pemeriksaan root payload respons publik | Root respons bersih dari `id`, `qr_token`, `notes`, `procurement_date`, `histories` | **PASS** |
| **H.7** | Transaksi DB | `POST /api/assets` | Kegagalan sistem saat penulisan `AssetHistory` awal | Transaksi di-rollback atomik; record `Asset` batal tersimpan di DB | **PASS** |
| **H.8** | Transaksi DB | `PUT /api/assets/{id}` | Kegagalan sistem saat penulisan mutasi riwayat relokasi | Transaksi di-rollback atomik; nilai lokasi dan nama lama dipertahankan | **PASS** |
| **H.9** | File Cleanup | `POST /api/assets/{id}/photos` | Transaksi DB gagal setelah berkas fisik tersimpan | Defensive cleanup otomatis menghapus berkas di storage; tidak ada file yatim | **PASS** |
| **H.10**| Foto Utama | `POST /api/assets/{id}/photos` | Upload foto baru dengan flag `is_primary: true` | Foto baru otomatis menjadi primary dan me-reset status foto lama jadi non-primary | **PASS** |
| **H.11**| CORS Preflight| `OPTIONS /api/assets` | Preflight HTTP OPTIONS untuk metode `POST` | Respons HTTP 204 No Content + `Access-Control-Allow-Origin: *` | **PASS** |
| **H.12**| CORS Preflight| `OPTIONS /api/assets/{id}` | Preflight HTTP OPTIONS untuk metode `PUT/PATCH` | Respons HTTP 204 No Content | **PASS** |
| **H.13**| CORS Preflight| `OPTIONS /api/assets/{id}` | Preflight HTTP OPTIONS untuk metode `DELETE` | Respons HTTP 204 No Content | **PASS** |
| **H.14**| Validasi Input | `POST /api/assets` | Input nilai status kondisi di luar enum (`hancur_lebur`) | Ditolak HTTP 422 Unprocessable Content (`status.in`) | **PASS** |
| **H.15**| Validasi Input | `POST /api/assets` | Input tanggal pengadaan masa depan (`2099-12-31`) | Ditolak HTTP 422 Unprocessable Content (`before_or_equal:today`) | **PASS** |
| **H.16**| Validasi Input | `POST /api/assets` | Input relasi `category_id` dan `location_id` non-eksisten | Ditolak HTTP 422 Unprocessable Content (`exists:categories,id`) | **PASS** |
| **H.17**| Validasi Input | `POST /api/assets` | Input panjang kode aset > 50 dan nama > 150 karakter | Ditolak HTTP 422 Unprocessable Content (`max`) | **PASS** |
| **H.18**| Validasi Input | `POST /api/assets` | Input catatan internal `notes` melebihi 1000 karakter | Ditolak HTTP 422 Unprocessable Content (`notes.max`) | **PASS** |
| **H.19**| Validasi Input | `POST /api/assets/{id}/photos` | Upload file dengan ekstensi executable (`malicious.sh`) | Ditolak HTTP 422 Unprocessable Content (MIME type image required) | **PASS** |

---

## 3. Komparasi Jumlah Test Sebelum dan Sesudah

| Kelompok Pengujian | Tahap 4F | Tahap 5A | Tahap 5B (Sekarang) | Status |
|---|:---:|:---:|:---:|:---:|
| **Grup A: Autentikasi Dasar** | 8 | 8 | 8 | **PASS** |
| **Grup B: Master Data CRUD Awal** | 9 | 9 | 9 | **PASS** |
| **Grup C: Aset & Riwayat Dasar** | 10 | 10 | 10 | **PASS** |
| **Grup D: Unggah Media Foto Dasar** | 8 | 8 | 8 | **PASS** |
| **Grup E: Scan QR Publik Dasar** | 7 | 7 | 7 | **PASS** |
| **Grup F: Proteksi Endpoint Admin** | 3 | 3 | 3 | **PASS** |
| **Grup G: Lanjutan 8 Endpoint Target** | 0 | 26 | 26 | **PASS** |
| **Grup H: Edge Cases, Security & Transaksi** | 0 | 0 | **19** | **PASS** |
| **TOTAL SKENARIO PENGUJIAN** | **45** | **71** | **90** | **100% PASS** |

---

## 4. Hasil Detail Pengujian Aspek Khusus

### A. Hasil Rate Limiting
- **Endpoint Login (`POST /api/auth/login`):** Dibatasi secara ketat oleh middleware `throttle:5,1`. Percobaan ke-1 hingga ke-5 diproses secara normal. Pada percobaan ke-6, server secara instan menghentikan eksekusi dan mengembalikan status **HTTP 429 Too Many Requests**. Setelah cache throttle dibersihkan, akses otentikasi kembali pulih ke status normal.
- **Endpoint Scan Publik (`GET /api/public/scan/{qr_token}`):** Dibatasi oleh middleware `throttle:60,1`. Permintaan ke-1 hingga ke-60 dalam jangka waktu 1 menit dijawab dengan data aset, sedangkan permintaan ke-61 ditolak dengan status **HTTP 429 Too Many Requests**.

### B. Hasil Privasi Scan QR Publik
- **Allowlist Spesifikasi:** Pengujian dengan menyisipkan kunci `serial_number`, `vendor_price`, `purchase_cost`, `mac_address`, `supplier_contact`, dan `gps_tracking_id` membuktikan bahwa `PublicAssetScanResource` berhasil menyaring data. Hanya atribut yang terdaftar pada konstanta `ALLOWED_SPECIFICATION_KEYS` (`processor`, `ram`, `storage`) yang muncul di respon klien.
- **Proteksi Data PIC:** Relasi `assigned_to` terbukti hanya mengekspos atribut publik `name` dan `department`. Field privat seperti `nip`, `email`, `phone`, dan `is_active` **100% tidak pernah dikirimkan** ke browser/scanner publik.
- **Pembersihan Root Metadata:** Field internal database seperti `id`, `qr_token`, `notes`, `procurement_date`, dan `histories` terbukti tidak bocor ke publik.

### C. Hasil Transaksi dan Rollback Database
- **Rollback Pendaftaran Aset:** Saat simulasi kegagalan dilemparkan pada model event `AssetHistory::creating`, `DB::transaction` pada `AssetController::store` secara otomatis membatalkan seluruh operasi. Pengecekan `Asset::where('asset_code', ...)->exists()` menghasilkan nilai `false`, membuktikan integritas atomik berjalan sempurna.
- **Rollback Mutasi Pembaruan Aset:** Saat mutasi update mengalami kegagalan pada proses pencatatan histori relokasi, nilai `location_id` dan atribut `name` pada record aset terbukti tidak berubah dari nilai aslinya.

### D. Hasil File Upload dan Cleanup
- **Defensive Storage Cleanup:** Saat transaksi database foto digagalkan secara sengaja pada `AssetPhoto::creating`, blok penanganan eksepsi defensif pada `AssetPhotoController::store` berhasil mendeteksi keberadaan berkas fisik baru di `Storage::disk('public')` dan mengeksekusi penghapusan (*delete/unlink*). Pemeriksaan direktori membuktikan jumlah berkas tersisa adalah 0 (tidak ada berkas sampah yang tertinggal).
- **Eksklusivitas Foto Utama:** Pengunggahan foto baru dengan atribut `is_primary: true` secara otomatis me-reset foto utama terdahulu menjadi `is_primary: false`, menjamin hanya ada satu foto utama yang aktif dalam satu waktu.

### E. Hasil CORS Preflight
- Permintaan preflight HTTP `OPTIONS` dengan menyertakan header `Origin: http://localhost:5173` dan `Access-Control-Request-Method` untuk metode `POST`, `PUT`, dan `DELETE` secara konsisten dijawab oleh middleware global `HandleCors` dengan status **HTTP 204 No Content** dan header respons `Access-Control-Allow-Origin: *`.

---

## 5. Log Eksekusi Suite Pengujian Otomatis

```text
=================================================================
  PENGUJIAN INTEGRASI API BACKEND (TAHAP 4F, 5A & 5B)            
  Database: SQLite in-memory (:memory:) [100% TERISOLASI]       
=================================================================


--- GRUP A: AUTHENTICATION ---
 [PASS] A.1 Login berhasil mengembalikan HTTP 200 dan Bearer Token
 [PASS] A.2 Login dengan password salah menghasilkan HTTP 401
 [PASS] A.3 Validasi login gagal menghasilkan HTTP 422
 [PASS] A.4 Akses /api/auth/me dengan token valid menghasilkan HTTP 200
 [PASS] A.5 Akses dengan token tidak valid menghasilkan HTTP 401
 [PASS] A.6 Logout berhasil menghasilkan HTTP 200
 [PASS] A.7 Token yang telah di-logout tidak dapat digunakan kembali (HTTP 401)
 [PASS] A.8 Akun nonaktif ditolak dengan HTTP 403 Forbidden

--- GRUP B: MASTER DATA ---
 [PASS] B.1 Tambah Category (HTTP 201) & normalisasi uppercase
 [PASS] B.2 GET Category list terpaginasi (HTTP 200)
 [PASS] B.3 GET Category dengan ?all=true mengembalikan array murni
 [PASS] B.4 Tambah Location (HTTP 201)
 [PASS] B.5 Tambah Person (HTTP 201)
 [PASS] B.6 Validasi kode kategori duplikat ditolak HTTP 422
 [PASS] B.7 Pencarian ?search= menemukan data yang sesuai
 [PASS] B.8 Update Location berhasil (HTTP 200)
 [PASS] B.9 Hapus Location tanpa relasi aset berhasil (HTTP 200)

--- GRUP C: ASSET & HISTORY ---
 [PASS] C.1 POST Tambah Aset (HTTP 201) & auto UUID qr_token
 [PASS] C.2 Riwayat action "created" otomatis tersimpan di DB
 [PASS] C.3 GET Detail Aset (HTTP 200) memuat relasi & spesifikasi
 [PASS] C.4 Pemindahan lokasi aset memicu riwayat "relocated"
 [PASS] C.5 Penarikan person_id menjadi null memicu riwayat "unassigned"
 [PASS] C.6 Perubahan status menjadi maintenance memicu riwayat "status_changed"
 [PASS] C.7 GET /api/assets/{id}/histories mengembalikan riwayat kronologis terpaginasi
 [PASS] C.8 Menghapus kategori yang masih memiliki aset ditolak HTTP 409 Conflict
 [PASS] C.9 Hapus aset menerapkan Soft Delete dan mencatat riwayat "deleted"
 [PASS] C.10 Aset soft-deleted tidak muncul pada query daftar aset aktif

--- GRUP D: ASSET PHOTOS ---
 [PASS] D.1 Upload JPEG valid berhasil (HTTP 201) & otomatis is_primary=true
 [PASS] D.2 Upload foto tambahan default is_primary=false
 [PASS] D.3 Upload format WEBP valid berhasil (HTTP 201)
 [PASS] D.4 Penolakan file bukan gambar menghasilkan HTTP 422
 [PASS] D.5 Penolakan file melebihi 5 MB menghasilkan HTTP 422
 [PASS] D.6 Ubah foto utama (HTTP 200) & catat riwayat photo_primary_changed
 [PASS] D.7 Hapus foto utama mempromosikan foto tertua tersisa jadi is_primary=true
 [PASS] D.8 Menghapus foto milik aset lain ditolak HTTP 404 Not Found

--- GRUP E: PUBLIC QR SCAN ---
 [PASS] E.1 Akses Scan QR publik tanpa login menghasilkan HTTP 200
 [PASS] E.2 Respons publik TIDAK membocorkan qr_token
 [PASS] E.3 Respons publik TIDAK membocorkan serial_number
 [PASS] E.4 Respons publik TIDAK membocorkan NIP, email, atau no telepon PIC
 [PASS] E.5 Respons publik TIDAK membocorkan notes atau riwayat audit
 [PASS] E.6 Scan token tidak valid format menghasilkan HTTP 404
 [PASS] E.7 Scan aset yang sudah soft-delete menghasilkan HTTP 404 seragam

--- GRUP F: PROTEKSI ENDPOINT ADMIN ---
 [PASS] F.1 Akses endpoint admin tanpa token ditolak HTTP 401
 [PASS] F.2 Akses dengan token rusak/palsu ditolak HTTP 401
 [PASS] F.3 Akun nonaktif diblokir dengan HTTP 403 Forbidden

--- GRUP G: PENGUJIAN LANJUTAN 8 ENDPOINT TARGET (TAHAP 5A) ---
 [PASS] G.1 GET Detail Kategori valid (HTTP 200) & struktur sesuai
 [PASS] G.2 GET Detail Kategori ID tidak ditemukan menghasilkan HTTP 404
 [PASS] G.3 GET Detail Kategori tanpa auth ditolak HTTP 401
 [PASS] G.4 PUT Update Kategori valid (HTTP 200) & normalisasi uppercase tersimpan
 [PASS] G.5 PUT Update Kategori kode duplikat ditolak HTTP 422
 [PASS] G.6 PUT Update Kategori payload tidak valid ditolak HTTP 422
 [PASS] G.7 PUT Update Kategori tanpa auth ditolak HTTP 401
 [PASS] G.8 GET Daftar Lokasi terpaginasi (HTTP 200) & struktur paginasi
 [PASS] G.9 GET Daftar Lokasi ?search= menemukan hasil yang sesuai (HTTP 200)
 [PASS] G.10 GET Daftar Lokasi ?all=true mengembalikan flat array tanpa meta (HTTP 200)
 [PASS] G.11 GET Detail Lokasi valid (HTTP 200) memuat assets_count
 [PASS] G.12 GET Detail Lokasi ID tidak ditemukan menghasilkan HTTP 404
 [PASS] G.13 GET Detail Lokasi tanpa auth ditolak HTTP 401
 [PASS] G.14 GET Detail PIC valid (HTTP 200) memuat struktur PersonResource
 [PASS] G.15 GET Detail PIC ID tidak ditemukan menghasilkan HTTP 404
 [PASS] G.16 PUT Update PIC valid (HTTP 200) & data tersimpan di DB
 [PASS] G.17 PUT Update PIC format email salah ditolak HTTP 422
 [PASS] G.18 PUT Update PIC NIP duplikat ditolak HTTP 422
 [PASS] G.19 PUT Update PIC tanpa auth ditolak HTTP 401
 [PASS] G.20 DELETE PIC yang memegang aset aktif ditolak HTTP 409 Conflict
 [PASS] G.21 DELETE PIC tanpa aset berhasil (HTTP 200) & terhapus dari DB
 [PASS] G.22 DELETE PIC tanpa auth ditolak HTTP 401
 [PASS] G.23 GET Daftar Foto Aset valid (HTTP 200) & foto utama urutan pertama
 [PASS] G.24 GET Daftar Foto Aset memuat photo_url absolut sesuai resource
 [PASS] G.25 GET Daftar Foto Aset ID tidak ditemukan menghasilkan HTTP 404
 [PASS] G.26 GET Daftar Foto Aset tanpa auth ditolak HTTP 401

--- GRUP H: PENGUJIAN EDGE CASE, KEAMANAN & TRANSAKSI (TAHAP 5B) ---
 [PASS] H.1 Rate limit login (POST /api/auth/login) membatasi 5 req & request ke-6 menghasilkan HTTP 429
 [PASS] H.2 Reset rate limit login mengembalikan akses otentikasi normal (HTTP 200)
 [PASS] H.3 Rate limit scan publik (GET /api/public/scan) membatasi 60 req & request ke-61 menghasilkan HTTP 429
 [PASS] H.4 Privasi Scan QR: Allowlist spesifikasi membuang seluruh atribut sensitif (serial, harga, MAC, GPS)
 [PASS] H.5 Privasi Scan QR: Data kontak pribadi PIC (NIP, email, no HP) 100% terlindungi / tidak tampil
 [PASS] H.6 Privasi Scan QR: Root response bersih dari id, qr_token, notes internal, tanggal beli, dan histori
 [PASS] H.7 Integritas Transaksi: Rollback atomik membatalkan pendaftaran aset jika pencatatan histori gagal
 [PASS] H.8 Integritas Transaksi: Rollback atomik mempertahankan nilai lokasi dan nama lama saat update gagal
 [PASS] H.9 Integritas File: Cleanup defensif menghapus berkas fisik di storage jika transaksi database foto gagal
 [PASS] H.10 Integritas Foto Utama: Upload foto baru dengan is_primary=true otomatis me-reset foto lama menjadi non-primary
 [PASS] H.11 CORS Preflight: OPTIONS /api/assets (POST) dijawab HTTP 204 & Access-Control-Allow-Origin: *
 [PASS] H.12 CORS Preflight: OPTIONS /api/assets/{id} (PUT/PATCH) dijawab HTTP 204
 [PASS] H.13 CORS Preflight: OPTIONS /api/assets/{id} (DELETE) dijawab HTTP 204
 [PASS] H.14 Validasi Input: Penolakan nilai status kondisi di luar enum menghasilkan HTTP 422
 [PASS] H.15 Validasi Input: Penolakan tanggal pengadaan masa depan (before_or_equal:today) menghasilkan HTTP 422
 [PASS] H.16 Validasi Input: Penolakan relasi category_id dan location_id non-eksisten menghasilkan HTTP 422
 [PASS] H.17 Validasi Input: Penolakan panjang kode aset > 50 dan nama > 150 menghasilkan HTTP 422
 [PASS] H.18 Validasi Input: Penolakan catatan notes melebihi 1000 karakter menghasilkan HTTP 422
 [PASS] H.19 Validasi Input: Penolakan berkas upload bukan format gambar menghasilkan HTTP 422

=================================================================
  HASIL AKHIR: 90 PASS, 0 FAIL         
=================================================================
```

---

## 6. Berkas yang Dibuat atau Diubah

1. **Berkas Diubah:**  
   [`tests/Feature/ApiIntegrationTest.php`](file:///c:/laragon/www/inventaris-aset-ho/tests/Feature/ApiIntegrationTest.php)  
   Menambahkan dukungan parameter `$headers` pada helper `callApi()`, mengimplementasikan metode `testEdgeCaseAndSecurityGroup()` dengan 19 skenario baru (H.1 s/d H.19), dan mendaftarkannya pada alur eksekusi `runAll()`.
2. **Berkas Dibuat:**  
   [`docs/PENGUJIAN_EDGE_CASE_KEAMANAN_TAHAP_5B.md`](file:///c:/laragon/www/inventaris-aset-ho/docs/PENGUJIAN_EDGE_CASE_KEAMANAN_TAHAP_5B.md)  
   Dokumen laporan resmi hasil pengujian edge case, keamanan, dan integritas transaksi Tahap 5B ini.

---

## 7. Konfirmasi Keamanan Database Utama dan Storage Produksi

- **Database Utama MySQL `inventaris_aset_ho`:** **100% TIDAK TERSENTUH / TIDAK BERUBAH**. Seluruh simulasi rollback dan manipulasi data uji dijalankan murni di RAM proses PHP (**SQLite `:memory:`**).
- **Storage Produksi:** **TIDAK TERSENTUH**. Berkas unggahan simulasi diisolasi penuh menggunakan `Storage::fake('public')`.
- **Akun Administrator IT Produksi (ID: 3, `admin.it@gmail.com`):** **TETAP UTUH, AKTIF, DAN TIDAK TERPENGARUH**.
- **Tabel `personal_access_tokens` Produksi:** **TIDAK ADA TOKEN BARU YANG DIBUAT/DIHAPUS PADA DATABASE UTAMA**.
- **Berkas Konfigurasi `.env` & Kode Sumber Backend:** **TIDAK MENGALAMI PERUBAHAN APAPUN**.

---

## 8. Temuan dan Rekomendasi Teknis

1. **Efektivitas Mekanisme Cleanup Defensif:**  
   Mekanisme penanganan error pada `AssetPhotoController::store` terbukti sangat andal dalam mencegah *storage pollution* (berkas foto tersimpan namun record database gagal dibuat).
2. **Ketahanan Rate Limiter:**  
   Implementasi `throttle:5,1` pada login dan `throttle:60,1` pada scan publik terbukti efektif menangkal serangan *brute force* dan *scraping* otomatis tanpa mengganggu pengguna sah.
3. **Penyelarasan dengan Frontend React:**  
   Pengembang frontend React disarankan untuk menangani respon HTTP `429 Too Many Requests` secara global pada Axios interceptor (misal dengan menampilkan pesan: *"Terlalu banyak permintaan. Silakan tunggu beberapa saat."*) dan memanfaatkan header `Retry-After` jika tersedia.
