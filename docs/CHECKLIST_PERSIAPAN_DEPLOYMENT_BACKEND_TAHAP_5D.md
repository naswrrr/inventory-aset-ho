# CHECKLIST PERSIAPAN DEPLOYMENT BACKEND (TAHAP 5D)

**Project:** Sistem Informasi Inventaris Aset Head Office (`inventaris-aset-ho`)  
**Lokasi Project:** `C:\laragon\www\inventaris-aset-ho`  
**Tanggal Penyusunan:** 27 November 2026 (Revisi Tahap 5D1)  
**Status Dokumen:** **PANDUAN OPERASIONAL & PRASYARAT DEPLOYMENT RESMI**  
**Mode Pengerjaan:** **READ-ONLY (Tanpa modifikasi kode, database, storage, atau .env lokal)**  
**Target Pengguna Dokumen:** System Administrator, DevOps / Cloud Engineer, Technical Lead, dan Tim Pengembang  

---

## 1. Ringkasan Kondisi Kesiapan

Dokumen checklist ini menyajikan evaluasi kesiapan backend Laravel `inventaris-aset-ho` sebelum dipindahkan ke lingkungan server produksi. Seluruh 90 skenario pengujian integrasi otomatis (Tahap 4F: 45, Tahap 5A: 26, Tahap 5B: 19) telah **lulus pada lingkungan pengujian yang digunakan (SQLite in-memory dan lingkungan lokal Laragon)**.

> [!IMPORTANT]
> Kelulusan 90 skenario pengujian pada lingkungan testing lokal **bukan merupakan jaminan mutlak bahwa aplikasi bebas bug (*bug-free*)**, serta **bukan merupakan bukti keamanan menyeluruh pada infrastruktur server produksi aktual**. Keamanan dan stabilitas operasional nyata di server produksi tetap bergantung pada konfigurasi sistem operasi, isolasi web server, penegakan sertifikat SSL/TLS, *firewall*, hak akses direktori runtime, serta konsistensi prosedur pencadangan data (*disaster recovery*).

### Ringkasan Status Kategori Checklist:
- **SIAP (21 Item):** Fitur dan mekanisme yang sudah terbukti tersedia di repositori (kode endpoint, migrasi database, model relasi, autentikasi Sanctum 8 jam, middleware akun aktif, rate limiting ganda, transaksi atomik, defensive file cleanup, dan test suite otomatis).
- **BELUM SIAP (5 Item):** Kebutuhan operasional yang belum diimplementasikan di repositori atau server (skrip backup database otomatis, skrip sinkronisasi backup foto aset, SOP tertulis pemulihan data bencana, kebijakan retensi arsip, dan konfigurasi rotasi log harian).
- **BELUM DITENTUKAN (9 Item):** Aspek yang sepenuhnya bergantung pada keputusan infrastruktur dan manajemen (spesifikasi hosting server, OS target, domain resmi HTTPS backend & frontend, kredensial MySQL produksi, domain origin CORS produksi, dan lokasi penyimpanan cadangan *offsite*).
- **PERLU VERIFIKASI (5 Item):** Hal yang memerlukan pembuktian langsung di server produksi (kelengkapan ekstensi PHP di server target, izin tulis direktori runtime `storage/` dan `bootstrap/cache/`, penerapan pembatasan CORS produksi, dan simulasi pemulihan data/*restore drill*).
- **BELUM DILAKSANAKAN (12 Skenario):** Skenario verifikasi pasca-deployment (*smoke testing*) yang telah dirancang namun **belum dilaksanakan pada server produksi** sampai deployment fisik benar-benar selesai.

---

## 2. Checklist Lingkungan Server (Server Environment)

| No | Komponen / Kebutuhan | Kondisi Aktual Lokal | Kebutuhan Server Produksi | Tindakan Saat Deployment | Bukti Keberhasilan | Status |
|:--:|---|---|---|---|---|:---:|
| 2.1 | **Sistem Operasi Server** | Windows 11 (Laragon) | Linux (Ubuntu Server LTS direkomendasikan) atau Windows Server | Siapkan OS server dengan update keamanan terbaru | Output `uname -a` atau `winver` | **BELUM DITENTUKAN** |
| 2.2 | **Versi PHP** | PHP 8.4.12 NTS | PHP >= 8.3 (PHP 8.3 atau 8.4) | Pasang PHP-FPM dan CLI sesuai versi yang didukung | Output `php -v` | **SIAP (Lokal) / PERLU VERIFIKASI (Prod)** |
| 2.3 | **Ekstensi PHP Wajib** | Terpasang via Laragon | `pdo_mysql`, `mbstring`, `openssl`, `tokenizer`, `xml`, `ctype`, `json`, `fileinfo`, `gd`/`imagick`, `curl`, `zip` | Aktifkan seluruh ekstensi pada `php.ini` server produksi | Output `php -m` memuat seluruh modul wajib | **PERLU VERIFIKASI** |
| 2.4 | **Composer Package Manager** | Composer 2.x | Composer 2.x | Pasang Composer global di server | Output `composer -V` versi 2.x | **SIAP (Lokal) / PERLU VERIFIKASI (Prod)** |
| 2.5 | **Database Server MySQL** | MySQL 8.x / MariaDB | MySQL Server >= 8.0 atau MariaDB >= 10.5 | Buat instance database dengan charset `utf8mb4` | Koneksi `mysql -u ... -p` berhasil | **BELUM DITENTUKAN** |
| 2.6 | **Web Server** | Nginx / Apache bawaan Laragon | Nginx (direkomendasikan) atau Apache HTTP Server | Konfigurasikan Virtual Host mengarah ke direktori `public/` dengan URL rewriting | Akses HTTP port 80/443 merespons index Laravel | **BELUM DITENTUKAN** |
| 2.7 | **Sertifikat SSL / TLS** | HTTP (tanpa SSL lokal) | HTTPS Aktif (Let's Encrypt / SSL Komersial) | Pasang sertifikat SSL dan paksa pengalihan HTTP ke HTTPS | Gembok hijau HTTPS valid di browser | **BELUM DITENTUKAN** |

---

## 3. Checklist Konfigurasi Produksi (.env & Config)

| No | Parameter Konfigurasi | Nilai Aktual Lokal | Nilai Wajib Produksi | Tindakan Saat Deployment | Bukti Keberhasilan | Status |
|:--:|---|---|---|---|---|:---:|
| 3.1 | **APP_ENV** | `local` | `production` | Atur `APP_ENV=production` pada `.env` produksi | Periksa output `php artisan env` | **SIAP** |
| 3.2 | **APP_DEBUG** | `true` | `false` | Atur `APP_DEBUG=false` untuk mencegah kebocoran stack trace error | Request error menghasilkan `{"message": "Server Error"}` | **SIAP** |
| 3.3 | **APP_KEY** | 32-char Base64 terpasang | Kunci unik produksi baru | Jalankan `php artisan key:generate` di server produksi | Nilai `APP_KEY` terisi di `.env` | **SIAP** |
| 3.4 | **APP_URL** | `http://localhost:8000` | Domain HTTPS resmi backend | Sesuaikan `APP_URL` dengan domain HTTPS resmi backend | `photo_url` pada respon API berawalan `https://` | **BELUM DITENTUKAN** |
| 3.5 | **LOG_CHANNEL & STACK** | `stack` / `single` | `daily` | Ubah `LOG_CHANNEL=daily` dan tetapkan retensi 14 atau 30 hari | File log terbentuk harian: `laravel-YYYY-MM-DD.log` | **BELUM SIAP** |
| 3.6 | **LOG_LEVEL** | `debug` | `info` atau `error` | Ubah `LOG_LEVEL=info` pada `.env` server produksi | Log tidak dipenuhi trace kueri internal | **SIAP** |
| 3.7 | **CORS Origin Restriction** | Wildcard `*` via middleware bawaan | Domain resmi frontend React | Konfigurasi CORS lokal menggunakan *fallback* bawaan framework (`*`). Untuk produksi, domain origin frontend resmi belum ditetapkan dan belum diverifikasi. Diperlukan penentuan origin resmi dan pembatasan konfigurasi CORS produksi. | Origin resmi diizinkan, origin asing ditolak preflight CORS | **BELUM DITENTUKAN / PERLU VERIFIKASI** |
| 3.8 | **Koneksi Database Prod** | DB lokal Laragon | Kredensial MySQL server produksi aman | Isi `DB_HOST`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` melalui secret vault | `php artisan db:monitor` berhasil | **BELUM DITENTUKAN** |
| 3.9 | **Optimasi Cache Laravel** | Belum di-cache (dev mode) | Config, Route, & View ter-cache | Jalankan `php artisan optimize` di server produksi | Folder `bootstrap/cache` memuat file cache | **SIAP** |

---

## 4. Checklist Database dan Master Data

| No | Item Pekerjaan | Kondisi Aktual Lokal | Kebutuhan Server Produksi | Tindakan Saat Deployment | Bukti Keberhasilan | Status |
|:--:|---|---|---|---|---|:---:|
| 4.1 | **Pembuatan Database Kosong** | `inventaris_aset_ho` ada | Database baru bersih untuk produksi | Buat database: `CREATE DATABASE <db_prod> CHARACTER SET utf8mb4;` | Database kosong terverifikasi via CLI MySQL | **BELUM DITENTUKAN** |
| 4.2 | **Eksekusi Migration** | 10 file migrasi tersedia | Migrasi dieksekusi bersih | Jalankan `php artisan migrate --force` | Seluruh 10 tabel terbentuk tanpa error | **SIAP** |
| 4.3 | **Kategori Standar (CategorySeeder)** | 9 kategori resmi tersedia | 9 kategori standar HO disemai | Jalankan `php artisan db:seed --class=CategorySeeder --force` | `SELECT COUNT(*) FROM categories;` menghasilkan 9 | **SIAP** |
| 4.4 | **Inisialisasi Admin IT (UserSeeder)** | Admin ID 3 terkonfigurasi | Akun Admin IT produksi baru | Tetapkan `ADMIN_EMAIL` & `ADMIN_PASSWORD` kuat via environment aman server (password DILARANG dicatat di dokumen/git), jalankan `UserSeeder` | Akun Admin IT terbuat di tabel `users` | **SIAP** |
| 4.5 | **Data Lokasi (Tanpa Rekayasa)** | `LocationSeeder` kosong aman | Data denah/ruangan resmi HO | Input data lokasi resmi via API atau seeder resmi setelah disetujui GA | Tabel `locations` hanya berisi ruangan resmi | **SIAP** |
| 4.6 | **Data PIC Karyawan (Tanpa Rekayasa)** | `PersonSeeder` kosong aman | Data pegawai resmi dari HRD | Input data karyawan resmi via API atau seeder resmi setelah data HRD valid | Tabel `persons` hanya berisi pegawai resmi | **SIAP** |
| 4.7 | **Integritas Foreign Key & Indexes** | Relasi & indeks unik valid | Seluruh FK & indeks aktif | Diuji pada migrasi skema | Tidak ada error penolakan constraint | **SIAP** |
| 4.8 | **Integritas History Append-Only** | Tabel tanpa `updated_at` | Wajib dipertahankan murni | Diuji pada migrasi skema | Kolom riwayat hanya memuat `created_at` | **SIAP** |

---

## 5. Checklist Storage dan Media Foto Aset

| No | Komponen Storage | Kondisi Aktual Lokal | Kebutuhan Server Produksi | Tindakan Saat Deployment | Bukti Keberhasilan | Status |
|:--:|---|---|---|---|---|:---:|
| 5.1 | **Hak Akses Folder Runtime** | Windows permission | Linux permission `775` / `755` | Berikan izin tulis web server ke `storage/` dan `bootstrap/cache/` | `chmod -R 775 storage bootstrap/cache` | **PERLU VERIFIKASI** |
| 5.2 | **Kepemilikan Pengguna (Ownership)**| User Windows lokal | User web server (`www-data` / `nginx`) | Ubah *owner*: `chown -R www-data:www-data storage bootstrap/cache` | Proses PHP-FPM dapat membuat file/folder | **PERLU VERIFIKASI** |
| 5.3 | **Symlink Public Storage** | Junction aktif di lokal | Symlink `public/storage` aktif | Jalankan `php artisan storage:link` di server target | Berkas `public/storage` mengarah ke `storage/app/public` | **SIAP** |
| 5.4 | **Subdirektori Foto Aset** | `asset-photos/` | `storage/app/public/asset-photos/` | Terbuat otomatis saat upload pertama atau disiapkan manual | Berkas foto tersimpan rapi di subfolder | **SIAP** |
| 5.5 | **Validasi & Defensive Cleanup** | Teruji via test suite H.9 | Wajib aktif otomatis di controller | Terverifikasi pada `AssetPhotoController` | Berkas fisik otomatis di-unlink jika DB error | **SIAP** |
| 5.6 | **Akses Gambar via HTTPS** | HTTP lokal | Akses gambar wajib via HTTPS | Akses URL foto diuji melalui browser | Foto aset tampil sempurna tanpa *mixed content* | **BELUM DITENTUKAN** |

---

## 6. Checklist Backup dan Pemulihan (Disaster Recovery)

> [!NOTE]
> Metode pencadangan data sangat bergantung pada sistem operasi dan arsitektur infrastruktur server (misal: Linux cron + utility transfer, Windows Task Scheduler, cloud agent backup, snapshot disk, atau integrasi S3/GCS). Alat bantu seperti `rsync` merupakan salah satu opsi pemindahan file, bukan kewajiban mutlak.
> 
> **Penting Mengenai Konsistensi Waktu (Point-in-Time Consistency):**  
> Pencadangan basis data MySQL dan direktori foto fisik wajib dikoordinasikan pada jendela waktu yang sama (*point-in-time consistent*). Jika pencadangan database dilakukan pada waktu yang berbeda jauh dari pencadangan berkas foto, data berisiko tidak sinkron (muncul record foto di database tanpa berkas fisik di storage, atau sebaliknya). Prosedur pemulihan (*restore*) wajib mencakup pemulihan basis data dan file foto secara bersamaan.

| No | Ruang Lingkup Backup | Kondisi Aktual Lokal | Kebutuhan Server Produksi | Tindakan Saat Deployment | Bukti Keberhasilan | Status |
|:--:|---|---|---|---|---|:---:|
| 6.1 | **Jadwal Backup Database Otomatis** | Belum diimplementasikan | Backup berkala harian otomatis | Pasang script pencadangan database terkompresi sesuai infrastruktur OS | File arsip dump database terbentuk berkala | **BELUM SIAP** |
| 6.2 | **Jadwal Backup Direktori Foto** | Belum diimplementasikan | Sinkronisasi/pencadangan berkas foto harian | Pasang mekanisme backup folder `storage/app/public/asset-photos/` (misal via rsync/s3cmd/cloud sync) | Cadangan direktori foto tersalin lengkap | **BELUM SIAP** |
| 6.3 | **Sinkronisasi Waktu DB & Foto** | Belum diimplementasikan | Jendela waktu eksekusi backup DB dan foto terkoordinasi | Jalankan backup database dan foto dalam satu alur skrip berurutan | Timestamp arsip DB dan arsip foto konsisten | **BELUM SIAP** |
| 6.4 | **Kebijakan Retensi Cadangan** | Belum diimplementasikan | Rotasi penyimpanan 14-30 hari | Pasang skrip penghapusan berkas cadangan lama | Kapasitas disk cadangan stabil tidak membengkak | **BELUM SIAP** |
| 6.5 | **Penyimpanan Terpisah (Offsite)** | Belum diimplementasikan | Arsip disimpan di server/cloud sekunder | Transfer arsip ke Cloud Storage (S3/GCS) atau server NAS terpisah | Cadangan aman jika server utama mengalami *disaster* | **BELUM DITENTUKAN** |
| 6.6 | **SOP Restore Database & Foto** | Belum didokumentasikan | Dokumen prosedur restore tertulis | Susun panduan teknis restore SQL dan ekstraksi file foto | Prosedur restore mencakup DB dan berkas fisik | **BELUM SIAP** |
| 6.7 | **Uji Coba Pemulihan (Restore Drill)**| Belum pernah diuji | Uji coba simulasi bencana berkala | Uji restore dump database dan foto ke server staging pengujian | Data pulih utuh dan sistem dapat login | **PERLU VERIFIKASI** |

---

## 7. Checklist Keamanan dan Operasional

| No | Fitur / Aspek Keamanan | Kondisi Aktual Lokal | Kebutuhan Server Produksi | Tindakan Saat Deployment | Bukti Keberhasilan | Status |
|:--:|---|---|---|---|---|:---:|
| 7.1 | **Enkripsi HTTPS Penuh** | HTTP | Wajib SSL/TLS aktif untuk seluruh traffic | Konfigurasikan sertifikat SSL di web server | Header `Strict-Transport-Security` aktif | **BELUM DITENTUKAN** |
| 7.2 | **Proteksi Endpoint Admin IT** | Teruji via test suite F.1-F.3 | Terproteksi `auth:sanctum` & `EnsureAccountIsActive` | Terverifikasi pada `routes/api.php` | Akses tanpa token menghasilkan HTTP 401 | **SIAP** |
| 7.3 | **Rate Limiting Login** | Teruji via test suite H.1 | `throttle:5,1` aktif | Terverifikasi pada `routes/api.php` | 5 kegagalan memicu HTTP 429 Too Many Requests | **SIAP** |
| 7.4 | **Rate Limiting Scan QR Publik** | Teruji via test suite H.3 | `throttle:60,1` aktif | Terverifikasi pada `routes/api.php` | Permintaan > 60/menit memicu HTTP 429 | **SIAP** |
| 7.5 | **Allowlist Privasi Scan QR** | Teruji via test suite H.4-H.6 | Menghapus serial, harga, NIP, no HP, notes | Terverifikasi pada `PublicAssetScanResource` | Respon JSON publik bersih dari data sensitif | **SIAP** |
| 7.6 | **Masa Berlaku Token Sanctum** | Teruji via test suite A.1 | Kedaluwarsa 8 jam (`expires_at`) | Terverifikasi pada `AuthController::login` | Token kadaluwarsa otomatis ditolak | **SIAP** |
| 7.7 | **Pencatatan Error Server** | `Log::error` aktif | Error sistem tercatat tanpa bocor ke klien | Terverifikasi pada `bootstrap/app.php` | Respon HTTP 500 seragam berformat JSON | **SIAP** |
| 7.8 | **Monitoring Kesehatan Server** | Endpoint bawaan `/up` ada | Endpoint `/up` dipantau uptime monitor | Hubungkan URL `https://api.../up` ke pemantau eksternal | Notifikasi instan saat server backend down | **SIAP** |

---

## 8. Checklist Verifikasi Setelah Deployment (Smoke Testing)

> [!WARNING]
> Tabel di bawah ini memuat **daftar skenario pengujian verifikasi operasional** yang wajib dieksekusi langsung oleh Administrator dan QA Engineer setelah backend terpasang di server produksi. Seluruh item berstatus **BELUM DILAKSANAKAN** sampai ada bukti eksekusi aktual pasca-deployment di server target.

| Langkah | Skenario Verifikasi | Metode & Endpoint | Ekspektasi Respons | Status Pelaksanaan di Produksi |
|:---:|---|---|---|:---:|
| **V.1** | Pemeriksaan Healthcheck Server | `GET /up` | HTTP 200 OK | `[ ] BELUM DILAKSANAKAN` |
| **V.2** | Login Admin IT Produksi | `POST /api/auth/login` | HTTP 200 OK + Bearer Token + `expires_at` (8 jam) | `[ ] BELUM DILAKSANAKAN` |
| **V.3** | Cek Profil Admin Login | `GET /api/auth/me` | HTTP 200 OK + info nama dan email Admin IT | `[ ] BELUM DILAKSANAKAN` |
| **V.4** | Verifikasi Kategori Bawaan | `GET /api/categories?all=true` | HTTP 200 OK + array memuat 9 kategori standar HO | `[ ] BELUM DILAKSANAKAN` |
| **V.5** | Pendaftaran Aset Baru Perdana | `POST /api/assets` | HTTP 201 Created + UUID `qr_token` otomatis | `[ ] BELUM DILAKSANAKAN` |
| **V.6** | Verifikasi Pencatatan Riwayat | `GET /api/assets/{id}/histories` | HTTP 200 OK + riwayat action `created` tercatat | `[ ] BELUM DILAKSANAKAN` |
| **V.7** | Unggah Foto Fisik Perdana | `POST /api/assets/{id}/photos` | HTTP 201 Created + `is_primary: true` + URL valid | `[ ] BELUM DILAKSANAKAN` |
| **V.8** | Pratinjau Foto di Browser | Akses URL `photo_url` langsung | Gambar tampil melalui protokol HTTPS | `[ ] BELUM DILAKSANAKAN` |
| **V.9** | Pemindaian QR Publik Tanpa Login | `GET /api/public/scan/{qr_token}` | HTTP 200 OK (Bebas login, tanpa data sensitif) | `[ ] BELUM DILAKSANAKAN` |
| **V.10**| Pengujian Proteksi Auth Admin | `GET /api/assets` (Tanpa Token) | HTTP 401 Unauthorized | `[ ] BELUM DILAKSANAKAN` |
| **V.11**| Pengujian dari Smartphone Fisik | Buka URL scan QR publik via HP | Halaman memuat respons tanpa kendala jaringan/CORS | `[ ] BELUM DILAKSANAKAN` |
| **V.12**| Logout Admin IT | `POST /api/auth/logout` | HTTP 200 OK + token dicabut permanen | `[ ] BELUM DILAKSANAKAN` |

---

## 9. Daftar Informasi yang Masih Dibutuhkan (Pending Information)

Sebelum pelaksanaan deployment fisik dapat dijadwalkan, tim proyek masih memerlukan kepastian informasi berikut:

1. **[BELUM DITENTUKAN] Detail Server Target:**  
   - Arsitektur infrastruktur: Cloud VPS (AWS/GCP/DigitalOcean) atau Server On-Premise Head Office.
   - Sistem Operasi resmi dan spesifikasi alokasi CPU, RAM, serta tipe media penyimpanan (SSD/NVMe).
2. **[BELUM DITENTUKAN] Nama Domain & Pengaturan DNS:**  
   - Domain resmi untuk backend API (contoh: `https://api-inventaris.perusahaan.co.id`).
   - Domain resmi untuk frontend React (contoh: `https://inventaris.perusahaan.co.id`).
   - Penyedia sertifikat SSL/TLS dan konfigurasi DNS record.
3. **[BELUM DITENTUKAN] Kredensial Basis Data Produksi:**  
   - Host database MySQL, nama database produksi, username khusus aplikasi, dan kata sandi kuat yang dikelola melalui prosedur brankas rahasia (*secret vault*).
4. **[BELUM DITENTUKAN] Kredensial Administrator IT Produksi:**  
   - Alamat email resmi IT Helpdesk / PIC penanggung jawab dan kata sandi awal yang aman. **Kata sandi tidak boleh dicantumkan dalam dokumen ini, repositori git, atau media teks terbuka lainnya.**
5. **[BELUM DITENTUKAN] Master Data Lokasi dan Karyawan Resmi:**  
   - Daftar denah/ruangan kantor pusat resmi dari General Affairs (GA).
   - Daftar NIP, nama, dan departemen karyawan resmi dari Human Resources (HRD).
6. **[BELUM DITENTUKAN] Target Penyimpanan Cadangan Terpisah (Offsite Backup):**  
   - Akun bucket cloud storage (S3/GCS) atau server NAS internal yang dialokasikan khusus untuk menerima arsip cadangan database dan direktori foto secara teratur.

---

## 10. Kesimpulan dan Prasyarat Sebelum Deployment

### Kesimpulan Evaluasi Teknis:
Seluruh 90 skenario pengujian integrasi otomatis backend Laravel `inventaris-aset-ho` telah **lulus pada lingkungan pengujian lokal (SQLite in-memory)**. Tidak ditemukan kesalahan penanganan logika pada 29 endpoint API yang diuji. Namun demikian, kelulusan pada lingkungan uji lokal tersebut **bukan merupakan jaminan bahwa sistem bebas bug di lingkungan produksi riil**, karena stabilitas operasional di server produksi masih mensyaratkan konfigurasi infrastruktur, SSL, izin sistem berkas, dan prosedur pencadangan data yang teruji.

### Prasyarat Mutlak Sebelum Deployment Dijalankan:
1. **Penyelesaian Aspek Backup & Disaster Recovery:**  
   - Siapkan skrip otomatisasi pencadangan berkala untuk database dan direktori foto yang menjaga konsistensi waktu (*point-in-time consistency*).
   - Susun dan dokumentasikan SOP tertulis pemulihan data (*restore procedure*) yang mencakup database sekaligus file foto.
2. **Penyelesaian Parameter Infrastruktur (BELUM DITENTUKAN):**  
   - Tetapkan server hosting, tentukan nama domain HTTPS resmi backend & frontend, dan siapkan sertifikat SSL.
   - Sediakan kredensial database dan kredensial Admin IT produksi melalui prosedur pengelolaan rahasia (*secret manager*) yang aman.
   - Tentukan domain origin resmi frontend dan terapkan pembatasan pada konfigurasi CORS produksi.
3. **Sinkronisasi dengan Tim Frontend React:**  
   - Pastikan tim pengembang frontend React telah mengintegrasikan seluruh 29 endpoint sesuai [`docs/PAKET_INTEGRASI_FRONTEND_REACT_TAHAP_4E.md`](file:///c:/laragon/www/inventaris-aset-ho/docs/PAKET_INTEGRASI_FRONTEND_REACT_TAHAP_4E.md) agar proses *end-to-end testing* pasca-deployment dapat diverifikasi secara bersamaan.
