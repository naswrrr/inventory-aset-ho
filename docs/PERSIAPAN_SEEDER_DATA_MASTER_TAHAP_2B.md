# PERSIAPAN DAN VALIDASI SEEDER DATA MASTER INVENTARIS ASET HO (TAHAP 2B)

**Project:** Inventaris Aset HO  
**Root Path:** `C:\laragon\www\inventaris-aset-ho`  
**Waktu Penyusunan:** 2026-11-25 10:32 WIB  
**Status Eksekusi Seeder:** **STANDBY / TIDAK DIEKSEKUSI (Sesuai Batasan Keamanan Tahap 2B)**  
**Status Akun Admin IT:** ID 3, `admin.it@gmail.com`, Aktif, Terlindungi.

---

## 1. Kondisi Awal Tabel Master

Berdasarkan pemeriksaan read-only langsung pada database MySQL `inventaris_aset_ho`:

| Tabel Master | Status Tabel | Jumlah Baris Aktual | Keterangan |
| :--- | :---: | :---: | :--- |
| `categories` | Tersedia | **0 baris** | Belum ada data kategori tersimpan. |
| `locations` | Tersedia | **0 baris** | Belum ada data lokasi tersimpan. |
| `persons` | Tersedia | **0 baris** | Belum ada data karyawan/PIC tersimpan. |
| `users` | Tersedia | **1 baris** | Akun Admin IT ID: 3 (`admin.it@gmail.com`) aktif. |

---

## 2. Analisis Data Kategori yang Disiapkan

### A. Kebutuhan Bisnis Inventaris Head Office (HO)
Aset kantor pusat memerlukan klasifikasi terstandarisasi untuk memudahkan pencatatan, penomoran kode aset, dan filtering dashboard.

### B. Daftar 9 Kategori Standar Aset HO:
1. `LAPTOP` — **Laptop & Notebook** (Komputer portabel untuk operasional kerja karyawan).
2. `PC` — **Desktop PC & Workstation** (Unit komputer desktop, mini PC, dan workstation).
3. `MONITOR` — **Monitor & Display** (Layar monitor komputer, proyektor, dan smart display).
4. `PRINTER` — **Printer & Scanner** (Perangkat cetak dokumen, scan, fotokopi, dan barcode printer).
5. `NETWORK` — **Perangkat Jaringan** (Router, switch jaringan, access point WiFi, dan firewall).
6. `SERVER` — **Server & Storage** (Server rackmount, NAS storage, dan UPS ruang server).
7. `PERIPHERAL` — **Periferal & Aksesori IT** (Keyboard, mouse, docking station, webcam, dan UPS workstation).
8. `FURNITURE` — **Furnitur Kantor** (Meja kerja, kursi kantor, lemari arsip, dan brankas).
9. `KENDARAAN` — **Kendaraan Operasional** (Mobil dinas dan sepeda motor operasional kantor pusat).

---

## 3. Analisis Data Lokasi yang Tersedia & Kebutuhan Konfirmasi

### A. Kebijakan Integritas Bisnis
Sesuai batasan keamanan: **Dilarang keras mengarang nama gedung, lantai, ruangan, atau alamat kantor**.

### B. Kondisi Saat Ini
Daftar denah lantai, ruangan, atau nama gedung kantor pusat resmi belum diserahkan oleh manajemen/klien.

### C. Mekanisme `LocationSeeder`
- Array `$locations` di dalam `LocationSeeder.php` disiapkan dalam kondisi kosong (`[]`).
- Jika dijalankan, seeder akan menampilkan log informatif:
  ```
  LocationSeeder: Daftar lokasi resmi belum dikonfigurasi. Seeder dilewati dengan aman tanpa data fiktif.
  ```
- **Kebutuhan Konfirmasi:** Menunggu daftar resmi ruangan/lokasi penempatan aset HO dari penanggung jawab perusahaan (misal: "Ruang Server IT - Lantai 1", "Ruang Meeting Utama - Lantai 2", dsb.).

---

## 4. Analisis Data Karyawan (Person) & Perlindungan Privasi

### A. Kebijakan Privasi & Anti-Data Fiktif
Sesuai aturan kerja: **Dilarang membuat identitas karyawan fiktif, nama palsu, maupun NIP rekayasa**.

### B. Kondisi Saat Ini
Daftar data induk pegawai/karyawan (PIC aset) belum diserahkan oleh divisi HRD/Manajemen.

### C. Mekanisme `PersonSeeder`
- Array `$officialEmployees` di dalam `PersonSeeder.php` disiapkan kosong (`[]`).
- Jika dijalankan, seeder akan mendeteksi array kosong dan mencatat log:
  ```
  PersonSeeder: Daftar karyawan resmi belum diisi. Seeder dilewati dengan aman untuk mencegah data fiktif.
  ```
- Seeder telah dipersiapkan dengan struktur impor otomatis (`firstOrCreate` pada NIP atau Email) begitu daftar karyawan resmi telah disetujui untuk dimasukkan ke sistem.

---

## 5. Status Seeder

| File Seeder | Status | Keterangan |
| :--- | :---: | :--- |
| `DatabaseSeeder.php` | **Updated** | Mendaftarkan pemanggilan berurutan: `UserSeeder`, `CategorySeeder`, `LocationSeeder`, `PersonSeeder`. |
| `UserSeeder.php` | **Existing** | Menggunakan `User::firstOrCreate(['email' => $email], ...)` — aman dan tidak mereset akun ID 3. |
| `CategorySeeder.php` | **Created** | Berisi 9 kategori aset standar HO dengan mekanisme `updateOrCreate(['code' => ...])`. |
| `LocationSeeder.php` | **Created** | Template idempotent tanpa data fiktif, siap diisi setelah lokasi resmi disetujui. |
| `PersonSeeder.php` | **Created** | Mekanisme input data pegawai tanpa data fiktif, siap diisi data HRD resmi. |

---

## 6. Strategi Mencegah Duplikasi Data (Idempotency)

Seluruh seeder dibangun dengan strategi *idempotent* sehingga aman dijalankan berulang kali tanpa risiko duplikasi atau kegagalan constraint database:

1. **`UserSeeder`:**
   - Kunci Unik: `['email' => $email]`
   - Metode: `firstOrCreate`
   - Hasil: Melewati pembuatan jika Admin IT dengan email tersebut sudah ada.
2. **`CategorySeeder`:**
   - Kunci Unik: `['code' => $cat['code']]`
   - Metode: `updateOrCreate`
   - Hasil: Memperbarui deskripsi dan nama jika kode sudah ada, atau membuat baru jika belum ada. Mencegah pelanggaran constraint `categories_code_unique` dan `categories_name_unique`.
3. **`LocationSeeder`:**
   - Kunci Unik: `['name' => $loc['name'], 'building_floor' => $loc['building_floor']]`
   - Metode: `firstOrCreate`
   - Hasil: Mencegah duplikasi nama ruangan pada lantai yang sama.
4. **`PersonSeeder`:**
   - Kunci Unik: `['nip' => $emp['nip']]` atau `['email' => $emp['email']]`
   - Metode: `firstOrCreate`
   - Hasil: Mencegah duplikasi NIP yang memiliki constraint `persons_nip_unique`.

---

## 7. Risiko Terhadap Data yang Sudah Ada

- **Akun Admin IT (ID: 3):**
  - **Risiko: 0% (Sangat Aman).** `UserSeeder` tidak menggunakan `truncate()` atau `delete()`. Akun Admin IT tidak akan tertimpa atau terhapus.
- **Relasi Database Aset:**
  - Karena tabel `assets`, `asset_photos`, dan `asset_histories` saat ini masih 0 baris, penambahan kategori di masa mendatang tidak akan menimbulkan konflik foreign key.
- **Integritas Database:**
  - Tidak ada perintah migration reset/fresh. Database tetap dalam status operasional.

---

## 8. Daftar File yang Dibuat atau Diubah

1. **File Baru:**
   - `database/seeders/CategorySeeder.php`
   - `database/seeders/LocationSeeder.php`
   - `database/seeders/PersonSeeder.php`
   - `docs/PERSIAPAN_SEEDER_DATA_MASTER_TAHAP_2B.md`
2. **File Diubah:**
   - `database/seeders/DatabaseSeeder.php` (menambahkan pendaftaran pemanggilan seeder master).
3. **File Database / Migrations / Model:**
   - **TIDAK ADA PERUBAHAN.**

---

## 9. Status Kesiapan Menjalankan Seeder

- **CategorySeeder:** **SIAP DIEKSEKUSI** (Menunggu persetujuan user).
- **LocationSeeder:** **SIAP DIEKSEKUSI (SKIPPED DENGAN AMAN)** atau menunggu input daftar gedung/ruangan resmi perusahaan jika ingin langsung diisi.
- **PersonSeeder:** **SIAP DIEKSEKUSI (SKIPPED DENGAN AMAN)** atau menunggu data karyawan resmi jika ingin diisi.
- **DatabaseSeeder:** **SIAP & AMAN DIEKSEKUSI** kapan pun diperintahkan tanpa risiko menghapus akun Admin IT.
