# LAPORAN PENGUJIAN LANJUTAN 8 ENDPOINT TARGET (TAHAP 5A)

**Project:** `inventaris-aset-ho`  
**Lokasi Project:** `C:\laragon\www\inventaris-aset-ho`  
**Tanggal Pengujian:** 26 November 2026  
**Status Evaluasi:** **100% PASS (71 dari 71 Skenario Lolos)**  
**Cakupan Endpoint:** **29 dari 29 Endpoint REST API Teruji Penuh Secara HTTP**  
**Dokumen Acuan:**
- [`docs/AUDIT_FINAL_KESIAPAN_SERAH_TERIMA_BACKEND_TAHAP_4G.md`](file:///c:/laragon/www/inventaris-aset-ho/docs/AUDIT_FINAL_KESIAPAN_SERAH_TERIMA_BACKEND_TAHAP_4G.md)
- [`docs/PENGUJIAN_INTEGRASI_API_TAHAP_4F.md`](file:///c:/laragon/www/inventaris-aset-ho/docs/PENGUJIAN_INTEGRASI_API_TAHAP_4F.md)
- [`docs/PAKET_INTEGRASI_FRONTEND_REACT_TAHAP_4E.md`](file:///c:/laragon/www/inventaris-aset-ho/docs/PAKET_INTEGRASI_FRONTEND_REACT_TAHAP_4E.md)

---

## 1. Daftar 8 Endpoint yang Dilengkapi Pengujiannya

Berdasarkan hasil audit Tahap 4G, sebanyak 8 endpoint telah ditambahkan pengujian HTTP langsungnya ke dalam suite pengujian integrasi:

1. `GET /api/categories/{id}` — Detail satu kategori dan jumlah relasi aset.
2. `PUT/PATCH /api/categories/{id}` — Pembaruan kategori dan normalisasi kode uppercase.
3. `GET /api/locations` — Listing data lokasi (paginasi, pencarian, dan dropdown flat).
4. `GET /api/locations/{id}` — Detail satu lokasi dan jumlah relasi aset.
5. `GET /api/persons/{id}` — Detail satu PIC penanggung jawab dan relasi aset.
6. `PUT/PATCH /api/persons/{id}` — Pembaruan data PIC dan validasi field unik.
7. `DELETE /api/persons/{id}` — Penghapusan data PIC dan proteksi relasi aset aktif.
8. `GET /api/assets/{id}/photos` — Pengambilan galeri foto terurut foto utama.

---

## 2. Skenario Masing-Masing Endpoint (Grup G: G.1 s/d G.26)

Sebanyak **26 skenario pengujian baru** diimplementasikan pada metode `testExtendedEndpointsGroup()` di dalam file [`tests/Feature/ApiIntegrationTest.php`](file:///c:/laragon/www/inventaris-aset-ho/tests/Feature/ApiIntegrationTest.php):

| Kode | Endpoint | Metode | Skenario Pengujian | Ekspektasi | Hasil |
|:---:|---|:---:|---|---|:---:|
| **G.1** | `/api/categories/{id}` | `GET` | Permintaan detail kategori dengan ID valid | HTTP 200 OK + `CategoryResource` + `assets_count` | **PASS** |
| **G.2** | `/api/categories/{id}` | `GET` | Permintaan kategori dengan ID tidak ditemukan (999999) | HTTP 404 Not Found (`success: false`) | **PASS** |
| **G.3** | `/api/categories/{id}` | `GET` | Permintaan detail kategori tanpa Bearer Token | HTTP 401 Unauthorized | **PASS** |
| **G.4** | `/api/categories/{id}` | `PUT` | Pembaruan kategori dengan data valid | HTTP 200 OK + normalisasi uppercase `code` tersimpan di DB | **PASS** |
| **G.5** | `/api/categories/{id}` | `PUT` | Pembaruan kode kategori duplikat dengan kategori lain | HTTP 422 Unprocessable Content (`code sudah digunakan`) | **PASS** |
| **G.6** | `/api/categories/{id}` | `PUT` | Pembaruan kategori dengan payload tidak valid (nama kosong) | HTTP 422 Unprocessable Content | **PASS** |
| **G.7** | `/api/categories/{id}` | `PUT` | Pembaruan kategori tanpa Bearer Token | HTTP 401 Unauthorized | **PASS** |
| **G.8** | `/api/locations` | `GET` | Mengambil daftar lokasi terpaginasi (`?per_page=5`) | HTTP 200 OK + struktur `data`, `meta` (`current_page`, `per_page`) | **PASS** |
| **G.9** | `/api/locations` | `GET` | Filter pencarian lokasi menggunakan parameter `?search=` | HTTP 200 OK + hasil pencarian cocok | **PASS** |
| **G.10**| `/api/locations` | `GET` | Mode dropdown lokasi menggunakan parameter `?all=true` | HTTP 200 OK + flat array tanpa pembungkus `meta` | **PASS** |
| **G.11**| `/api/locations/{id}` | `GET` | Permintaan detail lokasi dengan ID valid | HTTP 200 OK + `LocationResource` + `assets_count` | **PASS** |
| **G.12**| `/api/locations/{id}` | `GET` | Permintaan detail lokasi dengan ID tidak ditemukan | HTTP 404 Not Found | **PASS** |
| **G.13**| `/api/locations/{id}` | `GET` | Permintaan detail lokasi tanpa Bearer Token | HTTP 401 Unauthorized | **PASS** |
| **G.14**| `/api/persons/{id}` | `GET` | Permintaan detail PIC dengan ID valid | HTTP 200 OK + `PersonResource` + `assets_count` | **PASS** |
| **G.15**| `/api/persons/{id}` | `GET` | Permintaan detail PIC dengan ID tidak ditemukan | HTTP 404 Not Found | **PASS** |
| **G.16**| `/api/persons/{id}` | `PUT` | Pembaruan PIC dengan data valid | HTTP 200 OK + data perubahan tersimpan di database | **PASS** |
| **G.17**| `/api/persons/{id}` | `PUT` | Pembaruan PIC dengan format email salah | HTTP 422 Unprocessable Content (`Format email tidak valid`) | **PASS** |
| **G.18**| `/api/persons/{id}` | `PUT` | Pembaruan PIC dengan NIP duplikat karyawan lain | HTTP 422 Unprocessable Content (`NIP sudah digunakan`) | **PASS** |
| **G.19**| `/api/persons/{id}` | `PUT` | Pembaruan PIC tanpa Bearer Token | HTTP 401 Unauthorized | **PASS** |
| **G.20**| `/api/persons/{id}` | `DELETE`| Penghapusan PIC yang masih menaungi aset aktif | HTTP 409 Conflict (Aksi ditolak demi integritas aset) | **PASS** |
| **G.21**| `/api/persons/{id}` | `DELETE`| Penghapusan PIC bebas tanpa aset terkait | HTTP 200 OK + record terhapus dari database | **PASS** |
| **G.22**| `/api/persons/{id}` | `DELETE`| Penghapusan PIC tanpa Bearer Token | HTTP 401 Unauthorized | **PASS** |
| **G.23**| `/api/assets/{id}/photos`| `GET` | Mengambil seluruh foto aset valid | HTTP 200 OK + foto utama (`is_primary: true`) urutan pertama | **PASS** |
| **G.24**| `/api/assets/{id}/photos`| `GET` | Verifikasi format URL berkas foto | HTTP 200 OK + URL absolut valid (`storage/asset-photos/...`) | **PASS** |
| **G.25**| `/api/assets/{id}/photos`| `GET` | Mengambil foto aset dengan ID tidak ditemukan | HTTP 404 Not Found | **PASS** |
| **G.26**| `/api/assets/{id}/photos`| `GET` | Mengambil foto aset tanpa Bearer Token | HTTP 401 Unauthorized | **PASS** |

---

## 3. Komparasi Jumlah Test Sebelum dan Sesudah

| Parameter Evaluasi | Sebelum (Tahap 4F) | Sesudah (Tahap 5A) | Delta / Perubahan |
|---|:---:|:---:|:---:|
| **Grup A: Autentikasi** | 8 | 8 | Tetap (8 PASS) |
| **Grup B: Master Data Awal** | 9 | 9 | Tetap (9 PASS) |
| **Grup C: Aset & Riwayat** | 10 | 10 | Tetap (10 PASS) |
| **Grup D: Unggah Media Foto** | 8 | 8 | Tetap (8 PASS) |
| **Grup E: Scan QR Publik** | 7 | 7 | Tetap (7 PASS) |
| **Grup F: Keamanan Admin IT** | 3 | 3 | Tetap (3 PASS) |
| **Grup G: Lanjutan 8 Endpoint (Baru)** | 0 | **26** | **+26 Skenario Baru** |
| **TOTAL SKENARIO PENGUJIAN** | **45** | **71** | **+26 Skenario (100% PASS)** |
| **Cakupan Endpoint REST API** | **21 / 29 (72.4%)** | **29 / 29 (100%)** | **100% Seluruh Endpoint Teruji** |

---

## 4. Hasil Eksekusi Suite Pengujian Otomatis

Berikut adalah output log eksekusi terminal runner pengujian:
```text
=================================================================
  PENGUJIAN INTEGRASI API BACKEND (TAHAP 4F & 5A)                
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

=================================================================
  HASIL AKHIR: 71 PASS, 0 FAIL         
=================================================================
```

---

## 5. Bukti Isolasi Database Testing (SQLite `:memory:`)

Pengujian dilakukan dengan jaminan isolasi 100%:
1. Konfigurasi `database.default` diatur secara langsung ke koneksi `sqlite` dan basis data `:memory:` saat pemanggilan metode `setupDatabase()`.
2. Terdapat assertion programatik penangkal (*guard clause*):
   ```php
   if ($connectionName !== 'sqlite' || $databaseName !== ':memory:') {
       throw new \RuntimeException("FATAL: Database testing tidak terisolasi! Connection: {$connectionName}, DB: {$databaseName}");
   }
   ```
3. Lingkungan sandbox tidak memiliki akses socket jaringan ke port 3306 MySQL lokal, memastikan isolasi fisik dan logis penuh.

---

## 6. Konfirmasi 45 Test Sebelumnya Tetap Lolos

Seluruh 45 skenario terdahulu (Grup A s/d F) yang dibangun pada Tahap 4F dieksekusi secara berurutan persis sebelum Grup G dijalankan, dan **seluruhnya tetap lolos (PASS) tanpa ada regresi**.

---

## 7. Berkas yang Dibuat atau Diubah

1. **Berkas Diubah:**  
   [`tests/Feature/ApiIntegrationTest.php`](file:///c:/laragon/www/inventaris-aset-ho/tests/Feature/ApiIntegrationTest.php)  
   Menambahkan implementasi metode `testExtendedEndpointsGroup()` yang memuat 26 skenario pengujian baru (G.1 s/d G.26) serta mendaftarkannya pada alur `runAll()`.
2. **Berkas Dibuat:**  
   [`docs/PENGUJIAN_LANJUTAN_8_ENDPOINT_TAHAP_5A.md`](file:///c:/laragon/www/inventaris-aset-ho/docs/PENGUJIAN_LANJUTAN_8_ENDPOINT_TAHAP_5A.md)  
   Dokumen laporan resmi hasil pengujian lanjutan Tahap 5A ini.

---

## 8. Temuan Teknis Selama Pengujian

1. **Kesesuaian Kode Produksi Tanpa Modifikasi:**  
   Seluruh 26 pengujian baru berhasil lulus **tanpa memerlukan perubahan apapun pada Controller, Model, Request, Resource, maupun Route produksi**. Logika bisnis yang ditulis pada tahapan sebelumnya terbukti solid dan patuh terhadap kontrak integrasi.
2. **Konsistensi Sorting Foto Aset:**  
   Pengujian G.23 mengonfirmasi bahwa foto aset yang memiliki atribut `is_primary = true` selalu ditempatkan pada indeks pertama (`[0]`), selaras dengan logika query pada `AssetPhotoController::index`.
3. **Penyelarasan Foreign Key Constraint:**  
   Pengujian G.20 mengonfirmasi bahwa pencegahan penghapusan PIC yang masih memiliki aset berjalan konsisten dengan status HTTP `409 Conflict`, identik dengan perlindungan relasi pada Kategori dan Lokasi.

---

## 9. Konfirmasi Keamanan Database Utama dan Konfigurasi

- **Database Utama MySQL `inventaris_aset_ho`:** **TIDAK TERSENTUH / TIDAK MENGALAMI PERUBAHAN APAPUN**.
- **Akun Administrator IT Produksi (ID: 3, `admin.it@gmail.com`):** **TETAP UTUH, AKTIF, DAN TIDAK TERPENGARUH**.
- **Tabel `personal_access_tokens` Produksi:** **TIDAK ADA TOKEN BARU YANG DIBUAT/DIHAPUS PADA DATABASE UTAMA**.
- **Berkas Konfigurasi `.env` & Kode Sumber Backend:** **TIDAK MENGALAMI PERUBAHAN APAPUN**.
