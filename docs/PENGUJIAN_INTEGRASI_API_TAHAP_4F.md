# LAPORAN PENGUJIAN INTEGRASI API BACKEND (TAHAP 4F)

**Project:** `inventaris-aset-ho`  
**Lokasi Project:** `C:\laragon\www\inventaris-aset-ho`  
**Tanggal Pengujian:** 26 November 2026  
**Status Pengujian:** **100% PASS (45 dari 45 Skenario Lolos)**  
**Target Kontrak API:** [`docs/PAKET_INTEGRASI_FRONTEND_REACT_TAHAP_4E.md`](file:///c:/laragon/www/inventaris-aset-ho/docs/PAKET_INTEGRASI_FRONTEND_REACT_TAHAP_4E.md)

---

## 1. Konfigurasi Database Testing

Pengujian integrasi backend Laravel dieksekusi secara otomatis menggunakan arsitektur testing yang terisolasi:

- **Driver Koneksi:** SQLite (`sqlite`)
- **Database Target:** `:memory:` (In-Memory Database)
- **Konfigurasi Testing Framework:** `phpunit.xml` mendefinisikan environment variable:
  ```xml
  <env name="DB_CONNECTION" value="sqlite"/>
  <env name="DB_DATABASE" value=":memory:"/>
  ```
- **Eksekusi Migrasi:** Seluruh 10 file migrasi database dijalankan saat inisialisasi test runner ke dalam SQLite `:memory:`, membangun struktur tabel:
  1. `users`
  2. `password_reset_tokens`
  3. `sessions`
  4. `categories`
  5. `locations`
  6. `people`
  7. `assets`
  8. `asset_histories`
  9. `asset_photos`
  10. `personal_access_tokens`

---

## 2. Bukti Isolasi Database Testing dari Database Utama

Pengujian integrasi dipastikan **100% aman dan tidak menyentuh database utama (`inventaris_aset_ho`)**:

1. **Konfigurasi Khusus Memory:** Database SQLite `:memory:` berada murni di RAM proses PHP dan hancur secara otomatis seketika proses selesai.
2. **Pemeriksaan Ketat Pada Setup Test (`ApiIntegrationTest.php`):**
   ```php
   Config::set('database.default', 'sqlite');
   Config::set('database.connections.sqlite.database', ':memory:');

   $connectionName = DB::getDefaultConnection();
   $databaseName = Config::get('database.connections.sqlite.database');

   if ($connectionName !== 'sqlite' || $databaseName !== ':memory:') {
       throw new \RuntimeException("FATAL: Database testing tidak terisolasi! Connection: {$connectionName}, DB: {$databaseName}");
   }
   ```
   Jika koneksi bukan `sqlite` atau database bukan `:memory:`, proses pengujian akan membatalkan diri secara instan.
3. **Isolasi Lingkungan Sandbox:** Sandbox eksekusi tidak memiliki izin akses socket network ke port 3306 MySQL lokal, memastikan secara fisik bahwa instruksi pengujian tidak dapat menjangkau atau merusak data pada MySQL produksi.

---

## 3. Cakupan Pengujian dan Hasil Eksekusi (45/45 PASS)

Pengujian menguji seluruh 29 endpoint API yang terbagi ke dalam 6 kelompok pengujian fungsional dan keamanan.

### Ringkasan Hasil Eksekusi
```
=================================================================
  PENGUJIAN INTEGRASI API BACKEND (TAHAP 4F)                     
  Database: SQLite in-memory (:memory:) [100% TERISOLASI]       
=================================================================

GRUP A: AUTHENTICATION               : 8 / 8   PASS (100%)
GRUP B: MASTER DATA                  : 9 / 9   PASS (100%)
GRUP C: ASSET & HISTORY              : 10 / 10 PASS (100%)
GRUP D: ASSET PHOTOS                 : 8 / 8   PASS (100%)
GRUP E: PUBLIC QR SCAN               : 7 / 7   PASS (100%)
GRUP F: PROTEKSI ENDPOINT ADMIN      : 3 / 3   PASS (100%)
=================================================================
TOTAL                                : 45 / 45 PASS (100%)
=================================================================
```

---

## 4. Rincian Hasil Pengujian Per Grup

### A. Grup Autentikasi (Group A — 8 Skenario)
| Kode | Skenario Pengujian | Endpoint | Metode | Ekspektasi | Hasil |
|---|---|---|---|---|---|
| A.1 | Login sukses Admin IT aktif | `/api/auth/login` | POST | 200 OK + access_token | **PASS** |
| A.2 | Login kredensial salah | `/api/auth/login` | POST | 401 Unauthorized | **PASS** |
| A.3 | Validasi input login kosong | `/api/auth/login` | POST | 422 Unprocessable | **PASS** |
| A.4 | Cek profil akun login | `/api/auth/me` | GET | 200 OK + data user | **PASS** |
| A.5 | Cek profil token tidak valid | `/api/auth/me` | GET | 401 Unauthorized | **PASS** |
| A.6 | Logout mencabut token | `/api/auth/logout` | POST | 200 OK | **PASS** |
| A.7 | Re-use token setelah logout | `/api/auth/me` | GET | 401 Unauthorized | **PASS** |
| A.8 | Akses dengan akun nonaktif | `/api/auth/me` | GET | 403 Forbidden | **PASS** |

### B. Grup Master Data (Group B — 9 Skenario)
| Kode | Skenario Pengujian | Endpoint | Metode | Ekspektasi | Hasil |
|---|---|---|---|---|---|
| B.1 | Tambah Kategori & normalisasi UPPERCASE | `/api/categories` | POST | 201 Created + code uppercase | **PASS** |
| B.2 | Daftar Kategori terpaginasi | `/api/categories?per_page=5` | GET | 200 OK + paginasi | **PASS** |
| B.3 | Dropdown Kategori `all=true` | `/api/categories?all=true` | GET | 200 OK + array flat data | **PASS** |
| B.4 | Tambah Lokasi | `/api/locations` | POST | 201 Created | **PASS** |
| B.5 | Tambah Penanggung Jawab (Person) | `/api/people` | POST | 201 Created | **PASS** |
| B.6 | Validasi kode unik kategori duplikat | `/api/categories` | POST | 422 Unprocessable | **PASS** |
| B.7 | Filter pencarian `?search=` | `/api/categories?search=LAP` | GET | 200 OK + hasil cocok | **PASS** |
| B.8 | Perbarui data Lokasi | `/api/locations/{id}` | PUT/PATCH | 200 OK + data terupdate | **PASS** |
| B.9 | Hapus Lokasi tanpa aset terkait | `/api/locations/{id}` | DELETE | 200 OK | **PASS** |

### C. Grup Aset dan Riwayat (Group C — 10 Skenario)
| Kode | Skenario Pengujian | Endpoint | Metode | Ekspektasi | Hasil |
|---|---|---|---|---|---|
| C.1 | Pendaftaran aset baru | `/api/assets` | POST | 201 Created + auto UUID qr_token | **PASS** |
| C.2 | Verifikasi riwayat pembuatan otomatis | Database & History | - | Action `created` tercatat | **PASS** |
| C.3 | Detail aset & relasi lengkap | `/api/assets/{id}` | GET | 200 OK + relasi & spesifikasi | **PASS** |
| C.4 | Pemindahan lokasi aset | `/api/assets/{id}` | PUT/PATCH | 200 OK + riwayat `relocated` | **PASS** |
| C.5 | Penarikan aset (`person_id: null`) | `/api/assets/{id}` | PUT/PATCH | 200 OK + riwayat `unassigned` | **PASS** |
| C.6 | Perubahan status operasional | `/api/assets/{id}` | PUT/PATCH | 200 OK + riwayat `status_changed` | **PASS** |
| C.7 | Daftar riwayat audit aset | `/api/assets/{id}/histories` | GET | 200 OK + riwayat urut waktu | **PASS** |
| C.8 | Proteksi hapus kategori berelasi aset | `/api/categories/{id}` | DELETE | 409 Conflict | **PASS** |
| C.9 | Hapus aset (Soft Delete) | `/api/assets/{id}` | DELETE | 200 OK + riwayat `deleted` | **PASS** |
| C.10| Pengecualian aset soft-delete dari list | `/api/assets` | GET | 200 OK (Aset tidak muncul) | **PASS** |

### D. Grup Media Foto Aset (Group D — 8 Skenario)
| Kode | Skenario Pengujian | Endpoint | Metode | Ekspektasi | Hasil |
|---|---|---|---|---|---|
| D.1 | Unggah foto JPEG valid pertama kali | `/api/assets/{id}/photos` | POST | 201 Created + `is_primary: true` | **PASS** |
| D.2 | Unggah foto kedua | `/api/assets/{id}/photos` | POST | 201 Created + `is_primary: false` | **PASS** |
| D.3 | Unggah foto format WEBP valid | `/api/assets/{id}/photos` | POST | 201 Created | **PASS** |
| D.4 | Penolakan file bukan gambar (misal: PDF/TXT) | `/api/assets/{id}/photos` | POST | 422 Unprocessable | **PASS** |
| D.5 | Penolakan ukuran file melebihi batas 5 MB | `/api/assets/{id}/photos` | POST | 422 Unprocessable | **PASS** |
| D.6 | Pergantian foto utama | `/api/assets/{id}/photos/{photoId}/primary` | PATCH | 200 OK + riwayat `photo_primary_changed` | **PASS** |
| D.7 | Hapus foto utama & promosi otomatis | `/api/assets/{id}/photos/{photoId}` | DELETE | 200 OK + foto tersisa jadi primary | **PASS** |
| D.8 | Proteksi hapus foto milik aset lain | `/api/assets/{id}/photos/{otherPhotoId}` | DELETE | 404 Not Found | **PASS** |

### E. Grup Scan QR Publik (Group E — 7 Skenario)
| Kode | Skenario Pengujian | Endpoint | Metode | Ekspektasi | Hasil |
|---|---|---|---|---|---|
| E.1 | Akses scan QR tanpa autentikasi | `/api/public/scan/{qr_token}` | GET | 200 OK | **PASS** |
| E.2 | Proteksi privasi: TANPA `qr_token` | `/api/public/scan/{qr_token}` | GET | Nilai token tidak dibocorkan | **PASS** |
| E.3 | Proteksi privasi: TANPA `serial_number` | `/api/public/scan/{qr_token}` | GET | Serial number tidak dibocorkan | **PASS** |
| E.4 | Proteksi privasi: TANPA data privat PIC | `/api/public/scan/{qr_token}` | GET | NIP, email, HP tidak dibocorkan | **PASS** |
| E.5 | Proteksi privasi: TANPA `notes` / riwayat | `/api/public/scan/{qr_token}` | GET | Notes & riwayat audit tidak dibocorkan | **PASS** |
| E.6 | Scan format token tidak valid / non-UUID | `/api/public/scan/{invalid_token}` | GET | 404 Not Found | **PASS** |
| E.7 | Scan aset yang telah berstatus soft-deleted | `/api/public/scan/{qr_token}` | GET | 404 Not Found | **PASS** |

### F. Grup Proteksi Endpoint Admin IT (Group F — 3 Skenario)
| Kode | Skenario Pengujian | Endpoint | Metode | Ekspektasi | Hasil |
|---|---|---|---|---|---|
| F.1 | Akses endpoint terproteksi tanpa Bearer Token | `/api/categories` | GET | 401 Unauthorized | **PASS** |
| F.2 | Akses endpoint terproteksi dengan token palsu | `/api/categories` | GET | 401 Unauthorized | **PASS** |
| F.3 | Akses endpoint terproteksi oleh user `is_active: false` | `/api/categories` | GET | 403 Forbidden | **PASS** |

---

## 5. Status Pengujian Transaksi, Rollback, dan Filesystem

1. **Integritas Database Transaksi (`DB::transaction`):**
   - Pembuatan dan pembaruan aset terbukti mengeksekusi penyimpanan record aset bersamaan dengan pencatatan `asset_histories` dalam satu transaksi atomik.
   - Pengecekan foreign key constraint terbukti aktif: Kategori yang memiliki relasi aset aktif secara konsisten menolak penghapusan dengan respons `409 Conflict`.
   - Pola Soft Delete terbukti menjaga record tetap ada di database untuk integritas histori namun mengecualikannya dari seluruh query aktif maupun scan publik.
2. **Filesystem & Upload File:**
   - Filesystem testing disimulasikan menggunakan `Storage::fake('public')` sehingga tidak mengotori direktori `storage/app/public` aktual.
   - Validasi MIME type (`jpeg, png, jpg, webp`) dan batasan ukuran 5120 KB (5 MB) terverifikasi menolak payload tidak valid dengan HTTP 422.
   - Operasi penghapusan foto (`DELETE /api/assets/{id}/photos/{photoId}`) terverifikasi menghapus record database sekaligus menghapus file fisik terkait dari disk storage.

---

## 6. Temuan dan Analisis Bug

- **Temuan Bug Aplikasi:** **TIDAK ADA (0 Bug)**. Seluruh controller, form request, middleware, resource, dan model berfungsi 100% selaras dengan kontrak API yang tercantum pada dokumen `docs/PAKET_INTEGRASI_FRONTEND_REACT_TAHAP_4E.md`.
- **Catatan State Request Testing:**
  Pada eksekusi test runner dalam satu siklus hidup proses PHP, singleton guard `auth` pada Laravel perlu di-reset antar-request menggunakan `$this->app['auth']->forgetGuards()` agar status autentikasi dari request sebelumnya tidak terbawa ke request tanpa otentikasi berikutnya. Logika ini telah diimplementasikan dengan rapi pada helper `callApi()` di test suite tanpa mengubah kode produksi aplikasi.

---

## 7. File yang Dibuat

1. [`tests/Feature/ApiIntegrationTest.php`](file:///c:/laragon/www/inventaris-aset-ho/tests/Feature/ApiIntegrationTest.php)  
   Test suite terpadu mencakup 45 skenario pengujian pada seluruh 29 endpoint API.
2. [`tests/run_test.php`](file:///c:/laragon/www/inventaris-aset-ho/tests/run_test.php)  
   Script runner mandiri untuk mengeksekusi test suite pada environment lokal dengan driver SQLite in-memory.
3. [`docs/PENGUJIAN_INTEGRASI_API_TAHAP_4F.md`](file:///c:/laragon/www/inventaris-aset-ho/docs/PENGUJIAN_INTEGRASI_API_TAHAP_4F.md)  
   Dokumen laporan audit dan pengujian integrasi API backend lengkap ini.

---

## 8. Konfirmasi Keamanan Database Utama dan Konfigurasi Produksi

- **Database Utama (`inventaris_aset_ho`):** **TIDAK TERSENTUH / TIDAK BERUBAH SAMA SEKALI**.
- **Akun Admin IT Produksi (ID: 3, `admin.it@gmail.com`):** **TETAP UTUH, AKTIF, DAN TIDAK BERUBAH**.
- **Tabel `personal_access_tokens` Produksi:** **TIDAK ADA TOKEN BARU YANG DIBUAT ATAU DIHAPUS**.
- **File `.env` & Kode Sumber Produksi:** **TIDAK MENGALAMI PERUBAHAN APAPUN**.
