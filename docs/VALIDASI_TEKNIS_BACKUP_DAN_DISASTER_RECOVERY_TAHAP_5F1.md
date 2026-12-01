# VALIDASI TEKNIS RENCANA BACKUP DAN DISASTER RECOVERY (TAHAP 5F1)
**Project:** Inventaris Aset Kantor Pusat (HO) — Backend Laravel 13  
**Status Evaluasi:** Selesai (Audit READ-ONLY)  
**Dokumen Acuan Utama:** `docs/PERENCANAAN_BACKUP_DAN_DISASTER_RECOVERY_TAHAP_5F.md`  
**Tanggal Validasi:** 27 Februari 2026  

---

## 1. Ringkasan Eksekutif Hasil Validasi Teknis

Validasi teknis tahap 5F1 dilakukan sebagai pemeriksaan independen berstatus **READ-ONLY** terhadap dokumen perencanaan backup dan disaster recovery (`docs/PERENCANAAN_BACKUP_DAN_DISASTER_RECOVERY_TAHAP_5F.md`). Validasi ini mencocokkan setiap asumsi dan rekomendasi di dalam dokumen tersebut dengan kondisi implementasi aktual backend Laravel 13, model basis data MySQL, manajemen storage berkas fisik foto, serta batasan infrastruktur pada project `inventaris-aset-ho`.

### Kesimpulan Validasi Tingkat Tinggi:
1. **Status Dokumen Tahap 5F:** Dokumen Tahap 5F merupakan **rancangan arsitektur dan usulan operasional**, bukan sistem pencadangan yang sudah aktif berjalan. Di lingkungan aktual saat ini (Laragon / lokal), **belum terdapat skrip cron backup otomatis, akun Cloud Storage, maupun mekanisme replikasi data**.
2. **Kesesuaian Fondasi Konseptual:** Perencanaan Tahap 5F telah mencakup pilar penting perlindungan data (koordinasi DB-foto, enkripsi arsip, strategi 3-2-1, dan SOP restore).
3. **Celah Teknis yang Ditemukan (Technical Gaps):**
   - **Kerapuhan Konsistensi Tanpa Maintenance Mode:** Asumsi bahwa eksekusi backup berurutan pada jam 02:00 WIB dini hari otomatis menjamin konsistensi data adalah **keliru** jika operasi tulis (*write operations*) tidak dibekukan sementara. Terdapat *race condition* pada alur `AssetPhotoController::store` dan `AssetPhotoController::destroy`.
   - **Desinkronisasi RPO Database vs Foto:** Usulan RPO 2 jam untuk database melalui *binlog* akan menciptakan kerusakan integritas data masif (*broken images*) jika tidak diimbangi dengan sinkronisasi foto pada interval yang identik.
   - **Kelayakan RTO Terhadap Bandwidth Jaringan:** Target RTO 2–4 jam sangat bergantung pada kecepatan unduh arsip offsite. Bila berkas foto mencapai puluhan gigabyte dan koneksi unduh terbatas, RTO tersebut tidak realistis tanpa perlakuan arsitektural khusus.
   - **Cakupan Pemulihan Aplikasi yang Belum Lengkap:** Pemulihan sistem tidak dapat disederhanakan hanya dengan merestore berkas `.sql` dan folder foto; keberhasilan sistem bergantung mutlak pada ketersediaan `APP_KEY`, versi komit Git yang sesuai dengan versi migrasi database, storage symlink, dan konfigurasi web server.
   - **Verifikasi Integritas Foto Masih Satu Arah:** Kueri pengecekan integritas pada Tahap 5F baru memeriksa record database yang kehilangan file fisik (*broken images*), namun belum memvalidasi keberadaan berkas fisik yatim (*orphan files*) yang tidak tercatat di database.

---

## 2. Hasil Pemeriksaan Berdasarkan 5 Fokus Evaluasi

### A. Fokus 1: Konsistensi Database dan File Foto

#### 1. Analisis Alur Aktual Kode Backend
Pemeriksaan kode sumber pada `app/Http/Controllers/Api/AssetPhotoController.php` dan `app/Http/Controllers/Api/AssetController.php` menunjukkan karakteristik transaksi berkas dan database sebagai berikut:

- **Alur Upload Foto (`AssetPhotoController::store`):**
  1. Validasi request file gambar (`image|mimes:jpeg,png,jpg,webp|max:5120`).
  2. Berkas fisik disimpan ke disk **sebelum** record database dibuat:
     ```php
     $path = $photoFile->store('asset-photos', 'public');
     ```
  3. Transaksi database `DB::transaction(...)` dieksekusi untuk menyimpan record pada tabel `asset_photos` dan memperbarui `primary_photo_id` jika diperlukan.
  4. Jika transaksi database gagal, file yang terlanjur terunggah dihapus pada blok `catch` (`Storage::disk('public')->delete($path)`).

- **Alur Hapus Foto (`AssetPhotoController::destroy`):**
  1. Record database dihapus terlebih dahulu di dalam `DB::transaction(...)`.
  2. Berkas fisik pada storage dihapus **setelah** transaksi database berhasil di-commit:
     ```php
     Storage::disk('public')->delete($photo->file_path);
     ```

- **Alur Hapus Aset (`AssetController::destroy`):**
  1. Menjalankan *Soft Delete* pada tabel `assets` (`deleted_at` terisi).
  2. Record `asset_photos` dan berkas fisik foto **tidak dihapus dari disk** agar riwayat aset tetap utuh.

#### 2. Kelemahan Backup Berurutan Pukul 02:00 WIB Tanpa Pembekuan Akses
Tahap 5F mengusulkan menjalankan `mysqldump` terlebih dahulu kemudian diikuti pengarsipan berkas `tar -czf` direktori foto. Di lingkungan produksi yang melayani request secara terus menerus (*concurrent traffic*), jeda waktu (time window) antara dump database dan pengarsipan foto menimbulkan risiko inkonsistensi serius (*race condition*):

| Skenario Transaksi Bersamaan | Dampak pada Hasil Backup | Status Integritas Restore |
|---|---|---|
| **User mengunggah foto baru** saat `mysqldump` sedang berjalan atau tepat setelah dump selesai, tetapi sebelum `tar` foto selesai. | Database dump belum mencatat foto baru, tetapi berkas fisik foto baru sudah masuk dan terbawa ke dalam arsip `tar`. | **Orphan File:** File fisik tersimpan di disk hasil restore, tetapi tidak ada record-nya di database. Membuang kapasitas storage. |
| **User menghapus foto** tepat setelah `mysqldump` selesai dan sebelum `tar` foto selesai dieksekusi. | Database dump mencatat foto masih ada, tetapi file fisik sudah terhapus dari disk sehingga tidak masuk ke dalam arsip `tar`. | **Broken Image (Fatal):** Halaman detail aset atau scan QR publik menampilkan error 404 / gambar rusak karena record database menunjuk ke path yang tidak ada. |
| **Request upload foto sedang berlangsung** saat dump dimulai (file fisik tertulis di disk, koneksi database timeout/terputus). | File tertulis di disk tanpa pernah ada record database yang terbentuk. | **Orphan File:** Menumpuk file tidak terdata. |

#### 3. Rekomendasi Teknis Mutlak:
1. **Wajib Mengaktifkan Maintenance Mode Selama Proses Backup:**  
   Untuk menjamin konsistensi *point-in-time* absolut, skrip backup harian wajib membekukan operasi tulis dengan menjalankan:
   ```bash
   php artisan down --secret="backup-maintenance-bypass" --retry=60
   ```
   Setelah proses `mysqldump` dan pembuatan arsip `tar` selesai (estimasi durasi < 1–3 menit), sistem segera diaktifkan kembali:
   ```bash
   php artisan up
   ```
2. **Alternatif Lanjutan (Zero Downtime):**  
   Jika perusahaan menolak downtime beberapa menit pada jam 02:00 WIB, pencadangan konsisten hanya dapat dicapai melalui teknologi **Storage Volume Snapshot terkoordinasi** (misalnya AWS EBS Snapshot / LVM Snapshot) yang membekukan I/O filesystem dan database flush secara simultan (`FLUSH TABLES WITH READ LOCK`).

---

### B. Fokus 2: Validasi Strategi Cadangan 3-2-1

Konsep strategi 3-2-1 yang dirancang pada Tahap 5F dievaluasi terhadap kesiapan teknis dan infrastruktur nyata:

```
RANCANGAN STRATEGI 3-2-1:
Salinan 1 (Production) ──► Server Produksi Aktif (Disk Utama)
Salinan 2 (Local Copy) ──► Partisi/Storage Cadangan Lokal Server
Salinan 3 (Offsite)    ──► Cloud Storage / Remote Datacenter Terpisah
```

#### 1. Pemisahan Fisik Media (Bukan Sekadar Partisi Logikal)
- **Koreksi Kritis:** Menyimpan Salinan 2 pada folder `/var/backups` di dalam hard disk/SSD yang sama dengan sistem operasi atau direktori web root **BUKAN** merupakan pemisahan dua media berbeda. Jika controller disk atau drive fisik mengalami kerusakan fatal (*hardware failure*), Salinan 1 dan Salinan 2 akan musnah bersamaan.
- **Standar Valid:** Salinan 2 wajib disimpan pada volume fisik/block storage terpisah (misalnya dedicated secondary drive, NFS storage internal, atau NAS lokal perusahaan).

#### 2. Independensi Salinan Offsite dan Isolasi Blast Radius
- Salinan 3 (Offsite) wajib berada pada penyedia cloud atau pusat data yang independen secara fisik, logikal, dan jaringan dari server produksi.
- **Perlindungan Kredensial (Least Privilege):** Server produksi yang menjalankan skrip pengunggahan cadangan ke Cloud Storage (S3 / GCS / R2) **hanya boleh diberikan izin tulis terbatas (`PutObject`)**.
- **Kunci Pengamanan Terhadap Ransomware / Kompromi Server:** Kredensial pada server produksi **dilarang keras** memiliki izin `DeleteObject`, `DeleteBucket`, atau `PutBucketPolicy`.
- **WORM / Object Lock:** Bucket cadangan offsite wajib mengaktifkan kebijakan retensi terkunci (*Compliance/Governance Object Lock*) minimal 30 hari. Kebijakan ini memastikan bahwa seandainya hacker atau script jahat menguasai root server produksi dan mencoba menghapus seluruh cadangan, berkas di cloud storage tetap terlindungi dan tidak dapat dihapus.

#### 3. Status Aktual Ketersediaan:
Rancangan strategi 3-2-1 saat ini **masih berada pada level arsitektur konseptual**. Belum ada akun cloud, bucket terisolasi, maupun media penyimpanan sekunder yang dialokasikan pada project.

---

### C. Fokus 3: Evaluasi Kelayakan RPO dan RTO

#### 1. Evaluasi RPO (Recovery Point Objective)
- **Usulan Awal 24 Jam (Harian):**  
  Sangat realistis dan seimbang untuk aplikasi manajemen inventaris kantor internal. Frekuensi mutasi aset kantor (pendaftaran laptop baru, serah terima monitor, disposisi printer) pada umumnya berlangsung pada jam kerja dan tidak bernilai ribuan transaksi per detik. Toleransi kehilangan data maksimal 1 hari kerja (data hari berjalan) dapat dimitigasi dengan menginput ulang dokumen fisik serah terima/BAST aset.
- **Bahaya Desinkronisasi Bila RPO Database Dipercepat (Contoh: RPO DB = 2 Jam):**  
  Jika tim teknis menerapkan arsip MySQL Binary Log (*binlog*) untuk menekan RPO database menjadi 2 jam, tetapi berkas foto hanya dicadangkan sekali sehari (RPO foto 24 jam), maka:
  > **Dampak Fatal:** Ketika terjadi pemulihan ke titik waktu 2 jam yang lalu, database memuat ratusan record foto aset yang didaftarkan sepanjang hari tersebut, namun berkas gambar fisiknya **hilang total** karena arsip foto terakhir berasal dari jam 02:00 pagi sebelumnya. Pengguna akan melihat tautan gambar rusak (*broken links*) pada seluruh aset baru.
  - **Prinsip Mutlak:** Nilai RPO database dan RPO berkas foto **wajib setara (synchronized)**, atau foto diunggah langsung ke Cloud Object Storage menggunakan event-driven replication.

#### 2. Evaluasi RTO (Recovery Time Objective)
- **Usulan RTO 2 hingga 4 Jam:**  
  Rincian alokasi waktu pada Tahap 5F (provisioning server 60m, unduh arsip 30m, restore DB & foto 30m, testing 30m) **hanya realistis jika ukuran arsip foto relatif kecil (di bawah 10–20 GB)**.
- **Hambatan Laju Transfer Jaringan (Bandwidth Bottleneck):**  
  Mari hitung skenario pertumbuhan data inventaris aset HO jangka menengah:
  - 10.000 foto aset @ 2 MB = 20 GB (terkompresi gzip ~ 15 GB).
  - Jika server baru di-deploy pada koneksi internet downstream kantor berkecepatan riil 50 Mbps (~6,25 MB/detik):
    $$\text{Waktu Unduh Foto} = \frac{15.000\text{ MB}}{6,25\text{ MB/detik}} = 2.400\text{ detik} \approx 40\text{ menit}$$
  - Jika ukuran data mencapai 50 GB pada kecepatan yang sama, durasi unduh saja memakan waktu **lebih dari 2 jam 15 menit**, melampaui batas toleransi RTO sebelum proses restore dimulai.
- **Kesimpulan RTO:** Target RTO 2–4 jam **dapat dicapai** dengan catatan:
  1. Server pemulihan baru di-deploy pada datacenter cloud yang sama (misal AWS EC2 ke AWS S3 di region yang sama) dengan bandwidth internal gigabit.
  2. Atau, proses disaster recovery menggunakan *pre-provisioned standby server* (warm standby).

#### 3. Batasan Wewenang (Teknis vs Bisnis)
Penentuan angka definitif RPO dan RTO **bukan wewenang tim pengembang backend**, melainkan keputusan manajemen eksekutif / General Affairs berdasarkan kajian *Business Impact Analysis* (BIA) dan ketersediaan anggaran infrastruktur.

---

### D. Fokus 4: Pemulihan Aplikasi Holistik (Bukan Sekadar Database & Foto)

Salah satu kelemahan terbesar dalam pemikiran disaster recovery pemula adalah menganggap bahwa sistem sudah pulih setelah database MySQL di-import dan folder foto diekstrak. Pada arsitektur Laravel modern, **aplikasi web tidak akan berjalan** tanpa pemulihan menyeluruh terhadap elemen-elemen berikut:

```
ARSITEKTUR LENGKAP PEMULIHAN APLIKASI:
┌────────────────────────────────────────────────────────────────────────┐
│ 1. Kode Aplikasi (Git Commit/Release Tag yang Identik dengan DB Schema)│
├────────────────────────────────────────────────────────────────────────┤
│ 2. Konfigurasi Lingkungan (.env Produksi, terutama APP_KEY & DB Auth)  │
├────────────────────────────────────────────────────────────────────────┤
│ 3. Runtime Environment (PHP >= 8.3, Ekstensi Wajib, Composer Dependencies)│
├────────────────────────────────────────────────────────────────────────┤
│ 4. Basis Data (MySQL Schema & Data dari .sql.gz)                       │
├────────────────────────────────────────────────────────────────────────┤
│ 5. Berkas Media Fisik (storage/app/public/asset-photos)                │
├────────────────────────────────────────────────────────────────────────┤
│ 6. Storage Symlink (php artisan storage:link)                          │
├────────────────────────────────────────────────────────────────────────┤
│ 7. Hak Akses Berkas (Permission 775 & Ownership www-data)              │
├────────────────────────────────────────────────────────────────────────┤
│ 8. Web Server & Reverse Proxy (Nginx/Apache VHost, SSL Certificate)    │
└────────────────────────────────────────────────────────────────────────┘
```

#### 1. Dependensi Kode Sumber dan Versi Migrasi Basis Data
- Jika database hasil restore berisi tabel dan kolom dari batch migrasi terakhir (misalnya migrasi `2026_02_27_...`), tetapi server baru men-clone branch Git lama yang belum memiliki model/kolom tersebut, backend akan langsung *crash* dengan error `Column not found` atau `Internal Server Error (500)`.
- **Mitigasi Wajib:** Setiap bundle backup wajib mencatat Git Commit Hash aktif (`git rev-parse HEAD`) ke dalam file `manifest.json`.

#### 2. Ketergantungan Kritis pada `APP_KEY`
- Laravel menggunakan `APP_KEY` untuk mengenkripsi cookie, payload session, dan data terenkripsi.
- Lebih penting lagi, token autentikasi **Laravel Sanctum** mengandalkan `APP_KEY` untuk enkripsi dan verifikasi state tertentu. Jika server baru men-generate key baru via `php artisan key:generate`, maka seluruh token autentikasi mobile/frontend yang masih aktif akan rusak, dan pengguna terpaksa login ulang secara tidak wajar.
- **Mitigasi Wajib:** Berkas `.env` produksi (atau minimal variabel `APP_KEY`) harus disimpan terpisah di brankas kata sandi perusahaan (Password Manager / KMS) yang aman.

#### 3. Storage Symlink dan Hak Akses Filesystem
- Foto aset yang diekstrak ke `storage/app/public/asset-photos` **tidak akan dapat diakses publik melalui browser** sebelum perintah berikut dijalankan:
  ```bash
  php artisan storage:link
  ```
  Perintah ini membuat symlink dari `public/storage` ke `storage/app/public`.
- Direktori `storage/` dan `bootstrap/cache/` wajib diberikan izin tulis penuh kepada pengguna web server (`chown -R www-data:www-data storage bootstrap/cache` dan `chmod -R 775 storage bootstrap/cache`), jika tidak, Laravel akan melempar error `Permission denied` saat menulis log atau mengunggah foto baru.

#### 4. Dependensi Runtime PHP dan Ekstensi
Server pemulihan wajib memenuhi spesifikasi runtime backend `inventaris-aset-ho`:
- PHP versi >= 8.3.
- Ekstensi PHP wajib: `pdo_mysql`, `mbstring`, `fileinfo` (untuk validasi MIME type foto), `gd` atau `imagick` (pemrosesan gambar), `openssl`, `tokenizer`, `xml`, `ctype`, `json`, `curl`, `zip`.
- Composer 2.x dengan instalasi bersih tanpa dev dependencies:
  ```bash
  composer install --no-dev --optimize-autoloader
  ```

---

### E. Fokus 5: Verifikasi Integritas Foto Dua Arah (Two-Way Reconciliation)

Pada dokumen Tahap 5F Bab 7, skrip verifikasi yang diusulkan hanya berupa kueri SQL satu arah:
```sql
SELECT id, asset_id, file_path FROM asset_photos WHERE ... (cek file di disk)
```

Skrip di atas hanya mendeteksi **Kasus A (Database -> Disk)**. Hal ini belum memadai untuk prosedur audit integritas komprehensif.

#### 1. Validasi Dua Arah yang Wajib Diterapkan:

```
VERIFIKASI INTEGRITAS DUA ARAH:
[ Tabel Database: asset_photos ] ──Arah 1: Deteksi Missing Files──► [ Folder: asset-photos/ ]
[ Tabel Database: asset_photos ] ◄──Arah 2: Deteksi Orphan Files─── [ Folder: asset-photos/ ]
```

- **Arah 1: Record Database Tanpa Berkas Fisik (*Missing Files / Broken Links*)**
  - **Penyebab:** Berkas fisik gagal ter-backup, terhapus manual, atau disk corrupt.
  - **Dampak:** Frontend/Mobile menampilkan gambar rusak (*broken image icon*).
  - **Tindakan:** Tandai record sebagai bermasalah, koordinasikan untuk unggah ulang dokumen fisik.
- **Arah 2: Berkas Fisik di Disk Tanpa Record Database (*Orphan Files / Ghost Files*)**
  - **Penyebab:** Transaksi upload gagal di tengah jalan (file tersimpan di disk namun database rollback), atau backup foto memuat sisa file yang telah dihapus dari DB.
  - **Dampak:** Direktori membengkak secara tidak terkontrol, meningkatkan biaya storage dan memperpanjang waktu transfer backup tanpa nilai operasional.
  - **Tindakan:** Skrip audit mencocokkan seluruh nama file di direktori fisik dengan kolom `file_path` pada tabel `asset_photos` dan kolom `purchase_receipt_path` pada tabel `assets`. File yang tidak memiliki induk dipindahkan ke folder karantina atau dihapus.

#### 2. Kebutuhan Verifikasi Checksum Kriptografi (Hash SHA-256)
- Setiap kali bundle backup diciptakan, skrip pencadangan wajib menghasilkan berkas `manifest.json` yang memuat checksum SHA-256 dari seluruh file arsip:
  ```json
  {
    "created_at": "2026-02-27T02:00:00Z",
    "git_commit": "a1b2c3d4e5f6...",
    "files": [
      {
        "name": "database_20260227_020000.sql.gz",
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "size_bytes": 10485760
      },
      {
        "name": "photos_20260227_020000.tar.gz",
        "sha256": "cca9b870e2815779c6d3765e90d1bf2a2491b8d7ff6b3a98ef2e22c15928b1fb",
        "size_bytes": 157286400
      }
    ]
  }
  ```
- Sebelum proses pemulihan (restore) dijalankan, skrip wajib memvalidasi ulang:
  ```bash
  sha256sum -c manifest.sha256
  ```
  Langkah ini menjamin bahwa arsip tidak mengalami kerusakan bit (*bit rot*), transfer yang terputus sebagian (*truncated archive*), atau manipulasi oleh pihak yang tidak bertanggung jawab.

---

## 3. Matriks Ketidaksesuaian Teknis dan Keterbatasan Rancangan Tahap 5F

Tabel berikut merangkum poin-poin ketidaksesuaian teknis antara dokumen perencanaan Tahap 5F dengan implementasi dan kebutuhan nyata sistem:

| No | Komponen Tahap 5F | Temuan & Keterbatasan Teknis Nyata | Tingkat Risiko | Rekomendasi Koreksi |
|:--:|---|---|:---:|---|
| 1 | **Metode Eksekusi Backup Jam 02:00 WIB** | Dilakukan secara berurutan tanpa menghentikan operasi tulis aplikasi Laravel. Menimbulkan celah *race condition* upload/delete foto. | **Tinggi (High)** | Tambahkan aktivasi mode pemeliharaan otomatis (`php artisan down` dan `up`) di dalam wrapper skrip backup. |
| 2 | **Strategi 3-2-1 Media Simpan** | Salinan lokal di server produksi rentan dianggap media berbeda meskipun masih di drive fisik yang sama. | **Sedang (Medium)** | Wajibkan Salinan 2 berada di media fisik / block volume terpisah dari OS. |
| 3 | **Kredensial Cloud Offsite** | Belum mendefinisikan pembatasan hak akses kredensial server (*write-only*) dan kebijakan *Object Lock (WORM)*. | **Tinggi (High)** | Kredensial server hanya boleh `PutObject`. Aktifkan WORM immutability pada bucket cloud. |
| 4 | **Keseimbangan RPO** | Usulan RPO database 2 jam (binlog) tidak sinkron dengan backup foto harian (24 jam). | **Tinggi (High)** | RPO foto dan database wajib diselaraskan pada interval waktu yang sama. |
| 5 | **Estimasi RTO 2–4 Jam** | Tidak memperhitungkan kendala *bandwidth bottleneck* saat mengunduh data foto berukuran puluhan gigabyte dari internet publik. | **Sedang (Medium)** | Syaratkan server pemulihan berada pada cloud datacenter yang memiliki koneksi internal langsung ke storage backup. |
| 6 | **Cakupan Pemulihan Aplikasi** | Mengasumsikan sistem pulih hanya dengan restore DB dan foto, tanpa menyertakan kode aplikasi, `APP_KEY`, dan symlink. | **Kritis (Critical)** | Lengkapi SOP pemulihan dengan langkah clone Git commit identik, restore `APP_KEY`, `storage:link`, dan izin direktori. |
| 7 | **Verifikasi Integritas Foto** | Kueri verifikasi hanya satu arah (DB mencari file fisik), mengabaikan berkas fisik yatim (*orphan files*). | **Rendah (Low)** | Tambahkan audit dua arah (DB -> File dan File -> DB) serta hash manifest SHA-256. |

---

## 4. Rekomendasi Koreksi dan Penyempurnaan Prosedur

Berdasarkan hasil temuan di atas, prosedur operasional standar (SOP) pencadangan dan pemulihan disempurnakan sebagai berikut:

### A. Prosedur Pencadangan Terpadu yang Disempurnakan (Backup SOP)
1. **Prapencadangan (Pre-backup):**
   - Catat commit hash Git aktif: `GIT_COMMIT=$(git rev-parse HEAD)`.
   - Aktifkan mode pemeliharaan: `php artisan down --secret="backup-secret-key" --retry=60`.
2. **Pencadangan Konsisten (Atomic Execution):**
   - Jalankan `mysqldump` dengan flag `--single-transaction --quick --routines --triggers`.
   - Kompresi file SQL menjadi `.sql.gz`.
   - Arsipkan direktori `storage/app/public/asset-photos/` menjadi `.tar.gz`.
3. **Pascapencadangan (Post-backup):**
   - Segera normalkan aplikasi kembali: `php artisan up`. (Downtime aplikasi hanya berlangsung selama proses pembacaan DB & pengarsipan, sekitar 1–2 menit).
4. **Verifikasi dan Pengamanan Cadangan:**
   - Hitung nilai hash SHA-256 untuk seluruh file arsip dan tulis ke `manifest.json`.
   - Enkripsi bundle arsip menggunakan GPG / AES-256 dengan private key yang tersimpan di luar server.
   - Unggah bundle arsip terenkripsi ke Cloud Storage terisolasi (Salinan 3) menggunakan kredensial *write-only*.
   - Salin bundle ke storage disk sekunder internal (Salinan 2).

### B. Prosedur Pemulihan Terpadu yang Disempurnakan (Disaster Recovery SOP)
1. **Penyediaan Server & Environment:**
   - Siapkan server Linux dengan PHP >= 8.3, ekstensi lengkap, Nginx/Apache, dan MySQL >= 8.0.
   - Clone repository Git pada commit hash yang tertera pada `manifest.json`.
   - Salin berkas `.env` resmi dari brankas kunci perusahaan (pastikan `APP_KEY` dan konfigurasi DB cocok).
   - Jalankan `composer install --no-dev --optimize-autoloader`.
2. **Unduh dan Validasi Kriptografi:**
   - Unduh bundle arsip dari Cloud Storage offsite.
   - Dekripsi berkas menggunakan private key resmi.
   - Jalankan `sha256sum -c manifest.sha256` untuk memastikan integritas berkas 100% sebelum diekstraksi.
3. **Pemulihan Data & Media:**
   - Buat database MySQL baru dan import file `.sql.gz`.
   - Ekstrak berkas foto ke `storage/app/public/asset-photos/`.
4. **Aktivasi Sistem Laravel:**
   - Buat symlink publik: `php artisan storage:link`.
   - Atur izin folder: `chown -R www-data:www-data storage bootstrap/cache && chmod -R 775 storage bootstrap/cache`.
   - Bersihkan dan bangun ulang cache konfigurasi:
     ```bash
     php artisan config:cache
     php artisan route:cache
     php artisan view:cache
     ```
5. **Verifikasi Fungsional (Post-Restore Smoke Test):**
   - Jalankan skrip audit foto dua arah (cek missing files dan orphan files).
   - Lakukan uji coba login API Admin IT (`POST /api/login`).
   - Akses endpoint scan publik (`GET /api/public/assets/scan/{code}`) untuk memastikan gambar foto aset tampil sempurna.

---

## 5. Daftar Keputusan yang Memerlukan Persetujuan Manajemen Perusahaan

Implementasi otomasi sistem cadangan dan pemulihan bencana tidak dapat diselesaikan semata-mata pada tataran teknis pemrograman tanpa keputusan resmi dari pimpinan organisasi / pemangku kepentingan. Berikut adalah daftar keputusan yang memerlukan persetujuan manajemen:

| No | Aspek Keputusan | Pilihan Kebijakan | Rekomendasi Tim Teknis | Konsekuensi Biaya / Operasional |
|:--:|---|---|---|---|
| 1 | **Target Resmi RPO** | • 24 Jam (Harian)<br>• 2 Jam (Replikasi Binlog) | **24 Jam (Harian)** | RPO 24 jam sangat efisien dari segi biaya server dan mencukupi untuk kebutuhan inventaris kantor HO. RPO 2 jam menuntut sinkronisasi storage real-time. |
| 2 | **Target Resmi RTO** | • 2–4 Jam (Standard)<br>• < 1 Jam (Hot Standby) | **2–4 Jam (Standard)** | RTO 2-4 jam menggunakan skenario *cold-standby restore*. RTO < 1 jam membutuhkan infrastruktur server siaga aktif (*hot-standby*) yang menggandakan biaya sewa bulanan. |
| 3 | **Penyedia & Anggaran Cloud Offsite** | • Cloudflare R2 (Bebas biaya egress)<br>• AWS S3 (Standar industri)<br>• NAS Internal Kantor Cabang | **Cloudflare R2 atau AWS S3** | Membutuhkan alokasi anggaran kartu kredit perusahaan / akun cloud resmi dengan penagihan bulanan berbasis kapasitas terpakai. |
| 4 | **Izin Jendela Pemeliharaan (Maintenance Window)** | • Diizinkan (02:00–02:05 WIB)<br>• Ditolak (Harus 100% Zero Downtime) | **Diizinkan (5 Menit Dini Hari)** | Mengaktifkan `php artisan down` selama 2 menit menjamin konsistensi data absolut tanpa biaya infrastruktur kompleks snapshot disk. |
| 5 | **Jadwal dan Otorisasi Restore Drill** | • Setiap 6 Bulan Sekali<br>• Setiap 1 Tahun Sekali | **Setiap 6 Bulan Sekali** | Memerlukan alokasi waktu kerja staf IT selama setengah hari untuk menguji coba pemulihan di server terisolasi. |
| 6 | **Pengelolaan Brankas Kunci Enkripsi (`APP_KEY` & GPG)** | • Password Manager Terpusat Perusahaan (1Password/Bitwarden)<br>• Cloud KMS (AWS/GCP KMS) | **Password Manager Terpusat Perusahaan** | Memerlukan prosedur tata kelola kunci rahasia agar kunci dekripsi tidak hilang saat personil IT berganti. |

---

## 6. Kesimpulan Kesiapan Rencana Backup dan Restore

1. **Status Kesiapan Konseptual:** **SIAP DENGAN CATATAN PENYEMPURNAAN (READY WITH REVISIONS)**.  
   Rancangan pada dokumen Tahap 5F memberikan peta jalan yang solid, namun wajib dilengkapi dengan mitigasi *race condition* (maintenance mode), integrasi pemulihan kode/environment (`APP_KEY`, Git commit, symlink), dan audit integritas foto dua arah.
2. **Status Kesiapan Operasional Lapangan:** **BELUM DIIMPLEMENTASIKAN (PENDING INFRASTRUCTURE & MANAGEMENT DECISIONS)**.  
   Sistem backup otomatis belum aktif di server lokal maupun staging karena belum tersedianya akun Cloud Storage resmi, server offsite, dan persetujuan formal dari manajemen perusahaan terkait batas RPO/RTO serta anggaran penyimpanan.
3. **Kesiapan Backend Laravel:**  
   Arsitektur backend Laravel 13, perlakuan transaksi foto pada `AssetPhotoController`, soft delete aset, dan struktur penyimpanan `storage/app/public/asset-photos` telah terverifikasi stabil, konsisten, dan sepenuhnya mendukung implementasi prosedur pencadangan atomik yang dirumuskan dalam dokumen validasi ini.
