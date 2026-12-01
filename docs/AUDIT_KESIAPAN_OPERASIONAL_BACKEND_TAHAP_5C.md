# AUDIT KESIAPAN OPERASIONAL DAN DEPLOYMENT BACKEND (TAHAP 5C)

**Project:** `inventaris-aset-ho`  
**Lokasi Project:** `C:\laragon\www\inventaris-aset-ho`  
**Tanggal Audit:** 27 November 2026  
**Status Evaluasi:** **SIAP OPERASIONAL DENGAN CATATAN PENGERASAN (READY WITH HARDENING NOTES)**  
**Mode Audit:** **READ-ONLY (Tanpa modifikasi kode, database, storage, atau berkas .env)**  
**Target Pengguna Dokumen:** System Administrator, DevOps / Deployment Engineer, Technical Lead, dan Backend Developer  

---

## 1. Ringkasan Eksekutif

Audit Kesiapan Operasional dan Deployment Tahap 5C dilakukan untuk menilai kelayakan backend Laravel `inventaris-aset-ho` sebelum dipindahkan dari lingkungan pengembangan (*local development*) ke lingkungan operasional (*staging* atau *production*). Evaluasi ini melengkapi seluruh tahapan verifikasi terdahulu (Tahap 4F: 45 pengujian dasar, Tahap 5A: 26 pengujian endpoint lanjutan, dan Tahap 5B: 19 pengujian edge case & keamanan, total 90 skenario PASS).

### Kesimpulan Ringkas:
- **Arsitektur Inti & Keamanan API (PASS):** Seluruh 29 endpoint REST API beroperasi stabil, stateless menggunakan Bearer Token Sanctum dengan masa berlaku 8 jam, dilindungi pembatasan laju (*rate limiting*) `throttle:5,1` pada login dan `throttle:60,1` pada scan publik, serta menerapkan allowlist ketat pada data publik.
- **Konsistensi Database & Storage (PASS):** Transaksi atomik database (`DB::transaction`) dan *defensive cleanup* pada sistem berkas foto terbukti mencegah inkonsistensi data. Junction/symlink direktori `public/storage` sudah terbentuk secara valid.
- **Aspek Kritis Menuju Produksi (WARNING):** Diperlukan penyesuaian konfigurasi lingkungan saat *deploy* ke production, terutama penonaktifan mode debug (`APP_DEBUG=false`), pengalihan log harian (`LOG_CHANNEL=daily`), penyesuaian domain CORS dari wildcard ke domain frontend spesifik, serta penerapan prosedur backup berkala untuk database dan media foto yang saat ini belum terotomatisasi.

---

## 2. Hasil Audit Keamanan Konfigurasi Laravel

Pemeriksaan konfigurasi dilakukan pada berkas `.env`, `config/app.php`, `config/sanctum.php`, dan `config/cors.php`:

| Parameter | Konfigurasi Aktual (.env / config) | Status Evaluasi | Analisis Teknis & Rekomendasi Produksi |
|---|---|:---:|---|
| **APP_ENV** | `local` | **PASS (Lokal)** | Sesuai untuk mesin pengembang. Wajib diubah menjadi `production` saat rilis ke server utama. |
| **APP_DEBUG** | `true` | **WARNING (Produksi)** | Pada lingkungan lokal membantu pelacakan bug. Namun pada produksi **WAJIB diatur `false`** agar pesan error internal server (500) tidak membocorkan struktur kode, path file, atau query SQL ke publik. |
| **APP_KEY** | `[TERKONFIGURASI / 32 Karakter Base64]` | **PASS** | Kunci enkripsi aplikasi telah ter-generate dengan benar dan aman. |
| **APP_URL** | `http://localhost:8000` | **PASS (Lokal)** | Menjadi basis helper `asset('storage/...')`. Saat deployment, wajib disesuaikan dengan protokol HTTPS dan domain resmi produksi (misal `https://inventaris-ho.perusahaan.com`). |
| **CORS Policy** | Wildcard `*` via `HandleCors` bawaan | **PASS (Lokal) / WARNING (Produksi)** | Sangat fleksibel untuk pengujian multi-port (Vite React :5173). Untuk produksi, domain origin harus dibatasi secara eksplisit ke domain frontend yang diizinkan guna mencegah eksploitasi CSRF/XSS dari situs luar. |
| **Masa Berlaku Token** | Ditetapkan eksplisit 8 jam (`now()->addHours(8)`) | **PASS** | `AuthController::login` secara konsisten mengisi kolom `expires_at` pada tabel `personal_access_tokens`. |
| **Middleware Auth & Akun** | `auth:sanctum` & `EnsureAccountIsActive` | **PASS** | Seluruh endpoint privat terkunci ganda; token dicabut seketika saat logout dan akun nonaktif ditolak langsung dengan status HTTP 403 Forbidden. |

---

## 3. Hasil Audit Database

Pemeriksaan struktur skema dilakukan pada seluruh berkas migrasi `database/migrations/`:

| Objek Database | Spesifikasi Aktual | Status Evaluasi | Catatan & Analisis |
|---|---|:---:|---|
| **Koneksi MySQL** | MySQL 8.x / MariaDB (Driver `mysql`, Port 3306) | **PASS** | Konfigurasi koneksi MySQL standar, collation `utf8mb4_unicode_ci` dan mode `strict: true` aktif. |
| **Status Migrasi** | 10 File Migrasi Terstruktur | **PASS** | Urutan pembuatan tabel logis: `users` -> master data (`categories`, `locations`, `persons`) -> `assets` -> `asset_photos` -> `asset_histories` -> `personal_access_tokens`. |
| **Foreign Key Constraint** | `restrictOnDelete` & `nullOnDelete` | **PASS** | Relasi kunci asing diterapkan secara ketat: penghapusan kategori/lokasi yang beraset dicegah dengan `restrictOnDelete`, sementara pelepasan PIC karyawan diatur aman melalui `nullOnDelete`. |
| **Pengindeksan (Indexing)** | Unique index pada `asset_code`, `qr_token`, `nip`, `code` | **PASS** | Kolom penelusuran utama telah memiliki index unik. Kolom foreign key otomatis diindeks oleh driver database. |
| **Pola Soft Delete** | Kolom `deleted_at` pada tabel `assets` | **PASS** | Menjamin integritas riwayat mutasi aset lama tetap terjaga di database meskipun aset dihapus dari daftar operasional aktif. |
| **Append-Only History** | Tabel `asset_histories` tanpa kolom `updated_at` | **PASS** | Skema tabel riwayat mutasi secara struktural hanya memiliki kolom `created_at` (*useCurrent*), mencegah rekayasa audit secara teknis. |

---

## 4. Hasil Audit Storage dan Pengelolaan Berkas

Pemeriksaan dilakukan pada `config/filesystems.php`, direktori `storage/app/public/`, dan `AssetPhotoController.php`:

| Komponen Storage | Kondisi Aktual | Status Evaluasi | Catatan Analisis |
|---|---|:---:|---|
| **Public Disk** | Driver `local`, root `storage/app/public` | **PASS** | Konfigurasi disk public standar Laravel. |
| **Lokasi Direktori** | Folder `asset-photos/` | **PASS** | Berkas foto terisolasi di dalam subdirektori khusus foto aset. |
| **Symlink / Junction** | `public/storage` -> `storage/app/public` | **PASS** | Junction filesystem di Windows telah terbentuk dan terverifikasi mengarah ke path target absolut yang tepat. |
| **Pembentukan URL** | Helper `asset('storage/' . $path)` | **PASS** | Menghasilkan URL absolut penuh sehingga frontend React dapat langsung merender tag `<img>` tanpa manipulasi string tambahan. |
| **Validasi Ukuran & Tipe** | Maksimal 5120 KB (5 MB), format JPEG/PNG/WEBP | **PASS** | Validasi Form Request menolak file non-gambar dan ukuran di atas 5 MB dengan status HTTP 422. |
| **Defensive Cleanup** | Blok `try-catch` penghapusan berkas fisik saat DB gagal | **PASS** | Berkas fisik di storage otomatis di-unlink jika transaksi database mengalami kegagalan, mencegah penumpukan file yatim (*orphan files*). |
| **Penanganan Error Hapus** | `Storage::delete` dibungkus logging pasca-commit | **PASS** | Kegagalan penghapusan berkas fisik tidak menggagalkan transaksi penghapusan di database, melainkan dicatat ke error log untuk audit manual. |

---

## 5. Hasil Audit Autentikasi dan Keamanan API

Evaluasi arsitektur keamanan berdasarkan pengujian HTTP langsung:

1. **Model Autentikasi Tunggal:**  
   Sistem menerapkan peran tunggal Administrator IT. Pengenalan peran berbasis atribut boolean `is_active` tanpa kompleksitas tabel RBAC berlebih, meminimalkan celah eskalasi hak akses (*privilege escalation*).
2. **Stateless Bearer Token:**  
   Seluruh komunikasi privat menggunakan header `Authorization: Bearer <token>`. Tidak ada dependensi terhadap sesi cookie browser pada rute API.
3. **Masa Berlaku Token Terbatas:**  
   Token kedaluwarsa secara otomatis setelah 8 jam. Kredensial tidak berlaku seumur hidup.
4. **Pencabutan Token (Revocation):**  
   Endpoint `POST /api/auth/logout` mengeksekusi `$user->currentAccessToken()->delete()`, menjamin token yang telah di-logout tidak dapat disalahgunakan kembali.
5. **Mitigasi Serangan Brute-Force & Denial of Service:**  
   - Login admin diproteksi oleh limiter `throttle:5,1` (maksimal 5 kegagalan per menit).
   - Pemindaian QR publik diproteksi oleh limiter `throttle:60,1` (maksimal 60 pemindaian per menit per IP).
6. **Perlindungan Kerahasiaan Data Publik (Anti-Leak):**  
   Allowlist ketat pada `PublicAssetScanResource` terbukti memblokir seluruh informasi sensitif perusahaan (`serial_number`, `vendor_price`, `purchase_cost`, NIP, nomor telepon, catatan internal, dan riwayat mutasi).

---

## 6. Hasil Audit Logging dan Penanganan Error

Pemeriksaan dilakukan pada `config/logging.php` dan `bootstrap/app.php`:

| Aspek Logging | Konfigurasi Saat Ini | Status Evaluasi | Rekomendasi Tindakan |
|---|---|:---:|---|
| **Driver Log** | `LOG_CHANNEL=stack` / `LOG_STACK=single` | **WARNING (Produksi)** | Channel `single` menulis seluruh log ke dalam satu file tunggal `storage/logs/laravel.log`. Pada server produksi yang berjalan lama, file ini dapat tumbuh tak terbatas. Direkomendasikan mengganti ke `LOG_CHANNEL=daily` (rotasi otomatis 14 atau 30 hari). |
| **Log Level** | `LOG_LEVEL=debug` | **WARNING (Produksi)** | Level `debug` mencatat detail query dan trace yang sangat rinci. Pada server produksi direkomendasikan diubah menjadi `LOG_LEVEL=info` atau `LOG_LEVEL=error` demi performa dan efisiensi penyimpanan disk. |
| **Pencatatan Kegagalan Transaksi & File** | `Log::error(...)` pada blok penanganan eksepsi storage | **PASS** | Kegagalan fisik dicatat dengan konteks pesan error dan path file terkait. |
| **Format Error API** | `$exceptions->shouldRenderJsonWhen(...)` | **PASS** | Seluruh eksepsi pada path `/api/*` dijamin menghasilkan respons JSON seragam, tidak pernah mengembalikan dokumen HTML mentah ke aplikasi klien. |

---

## 7. Hasil Audit Cache, Session, dan Queue

Pemeriksaan terhadap subsistem asynchronous dan penyimpanan sementara:

1. **Subsistem Queue (Antrean Latar Belakang):**  
   - Konfigurasi `.env`: `QUEUE_CONNECTION=database`.  
   - Temuan Audit: Backend sistem saat ini **tidak memiliki job atau event listener asynchronous** (`app/Jobs` kosong). Seluruh proses bisnis (login, CRUD, unggah berkas, pencatatan histori) dieksekusi secara synchronous dan selesai dalam hitungan milidetik.  
   - Evaluasi: **PASS (Tidak Membutuhkan Queue Worker Aktif)**. Server produksi tidak perlu menjalankan daemon `php artisan queue:work` untuk saat ini, menghemat konsumsi RAM server.
2. **Subsistem Cache:**  
   - Konfigurasi `.env`: `CACHE_STORE=database`.  
   - Temuan Audit: Cache driver menggunakan tabel `cache` pada MySQL. Subsistem ini dimanfaatkan secara aktif oleh middleware `throttle` (Rate Limiter) untuk menghitung frekuensi request per alamat IP.  
   - Evaluasi: **PASS**. Tabel `cache` sudah tersedia melalui migrasi framework bawaan.
3. **Subsistem Session:**  
   - Konfigurasi `.env`: `SESSION_DRIVER=database`.  
   - Temuan Audit: Tabel `sessions` tersedia pada database. Karena API bersifat murni stateless menggunakan Sanctum Bearer Token, driver sesi ini tidak memberikan beban berat pada basis data.

---

## 8. Hasil Audit Kinerja dan Pemeliharaan Kueri

Pemeriksaan dilakukan terhadap potensi hambatan performa database:

1. **Paginasi Konsisten (Pagination Gate):**  
   Seluruh endpoint listing (`categories`, `locations`, `persons`, `assets`, `histories`) menerapkan limit paginasi eksplisit (`min 1, max 100, default 10-15`). Tidak ada endpoint yang membiarkan pemanggilan `select *` tanpa batas secara terbuka.
2. **Pemberantasan N+1 Query (Eager Loading):**  
   Kueri pada `AssetController` dan `PublicAssetScanController` secara konsisten memuat relasi menggunakan deklarasi kolom terpilih:
   ```php
   ->with([
       'category:id,code,name',
       'location:id,name,building_floor',
       'person:id,nip,name,department',
       'photos' => fn ($q) => $q->where('is_primary', true),
   ])
   ```
   Hal ini membatasi jumlah query yang dieksekusi menjadi konstan (2-3 query terindeks) berapapun jumlah aset yang dikembalikan per halaman.
3. **Dampak Soft Delete terhadap Indeks:**  
   Filter bawaan `whereNull('deleted_at')` otomatis ditambahkan oleh Eloquent. Untuk dataset aset di atas puluhan ribu record di masa mendatang, penambahan *composite index* pada `(deleted_at, id)` dapat dipertimbangkan.

---

## 9. Hasil Audit Prosedur Backup dan Pemulihan (Disaster Recovery)

Pemeriksaan terhadap ketersediaan prosedur pencadangan data:

| Komponen Data | Status Prosedur Saat Ini | Tingkat Risiko | Rekomendasi Solusi Operasional |
|---|:---:|:---:|---|
| **Database MySQL (`inventaris_aset_ho`)** | **NOT IMPLEMENTED** | **HIGH** | Belum ada cron job / script otomatis `mysqldump` terjadwal di repository backend. Wajib dibuatkan cron job backup berkala (misal: harian pada jam 02:00 malam) dengan kompresi gzip. |
| **Media Berkas Foto (`storage/app/public/asset-photos`)** | **NOT IMPLEMENTED** | **HIGH** | Belum ada mekanisme sinkronisasi / rsync direktori foto ke penyimpanan sekunder (seperti AWS S3, NAS internal, atau disk cadangan). Wajib disiapkan skrip rsync harian. |
| **Prosedur Pemulihan (Restore Drill)** | **NOT IMPLEMENTED** | **MEDIUM** | Belum ada dokumen SOP langkah demi langkah untuk melakukan *disaster recovery* (uji coba restore dari dump SQL dan arsip file foto ke server baru). |

---

## 10. Pemisahan Konfigurasi Tiga Lingkungan

Berikut adalah matriks acuan konfigurasi untuk pemisahan lingkungan tanpa mengubah berkas `.env` yang ada saat ini:

```
+---------------------+-------------------------+-------------------------+-----------------------------+
| Konfigurasi / Aspek | Lingkungan Lokal (Dev)  | Lingkungan Testing (CI) | Lingkungan Produksi (Prod)  |
+---------------------+-------------------------+-------------------------+-----------------------------+
| APP_ENV             | local                   | testing                 | production                  |
| APP_DEBUG           | true                    | true / false            | false (WAJIB)               |
| APP_URL             | http://localhost:8000   | http://localhost        | https://domain-resmi.com    |
| DB_CONNECTION       | mysql                   | sqlite                  | mysql                       |
| DB_DATABASE         | inventaris_aset_ho      | :memory: (RAM Murni)    | inventaris_aset_ho_prod     |
| LOG_CHANNEL         | stack (single)          | null / single           | daily (retensi 14-30 hari)  |
| LOG_LEVEL           | debug                   | error                   | info / error                |
| CACHE_STORE         | database                | array                   | redis / database            |
| Storage Link        | mklink / junction       | Storage::fake()         | php artisan storage:link    |
| CORS Origin         | * (Wildcard diizinkan)  | N/A                     | https://frontend.domain.com |
+---------------------+-------------------------+-------------------------+-----------------------------+
```

---

## 11. Daftar Temuan Berdasarkan Tingkat Risiko

### A. Critical Risk (0 Temuan)
- *Tidak ditemukan celah keamanan kritis atau kebocoran data pada implementasi backend saat ini.*

### B. High Risk (2 Temuan - Operasional & Backup)
1. **[HIGH] Ketiadaan Skrip Backup Terjadwal Otomatis (NOT IMPLEMENTED):**  
   Basis data aset dan folder foto fisik belum memiliki prosedur pencadangan otomatis di server. Jika terjadi kerusakan perangkat keras atau kegagalan disk pada server produksi, data aset dan riwayat audit terancam hilang permanen.
2. **[HIGH] Parameter APP_DEBUG Masih Aktif di Lingkungan Non-Produksi (WARNING):**  
   Nilai `APP_DEBUG=true` saat ini aman untuk Laragon lokal, namun harus dipastikan diganti menjadi `false` sebelum di-deploy ke publik untuk mencegah *information disclosure* saat terjadi error 500.

### C. Medium Risk (2 Temuan - Logging & CORS)
1. **[MEDIUM] Kebijakan CORS Masih Bersifat Terbuka Penuh (WARNING):**  
   `allowed_origins: ['*']` saat ini memudahkan proses integrasi frontend React lokal. Namun sebelum live, disarankan membatasi origin ke alamat URL resmi frontend React production.
2. **[MEDIUM] Driver Log Menggunakan Single Channel (WARNING):**  
   Penggunaan driver log `single` berisiko menyebabkan file `laravel.log` membesar tanpa kendali jika dibiarkan berbulan-bulan di server produksi tanpa log rotation.

### D. Low Risk (1 Temuan - Pemeliharaan)
1. **[LOW] Tabel Antrean Jobs dan Failed Jobs Belum Dimanfaatkan (PASS):**  
   Tabel `jobs` dan `failed_jobs` ada di database namun tidak terpakai. Tidak mengganggu operasional sistem, namun dapat dibersihkan jika tidak direncanakan penggunaan queue di masa depan.

---

## 12. Rekomendasi Tindakan Menuju Deployment

1. **Langkah Pra-Deployment (Persiapan Server):**
   - Jalankan `php artisan config:cache`, `php artisan route:cache`, dan `php artisan view:cache` pada server produksi untuk memaksimalkan performa eksekusi framework.
   - Buat link simbolik publik storage di server dengan perintah `php artisan storage:link`.
   - Pastikan izin folder (*file permissions*) untuk `storage/` dan `bootstrap/cache/` diberikan akses tulis yang aman bagi web server (`chmod -R 775 storage bootstrap/cache`).
2. **Langkah Pengerasan Konfigurasi (.env Production):**
   - Atur `APP_ENV=production` dan `APP_DEBUG=false`.
   - Tentukan `APP_URL=https://<domain-resmi-perusahaan>`.
   - Ubah `LOG_CHANNEL=daily` dengan `LOG_LEVEL=info`.
3. **Langkah Keberlanjutan Data (Disaster Recovery):**
   - Pasang cron job backup otomatis harian pada sistem operasi server (misal via crontab Linux atau Windows Task Scheduler):
     ```bash
     0 2 * * * mysqldump -u root -p inventaris_aset_ho | gzip > /backup/db_$(date +\%Y\%m\%d).sql.gz
     0 3 * * * rsync -avz /laragon/www/inventaris-aset-ho/storage/app/public/asset-photos/ /backup/photos/
     ```

---

## 13. Kesimpulan Kesiapan Operasional Backend

> ### **STATUS OPERASIONAL: MEMENUHI SYARAT & SIAP DEPLOY (PRODUCTION-READY WITH CONFIG HARDENING)**
> 
> Backend Laravel `inventaris-aset-ho` memiliki stabilitas arsitektur kode yang sangat matang, kontrak REST API yang konsisten, penanganan error JSON yang terstruktur rapi, mekanisme transaksi atomik yang teruji, dan perlindungan privasi yang solid. Backend dinyatakan **siap digunakan secara operasional** setelah parameter lingkungan produksi (`APP_DEBUG`, `APP_URL`, `LOG_CHANNEL`) disesuaikan dan prosedur backup terjadwal diaktifkan pada server target.

---

## 14. Berkas yang Diperiksa

Pemeriksaan dilakukan secara langsung terhadap berkas-berkas berikut:
- **Konfigurasi & Routing:**
  - `bootstrap/app.php`
  - `.env` *(pemeriksaan variabel operasional tanpa menampilkan data rahasia)*
  - `config/app.php`
  - `config/database.php`
  - `config/filesystems.php`
  - `config/logging.php`
  - `config/sanctum.php`
  - `config/session.php`
  - `routes/api.php`
  - `routes/console.php`
- **Controller & Logika Bisnis:**
  - `app/Http/Controllers/Api/AuthController.php`
  - `app/Http/Controllers/Api/AssetController.php`
  - `app/Http/Controllers/Api/AssetPhotoController.php`
  - `app/Http/Controllers/Api/PublicAssetScanController.php`
  - `app/Http/Controllers/Api/CategoryController.php`
  - `app/Http/Controllers/Api/LocationController.php`
  - `app/Http/Controllers/Api/PersonController.php`
- **Struktur Basis Data:**
  - Seluruh berkas pada direktori `database/migrations/`
- **Sistem Pengujian:**
  - `tests/Feature/ApiIntegrationTest.php`
  - `tests/run_test.php`
