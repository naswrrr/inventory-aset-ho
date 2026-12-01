# PERENCANAAN BACKUP DAN DISASTER RECOVERY BACKEND (TAHAP 5F / 5F3)
**STANDAR OPERASIONAL PROSEDUR (SOP) PENCADANGAN DAN PEMULIHAN SISTEM**

**Project:** Sistem Informasi Inventaris Aset Head Office (`inventaris-aset-ho`)  
**Lokasi Project:** `C:\laragon\www\inventaris-aset-ho`  
**Versi Dokumen:** 2.1 (Revisi Final Terkoreksi — Tahap 5F3)  
**Tanggal Penyusunan Awal:** 27 November 2026 (Tahap 5F)  
**Tanggal Pembaruan Terakhir:** 27 November 2026 (Tahap 5F3)  
**Status Dokumen:** **DOKUMEN PERENCANAAN TEKNIS & STANDAR OPERASIONAL PROSEDUR (SOP)**  
**Mode Pengerjaan:** **READ-ONLY (Penyusunan dokumen perencanaan tanpa eksekusi skrip, backup, atau restore)**  
**Target Pengguna Dokumen:** System Administrator, DevOps / Infrastructure Engineer, IT Security Officer, dan IT Operations Lead  

---

## Riwayat Revisi Dokumen

| Versi | Tanggal | Acuan / Tahapan | Ringkasan Perubahan | Penanggung Jawab |
|:---:|:---:|:---:|---|:---:|
| **1.0** | 27/11/2026 | Tahap 5F | Penyusunan awal rancangan strategi backup database MySQL, folder foto aset, rotasi GFS, dan SOP pemulihan bencana. | Tim Backend |
| **2.0** | 27/11/2026 | Tahap 5F1 & 5F2 | Penyempurnaan SOP pasca-audit teknis 5F1: batasan `php artisan down`, integrasi pemulihan aplikasi, dan konsep verifikasi dua arah. | Tim Backend & DevOps |
| **2.1** | 27/11/2026 | Tahap 5F3 | **Koreksi Teknis Mendalam Pasca-Audit 5F3:**<br>1. **Koreksi Penghentian Penulisan (Bab 3):** Memperjelas bahwa `queue:restart` bukan penghenti antrean; merinci penghentian worker via Supervisor/systemd, penanganan cron/scheduler, pemeriksaan transaksi aktif InnoDB (`innodb_trx`), dan penanganan in-flight request tanpa secret hardcoded.<br>2. **Koreksi Snapshot Volume Opsi B (Bab 4):** Menegaskan bahwa read lock MySQL tidak mengunci filesystem foto; snapshot multi-volume wajib dikoordinasikan di tingkat infrastruktur storage.<br>3. **Koreksi Mekanisme Checksum (Bab 6 & 7):** Standardisasi format `checksums.sha256` untuk `sha256sum -c`, penegasan timeline hash, pembedaan pra/pasca-enkripsi, dan pembaruan data ilustrasi manifest.<br>4. **Koreksi Dampak `APP_KEY` dan Sanctum (Bab 7 Langkah 4):** Mengoreksi klaim bahwa Sanctum token terhapus; menjelaskan bahwa token disimpan dalam bentuk hash SHA-256, sedangkan `APP_KEY` berdampak pada enkripsi Laravel, cookie, dan session.<br>5. **Koreksi Skrip Rekonsiliasi Foto (Bab 7 Langkah 8):** Mengganti kolom menjadi `photo_path` aktual, menghapus `purchase_receipt_path` yang tidak ada di schema, dan merumuskan kueri READ-ONLY dua arah yang akurat.<br>6. **Pengamanan Perintah Destruktif (Bab 7):** Menambahkan klausul pengamanan dan verifikasi operator sebelum eksekusi `DROP DATABASE` dan pembersihan direktori.<br>7. **Koreksi Metode Enkripsi & Kredensial:** Memisahkan konsep AES-256 simetris dan GPG asimetris, serta menghapus contoh password interaktif terbuka `-p[PASS]`.<br>8. **Koreksi Permission:** Menyesuaikan user/group PHP-FPM aktual dan membedakan permission direktori (`755`/`775`) dan file (`644`/`664`).<br>9. **Koreksi Jumlah Tabel Aktual (Bab 1):** Mengoreksi jumlah tabel menjadi 16 tabel aktual (7 tabel bisnis, 1 tabel Sanctum, 8 tabel framework) dari 10 migrasi. | Tim Backend & DevOps |

---

## 1. Ringkasan Kondisi Aktual Sistem

Berdasarkan audit database Tahap 2A, audit operasional Tahap 5C, checklist deployment Tahap 5D1, dan validasi teknis Tahap 5F1–5F3:

| Aspek Operasional | Kondisi Aktual Sistem Saat Ini | Status Kesiapan | Catatan Teknis & Batasan Aktual |
|---|---|:---:|---|
| **Aplikasi & Framework** | Laravel 13 (PHP 8.4) di lingkungan lokal Laragon | **SIAP** | Kode stabil; 90/90 skenario uji integrasi lolos pada SQLite `:memory:` (memvalidasi kontrak API dan logika bisnis, bukan mekanisme backup/restore). |
| **Basis Data Utama** | MySQL Server lokal (`inventaris_aset_ho`) | **SIAP (Lokal)** | Terdiri dari **16 tabel aktual** (7 tabel bisnis: `users`, `categories`, `persons`, `locations`, `assets`, `asset_photos`, `asset_histories`; 1 tabel Sanctum: `personal_access_tokens`; 8 tabel framework: `sessions`, `password_reset_tokens`, `cache`, `cache_locks`, `jobs`, `job_batches`, `failed_jobs`, `migrations`) dari 10 file migrasi. |
| **Media Berkas Foto** | Direktori lokal `storage/app/public/asset-photos/` | **SIAP (Lokal)** | Junction `public/storage` terbentuk. Format path tersimpan pada kolom `photo_path` di tabel `asset_photos`. |
| **Otomatisasi Backup** | Belum diimplementasikan skrip otomatis | **BELUM SIAP** | **Belum ada** skrip cron job, runner, atau service pencadangan aktif di server lokal maupun repository. |
| **Infrastruktur Target** | Server produksi, OS, dan media simpan cadangan | **BELUM DITENTUKAN** | Menunggu keputusan manajemen terkait pemilihan provider Cloud VPS / On-Premise dan bucket cloud. |
| **Prosedur Pemulihan** | Standar Operasional Prosedur tertulis | **SIAP (DOKUMEN)** | Dokumen ini mendefinisikan SOP resmi pemulihan terpadu sebelum sistem memasuki tahap produksi. |

---

## 2. Arsitektur Backup yang Direkomendasikan (Prinsip 3-2-1)

Untuk melindungi data aset perusahaan dari ancaman kerusakan perangkat keras (*hardware failure*), kesalahan manusia (*human error*), serangan siber (*ransomware*), maupun bencana fisik, arsitektur pencadangan dirancang mengikuti prinsip **3-2-1 Backup Rule**:

```
+---------------------------------------------------------------------------------------------------+
|                                  ARSITEKTUR BUNDLE BACKEND                                         |
+---------------------------------------------------------------------------------------------------+
|  [SERVER PRODUKSI UTAMA]                                                                          |
|   1. MySQL Database (`inventaris_aset_ho`)  -------\                                              |
|   2. Storage Foto (`storage/app/public/asset-photos`) -\                                          |
|                                                         \                                         |
|  [PIPELINE BUNDLE TERKOORDINASI (Off-Peak: 02.00 AM)]    \                                        |
|   - Pembekuan Mutasi Terkoordinasi (Prasyarat & Lock)     \                                       |
|   - mysqldump (--single-transaction) -> db.sql.gz          +--> [BUNDLE BACKUP TERENKRIPSI]       |
|   - Tar/Archive asset-photos -> photos.tar.gz             /    - ID Bundle: BKP_YYYYMMDD_HHMMSS   |
|   - Manifest & Checksum SHA-256 (checksums.sha256)      /     - Git Commit, Metadata & Checksum   |
|   - Enkripsi Arsip (GPG Asimetris / AES-256 Simetris)  /                                          |
+-------------------------------------------------------/-------------------------------------------+
                                                       /
                        +-----------------------------+-----------------------------+
                        |                                                           |
                        v                                                           v
       [MEDIA LOKAL TERPISAH (Salinan 1 & 2)]                       [OFFSITE STORAGE (Salinan 3)]
       - Partisi / Volume Block Fisik Terpisah                      - Cloud Object Storage (S3 / R2 / GCS)
       - Retensi Cepat (7–14 Hari)                                  - Bucket Terisolasi (Immutability / WORM)
       - Pemulihan Cepat (*Local Rollback*)                         - Retensi Jangka Panjang (30–90 Hari)
```

### Prinsip 3-2-1:
1. **3 Salinan Data:** 1 data produksi aktif + 1 cadangan sekunder di server (drive/volume terpisah dari OS) + 1 cadangan offsite di luar server.
2. **2 Media Berbeda:** Media penyimpanan disk server lokal (block storage/secondary drive) dan Cloud Object Storage terisolasi (bukan sekadar partisi pada drive yang sama).
3. **1 Salinan Offsite:** Salinan di luar data center utama dengan kebijakan hak akses minimal (*write-only*) dan perlindungan *Object Lock / WORM* (Write Once, Read Many).

---

## 3. Prasyarat dan Pembekuan Mutasi Sebelum Pencadangan

### A. Batasan Mekanisme Pembekuan Bawaan Laravel
1. **Batasan `php artisan down`:**  
   Perintah `php artisan down` **hanya mencegat request HTTP** yang masuk melalui web server / routing Laravel. Perintah ini **sama sekali tidak menghentikan** proses yang berjalan di luar siklus HTTP request, seperti background worker, scheduled task, atau koneksi langsung database.
2. **Karakteristik `php artisan queue:restart`:**  
   Perintah `php artisan queue:restart` **hanya mengirimkan instruksi restart ke worker setelah job yang sedang diproses selesai**. Ini **BUKAN** perintah untuk menghentikan worker secara permanen, dan **BUKAN jaminan antrean berhenti seketika**. Worker yang menerima sinyal restart dapat mengambil job berikutnya sebelum proses restart selesai sepenuhnya, tergantung konfigurasi process manager.
3. **Risiko Durasi Transaksi Masuk (*In-Flight Requests*):**  
   Grace period 5–10 detik **bukan jaminan** seluruh request yang sedang berjalan telah selesai. Operasi unggah berkas foto berukuran besar (hingga 5 MB) pada jaringan lambat atau query pelaporan kompleks membutuhkan waktu pemrosesan lebih lama.

### B. Prosedur Prasyarat Sebelum Eksekusi Backup (Pre-Backup Checklist)
Skrip otomatisasi pencadangan wajib menjalankan urutan validasi berikut secara ketat sebelum membuat arsip:

1. **Aktivasi Mode Pemeliharaan Tanpa Secret Statis:**  
   Aktifkan maintenance mode untuk menolak request HTTP publik baru:
   ```bash
   php artisan down --retry=60
   ```
   > [!NOTE]
   > Hindari menyimpan *maintenance bypass secret* statis di dalam file skrip backup atau dokumentasi publik. Jika bypass dibutuhkan oleh tim pemeliharaan, gunakan token dinamis yang di-generate saat runtime dan segera dimusnahkan.

2. **Penghentian Antrean Job via Process Manager:**  
   Hentikan proses penerimaan job baru dan nonaktifkan worker secara terkendali melalui pengelola proses server (Supervisor atau systemd):
   ```bash
   # Contoh jika menggunakan Supervisor:
   sudo supervisorctl stop laravel-worker:*

   # Contoh jika menggunakan systemd:
   sudo systemctl stop laravel-worker.service
   ```
   Pastikan seluruh background job aktif telah tuntas dan status worker adalah `STOPPED`.

3. **Penonaktifan Sementara Cron / Scheduler:**  
   Jeda eksekusi cron sistem (`crontab`) atau matikan sementara scheduler agar `php artisan schedule:run` tidak mengeksekusi job terjadwal yang memutasi data selama proses pencadangan.

4. **Pemeriksaan Transaksi Aktif dan Kueri Penulisan Database:**  
   Perintah `SHOW PROCESSLIST` hanya menampilkan koneksi yang terhubung saat itu, namun tidak membuktikan bahwa transaksi penulisan telah selesai. Skrip backup wajib memeriksa transaksi aktif pada engine InnoDB:
   ```sql
   -- Memeriksa transaksi InnoDB yang masih berjalan
   SELECT trx_id, trx_state, trx_started, trx_query 
   FROM information_schema.innodb_trx;
   ```
   Pastikan kueri di atas menghasilkan 0 baris (tidak ada transaksi aktif) sebelum proses dump dimulai.

---

## 4. Strategi Snapshot Konsisten Database dan Foto

Untuk menjamin konsistensi titik waktu (*point-in-time consistency*) tanpa korupsi data, dipilih salah satu dari dua strategi berikut sesuai kapabilitas infrastruktur:

### Opsi A: Koordinasi Tingkat Aplikasi & Database (Rekomendasi Utama Lingkungan Standar)
1. **Jendela Pemeliharaan Sesaat:** Sistem masuk mode pemeliharaan dan seluruh proses penulisan dibekukan mengikuti *Pre-Backup Checklist* pada Bab 3.
2. **Dump Database Atomik:**  
   Menjalankan `mysqldump` dengan engine InnoDB (menggunakan prompt interaktif atau credential option file `--defaults-file` / MySQL login path, **tanpa menuliskan password di parameter command line**):
   ```bash
   mysqldump --defaults-extra-file=/etc/mysql/backup.cnf --single-transaction --quick --routines --triggers --default-character-set=utf8mb4 inventaris_aset_ho | gzip -9 > /backup/staging/db_inventaris_YYYYMMDD_HHMMSS.sql.gz
   ```
3. **Pengarsipan Folder Foto:**  
   Segera setelah dump database selesai (dalam kondisi sistem penulisan masih dibekukan), arsipkan direktori fisik foto aset:
   ```bash
   tar -czf /backup/staging/photos_inventaris_YYYYMMDD_HHMMSS.tar.gz -C storage/app/public asset-photos
   ```
4. **Reaktivasi Sistem Terpadu:**  
   Aktifkan kembali worker, cron, dan buka maintenance mode aplikasi:
   ```bash
   sudo supervisorctl start laravel-worker:*
   php artisan up
   ```

### Opsi B: Snapshot Terkoordinasi Multi-Volume (Strategi Lanjutan / Enterprise)
> [!IMPORTANT]
> **Klarifikasi Batasan Teknis Read Lock:**  
> Perintah `FLUSH TABLES WITH READ LOCK` pada MySQL **HANYA membekukan operasi penulisan pada basis data**. Perintah ini **SAMA SEKALI TIDAK MENGUNCI filesystem**, sehingga tidak mencegah penulisan berkas fisik foto ke direktori `storage/`.

Jika perusahaan memilih arsitektur snapshot volume disk untuk mencapai *near-zero downtime*:
1. **Koordinasi Aplikasi Wajib:** Aplikasi dan background worker tetap wajib dikoordinasikan agar tidak menulis berkas foto ke disk saat snapshot diinisiasi.
2. **Infrastruktur Multi-Volume Konsisten:** Jika database MySQL dan storage foto berada pada volume block disk yang terpisah, infrastruktur cloud/storage **wajib mendukung mekanisme snapshot multi-volume yang crash-consistent** (misalnya *AWS EBS Multi-Volume Snapshots* atau *LVM Consistency Group*).
3. **Pertahankan Lock Selama Inisiasi:** Kunci `FLUSH TABLES WITH READ LOCK` harus dipertahankan selama proses pembentukan snapshot point-in-time berlangsung, dan baru dilepaskan (`UNLOCK TABLES;`) setelah status snapshot volume berhasil terdaftar di level storage controller.
4. **Validasi Khusus:** Opsi B diberi label sebagai **strategi tingkat lanjut (advanced)** yang wajib diuji coba, divalidasi, dan di-benchmark secara khusus pada platform penyedia infrastruktur yang kelak dipilih. Jangan mengasumsikan durasi pembekuan pasti berlangsung dalam milidetik tanpa pengujian beban riil.

---

## 5. Keseimbangan Target RPO Database dan Foto Aset

> [!IMPORTANT]
> **Harmonisasi RPO Mutlak:** Recovery Point Objective (RPO) untuk basis data MySQL dan media berkas foto **WAJIB SETARA DAN SEIMBANG**.

- **Bahaya Desinkronisasi:**  
  Jika RPO database dipersempit menjadi 2 jam (misal via arsip *MySQL Binary Log*), namun RPO foto tetap harian (24 jam), maka saat pemulihan bencana dilakukan ke titik 2 jam yang lalu:
  - Database memuat seluruh transaksi pendaftaran aset pada hari tersebut.
  - Namun, berkas fisik foto yang diunggah sepanjang hari tersebut **hilang** karena arsip foto terakhir berasal dari jam 02:00 pagi sebelumnya.
  - **Hasil:** Tautan gambar rusak (*broken image links*) massal pada aplikasi dan tampilan QR scan publik.
- **Standar Kebijakan:**
  - **Model Standar (Rekomendasi Teknis):** **RPO = 24 Jam** untuk database dan foto aset (keduanya dicadangkan bersamaan setiap malam).
  - **Model Lanjutan (Bila Disetujui Manajemen):** **RPO < 2 Jam** hanya dapat diterapkan jika storage berkas foto menggunakan replikasi tersinkronisasi instan (*Real-Time Object Storage Replication* ke bucket cloud) berbarengan dengan MySQL Binlog streaming.

---

## 6. Pengamanan Cadangan, Enkripsi, dan Verifikasi Checksum

### A. Metode Enkripsi Data Cadangan
Pilihan metode enkripsi harus dibedakan secara tegas sesuai kebutuhan operasional:

1. **Enkripsi Asimetris (GPG / PGP) — Direkomendasikan:**  
   - Menggunakan **Public Key** di server produksi untuk mengenkripsi bundle cadangan. Kredensial di server produksi tidak memiliki kemampuan untuk mendekripsi.
   - Menggunakan **Private Key** yang disimpan terisolasi di brankas kunci (*Secret Vault* / Hardware Security Module) di luar server untuk mendekripsi arsip saat proses pemulihan bencana.
2. **Enkripsi Simetris (AES-256):**  
   - Menggunakan satu kunci rahasia (*passphrase / key*) yang sama untuk enkripsi dan dekripsi (misalnya via `openssl enc -aes-256-cbc -salt -pbkdf2`).
   - Kunci simetris wajib disuntikkan secara dinamis saat proses backup dan **dilarang disimpan permanen dalam bentuk teks polos (*plaintext*) di server produksi**.

### B. Standardisasi Format Checksum Kriptografi SHA-256
Untuk menghindari ketidakcocokan format antara metadata JSON dan utilitas CLI Linux `sha256sum`:

1. **Pipeline Pencadangan Wajib Menghasilkan Dua Berkas Validasi:**
   - **`checksums.sha256`:** Berkas teks standar UNIX yang dapat dibaca langsung oleh perintah `sha256sum -c`. Format isi berkas:
     ```text
     [HASH_SHA256_64_KARAKTER]  db_inventaris_YYYYMMDD_HHMMSS.sql.gz
     [HASH_SHA256_64_KARAKTER]  photos_inventaris_YYYYMMDD_HHMMSS.tar.gz
     ```
   - **`manifest.json`:** Berkas metadata terstruktur untuk kebutuhan audit logging dan pelacakan versi.

2. **Tahapan Perhitungan Checksum:**
   - **Tahap 1 (Pra-Enkripsi):** Checksum dihitung pada berkas mentah terkompresi (`.sql.gz` dan `.tar.gz`) segera setelah pembuatannya di direktori staging lokal, lalu dicatat ke `checksums.sha256` dan `manifest.json`.
   - **Tahap 2 (Pasca-Enkripsi):** Jika berkas dienkripsi menjadi `.gpg` atau `.enc`, checksum dari berkas terenkripsi tersebut juga dapat dihitung untuk memvalidasi keutuhan transfer jaringan (*transport integrity*).

3. **Contoh Metadata `manifest.json` (Data Ilustrasi / Mockup):**
   ```json
   {
     "backup_bundle_id": "BKP_INVENTARIS_20261127_020000",
     "timestamp": "2026-11-27T02:00:00+07:00",
     "git_commit": "a1b2c3d4e5f67890123456789abcdef012345678",
     "laravel_version": "13.x",
     "php_version": "8.4",
     "database": {
       "filename": "db_inventaris_20261127_020000.sql.gz",
       "sha256": "ILUSTRASI_SHA256_HASH_ARSIP_DATABASE_64_KARAKTER_HEX",
       "tables_count": 16
     },
     "storage": {
       "filename": "photos_inventaris_20261127_020000.tar.gz",
       "sha256": "ILUSTRASI_SHA256_HASH_ARSIP_FOTO_ASET_64_KARAKTER_HEX",
       "files_count": 280
     }
   }
   ```

### C. Verifikasi Fitur Object Lock / WORM per Penyedia Storage
Fitur *Write Once, Read Many* (WORM / Object Lock) bertujuan mengunci berkas cadangan agar **tidak dapat dimodifikasi atau dihapus oleh siapapun** (termasuk penyerang yang mengompromikan server utama) selama masa retensi:
- **AWS S3:** Fitur *Object Lock* wajib diaktifkan saat bucket pertama kali dibuat, dan memerlukan *Bucket Versioning* aktif (mode *Compliance* atau *Governance* minimal 30 hari).
- **Cloudflare R2:** Fitur *Object Lock / Retention Period* harus dikonfigurasi melalui Cloudflare Dashboard / API.
- **Google Cloud Storage (GCS):** Memerlukan konfigurasi *Bucket Lock* dengan *Retention Policy*.
- **MinIO / Self-Hosted S3:** Memerlukan konfigurasi Object Locking saat inisialisasi volume.
- **Catatan Wajib:** Tim infrastruktur **wajib memverifikasi kapabilitas dan dokumentasi resmi penyedia storage terpilih** sebelum menetapkan bucket target pencadangan.

---

## 7. Prosedur Pemulihan Bencana Lengkap (Disaster Recovery SOP)

Pemulihan bencana menyeluruh (*Complete Application Recovery*) mencakup 9 tahapan berurutan:

```
[Tahap 1: Deklarasi Insiden & Pembekuan Akses]
                    │
                    ▼
[Tahap 2: Pengunduhan, Dekripsi & Verifikasi Checksum SHA-256]
                    │
                    ▼
[Tahap 3: Penyediaan Runtime & Clone Kode (Commit Identik)]
                    │
                    ▼
[Tahap 4: Pemulihan Konfigurasi Lingkungan & APP_KEY dari Secret Vault]
                    │
                    ▼
[Tahap 5: Pemulihan Basis Data MySQL Terverifikasi (Pencegahan Eksekusi Destruktif)]
                    │
                    ▼
[Tahap 6: Pemulihan Berkas Foto Terverifikasi & Storage Symlink]
                    │
                    ▼
[Tahap 7: Penataan Hak Akses Presisi Sesuai User Web Server Aktual]
                    │
                    ▼
[Tahap 8: Rekonsiliasi Integritas Foto Dua Arah (photo_path)]
                    │
                    ▼
[Tahap 9: Smoke Testing, Konfigurasi Web Server & Rilis Operasional]
```

### Langkah 1: Identifikasi dan Deklarasi Insiden
- Identifikasi tingkat kerusakan (kerusakan perangkat keras, serangan malware, atau kehilangan data).
- Alihkan traffic DNS ke halaman pemeliharaan statis untuk mencegah pengguna mengirimkan request baru.

### Langkah 2: Pengunduhan, Dekripsi, dan Validasi Checksum SHA-256
1. Unduh bundle cadangan (`checksums.sha256`, `manifest.json`, arsip terenkripsi) dari penyimpanan offsite ke direktori kerja pemulihan.
2. Lakukan dekripsi arsip menggunakan private key (GPG) atau passphrase resmi dari brankas kunci.
3. **Verifikasi Integritas Kriptografi Wajib Sebelum Ekstraksi / Impor:**
   ```bash
   sha256sum -c checksums.sha256
   ```
   > [!CRITICAL]
   > **EKSTRAKSI ARSIP DAN IMPOR DATABASE HANYA BOLEH DILAKUKAN JIKA SELURUH CHECKSUM BERTATUS "OK".**  
   > Jika terjadi kegagalan checksum, proses restore **wajib segera dihentikan** dan gunakan bundle cadangan alternatif untuk mencegah korupsi sistem.

### Langkah 3: Penyediaan Runtime dan Clone Repositori Kode
- Pastikan server target memiliki runtime yang sesuai:
  - PHP versi >= 8.3 dengan ekstensi wajib: `pdo_mysql`, `mbstring`, `fileinfo`, `gd`/`imagick`, `curl`, `zip`, `xml`, `openssl`.
  - Composer versi 2.x.
  - MySQL Server versi >= 8.0.
- Clone repositori backend resmi dan checkout ke **commit hash yang tercantum pada `manifest.json`**:
  ```bash
  git checkout [GIT_COMMIT_HASH_DARI_MANIFEST]
  ```
  *Tujuan:* Menjamin struktur tabel pada database hasil restore 100% cocok dengan kode model, migrasi, dan controller backend.
- Instalasi dependensi produksi bersih:
  ```bash
  composer install --no-dev --optimize-autoloader
  ```

### Langkah 4: Pemulihan Konfigurasi Lingkungan dan `APP_KEY`
- Ambil berkas `.env` produksi dari brankas rahasia terpusat (*Secret Vault* / Password Manager perusahaan).
- **Klarifikasi Hubungan `APP_KEY` dan Sanctum:**
  > [!NOTE]
  > Token autentikasi *Laravel Sanctum* disimpan pada tabel `personal_access_tokens` dalam bentuk **hash SHA-256 (`token` column)**, bukan dienkripsi simetris dengan `APP_KEY`. Oleh karena itu, pergantian `APP_KEY` tidak otomatis menghapus atau membatalkan personal access token di database.  
  > **Namun, nilai `APP_KEY` yang sama tetap WAJIB dipulihkan** karena seluruh data yang dienkripsi menggunakan fungsi enkripsi Laravel (`Crypt::encryptString`, encrypted model attributes), cookie session terenkripsi, dan payload signed URL bergantung penuh pada kunci ini.
  > **DILARANG menjalankan `php artisan key:generate` pada server pemulihan!**

### Langkah 5: Pemulihan Basis Data MySQL Terverifikasi
> [!CAUTION]
> **PERINGATAN OPERASI DESTRUKTIF TINGKAT TINGGI:**  
> Perintah `DROP DATABASE` akan menghapus seluruh data pada basis data target secara permanen.  
> **Prasyarat Wajib Sebelum Eksekusi:**
> 1. Verifikasi Hostname dan IP server: Pastikan operator berada di server pemulihan / staging terisolasi, **BUKAN server produksi aktif**.
> 2. Konfirmasi nama database target secara eksplisit (`inventaris_aset_ho`).
> 3. Lakukan pencadangan darurat (*safety backup*) terhadap kondisi server target saat ini jika sebelumnya terdapat data.
> 4. Eksekusi hanya boleh dilakukan setelah verifikasi checksum SHA-256 pada Langkah 2 berhasil 100%.

1. Pembuatan database bersih (menggunakan prompt interaktif atau option file, hindari password di command line):
   ```bash
   mysql -u [DB_USER] -p -e "DROP DATABASE IF EXISTS inventaris_aset_ho; CREATE DATABASE inventaris_aset_ho CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
   ```
2. Ekstrak dan impor berkas dump SQL:
   ```bash
   gunzip < db_inventaris_YYYYMMDD_HHMMSS.sql.gz | mysql -u [DB_USER] -p inventaris_aset_ho
   ```
3. Validasi keutuhan tabel dan jumlah record aktual (16 tabel):
   ```bash
   mysql -u [DB_USER] -p -e "USE inventaris_aset_ho; SHOW TABLES; SELECT count(*) AS total_assets FROM assets; SELECT count(*) AS total_photos FROM asset_photos;"
   ```

### Langkah 6: Pemulihan Berkas Foto Terverifikasi dan Storage Link
> [!CAUTION]
> **PERINGATAN OPERASI DESTRUKTIF:**  
> Perintah pembersihan direktori foto berisiko menghapus berkas penting jika variabel path keliru.  
> **Prasyarat Wajib:** Pastikan path direktori target benar dan berkas arsip foto telah lolos verifikasi checksum SHA-256.

1. Bersihkan direktori foto lama pada server pemulihan:
   ```bash
   # Pastikan berada di root direktori project Laravel sebelum menjalankan:
   rm -rf storage/app/public/asset-photos/*
   ```
2. Ekstrak arsip foto cadangan:
   ```bash
   tar -xzf photos_inventaris_YYYYMMDD_HHMMSS.tar.gz -C storage/app/public/
   ```
3. **Buat Symlink Publik Laravel:**
   ```bash
   php artisan storage:link
   ```
   *Tujuan:* Menghubungkan direktori `public/storage` ke `storage/app/public` agar URL foto aset dapat diakses publik oleh browser.

### Langkah 7: Penataan Hak Akses Filesystem Presisi (Permissions)
> [!WARNING]
> **Pencegahan Celah Keamanan Eksekusi:**  
> Hindari pemberian izin `chmod -R 775` atau `chmod -R 777` secara massal. Sumber kode aplikasi (`app/`, `config/`, `routes/`, dll.) harus berstatus *read-only* bagi proses web server.

Penataan hak akses disesuaikan dengan konfigurasi user/group web server dan PHP-FPM aktual (misal: `www-data` pada Ubuntu/Debian, `nginx`/`apache` pada RHEL/CentOS/Rocky, atau user layanan PHP-FPM terkait):

1. **Atur Kepemilikan Khusus Direktori Runtime:**
   ```bash
   # Sesuaikan [WEB_USER] dan [WEB_GROUP] dengan user aktual web server:
   sudo chown -R [WEB_USER]:[WEB_GROUP] storage bootstrap/cache
   ```
2. **Terapkan Izin Minimum Direktori Runtime:**
   - Izin `755` untuk direktori (atau `775` jika deployment user berbagi group yang sama):
     ```bash
     find storage bootstrap/cache -type d -exec chmod 755 {} \;
     ```
   - Izin `644` untuk berkas biasa (atau `664` jika group write diperlukan):
     ```bash
     find storage bootstrap/cache -type f -exec chmod 644 {} \;
     ```

### Langkah 8: Rekonsiliasi Integritas Foto Dua Arah (READ-ONLY)
Jalankan skrip pemeriksaan integritas dua arah berikut melalui Tinker untuk memverifikasi konsistensi relasi antara tabel `asset_photos` (kolom `photo_path`) dan berkas fisik pada disk `public`:

```bash
php artisan tinker --execute="
\$disk = Illuminate\Support\Facades\Storage::disk('public');

// --- ARAH 1: DATABASE KE DISK (Deteksi Missing Files / Broken Images) ---
\$allDbPhotos = App\Models\AssetPhoto::pluck('photo_path')->toArray();
\$missingFiles = 0;

foreach (\$allDbPhotos as \$path) {
    if (!\$disk->exists(\$path)) {
        echo '[ARAH 1 - FILE HILANG DARI DISK] Path: ' . \$path . PHP_EOL;
        \$missingFiles++;
    }
}

// --- ARAH 2: DISK KE DATABASE (Deteksi Orphan Files / Residu Yatim) ---
\$diskFiles = \$disk->allFiles('asset-photos');
\$validDbLookup = array_flip(\$allDbPhotos);
\$orphanFiles = 0;

foreach (\$diskFiles as \$file) {
    if (!isset(\$validDbLookup[\$file])) {
        echo '[ARAH 2 - BERKAS YATIM DI DISK] File: ' . \$file . PHP_EOL;
        \$orphanFiles++;
    }
}

echo '---------------------------------------------------' . PHP_EOL;
echo 'Hasil Rekonsiliasi Integritas Dua Arah:' . PHP_EOL;
echo 'Total Record Foto Database: ' . count(\$allDbPhotos) . PHP_EOL;
echo 'Total Berkas Fisik di Storage: ' . count(\$diskFiles) . PHP_EOL;
echo 'Record Tanpa Berkas Fisik (Missing): ' . \$missingFiles . PHP_EOL;
echo 'Berkas Fisik Tanpa Record (Orphan): ' . \$orphanFiles . PHP_EOL;
"
```

> [!IMPORTANT]
> **Pedoman Penanganan Hasil Rekonsiliasi:**
> - **Skrip Bersifat READ-ONLY:** Skrip di atas murni melakukan deteksi dan pelaporan tanpa memodifikasi database maupun menghapus file di storage.
> - **Tinjauan Manual File Yatim (*Orphan Files*):** Jika ditemukan file yatim, file tersebut **wajib ditinjau secara manual** sebelum dihapus. Residu fisik dapat berasal dari transaksi upload terdahulu yang gagal di-commit atau sisa log kegagalan unlinking.
> - **Batasan Semantik:** Nilai `Missing = 0` dan `Orphan = 0` memvalidasi konsistensi referensial path, namun tidak otomatis menjamin bahwa berkas foto tidak korup secara biner (misal file 0 byte). Pengujian fungsional pada Langkah 9 tetap wajib dijalankan.

### Langkah 9: Konfigurasi Web Server, Smoke Test, dan Rilis Operasional
1. Konfigurasi virtual host Nginx / Apache mengarah ke `public/` dengan rewrite engine aktif dan sertifikat HTTPS/SSL valid.
2. Bangun ulang cache framework produksi:
   ```bash
   php artisan config:cache
   php artisan route:cache
   php artisan view:cache
   ```
3. Eksekusi pengujian smoke testing 12 skenario (Login Admin IT, Profil, Kategori, Daftar Aset, Tampilan Foto, dan Scan QR Publik).
4. Setelah verifikasi disetujui (*Sign-Off*), alihkan traffic DNS kembali ke server baru dan normalkan mode aplikasi:
   ```bash
   php artisan up
   ```

---

## 8. Parameter Operasional yang Merupakan Keputusan Manajemen Perusahaan

Seluruh angka dan rekomendasi teknis di bawah ini merupakan **usulan teknis awal**. Ketetapan final **wajib diputuskan dan disahkan secara resmi oleh Manajemen Perusahaan / General Affairs / IT Steering Committee**:

| Parameter Operasional | Rekomendasi Teknis Awal | Dasar Pertimbangan Teknis | Wewenang Keputusan | Status Keputusan |
|---|---|---|:---:|:---:|
| **Target Resmi RPO** | **24 Jam (Harian)** | Menyeimbangkan volume transaksi inventaris kantor HO dengan efisiensi biaya. Menghindari kerumitan sinkronisasi real-time foto. | Manajemen / GA | Menunggu Persetujuan |
| **Target Resmi RTO** | **2–4 Jam** | Realistis untuk prosedur restore *cold-standby* jika ukuran bundle cadangan masih di bawah 20 GB. | Manajemen / IT Lead | Menunggu Persetujuan |
| **Jadwal Pencadangan** | **Pukul 02:00 WIB** | Jam operasional terendah kantor pusat (*off-peak window*). | IT Operations | Menunggu Persetujuan |
| **Jendela Pemeliharaan** | **Maksimal 5 Menit** | Mengizinkan aktivasi `php artisan down` sesaat saat pencadangan harian demi konsistensi data absolut. | Manajemen Operasional | Menunggu Persetujuan |
| **Penyedia Cloud Offsite** | **Cloudflare R2 / AWS S3** | Menyediakan isolasi cadangan luar kantor dengan fitur Object Lock (WORM). Bebas biaya transfer keluar (R2). | Manajemen / Purchasing | Menunggu Persetujuan |
| **Kebijakan Retensi** | **14 Hari (Lokal), 90 Hari (Cloud)** | Memenuhi standar audit internal tanpa membebani biaya penyimpanan. | IT Security / Legal | Menunggu Persetujuan |
| **Otorisasi Restore Drill** | **Setiap 6 Bulan Sekali** | Simulasi pemulihan terjadwal pada server pengujian untuk membuktikan kelayakan arsip cadangan. | IT Lead / Manajemen | Menunggu Persetujuan |

---

## 9. Kesimpulan dan Kesiapan SOP

1. **Ketepatan Teknis:** Dokumen SOP versi 2.1 ini telah mengoreksi seluruh ketidaktepatan teknis terkait mekanisme penghentian worker, koordinasi snapshot, format checksum, dampak `APP_KEY`, struktur schema `photo_path`, penataan hak akses, dan pengamanan perintah destruktif.
2. **Kejujuran Status Implementasi:** Dokumen ini berstatus **panduan operasional dan perencanaan teknis**. Sistem otomatisasi pencadangan belum aktif di lingkungan lokal maupun staging sampai infrastruktur target dialokasikan dan parameter operasional pada Bab 8 disetujui secara resmi oleh manajemen perusahaan.
3. **Kesiapan Backend Laravel 13:** Struktur skema basis data 16 tabel dan direktori storage berkas foto pada project `inventaris-aset-ho` telah terverifikasi dan siap menjadi objek penerapan SOP ini ketika backend dipindahkan ke server produksi.
