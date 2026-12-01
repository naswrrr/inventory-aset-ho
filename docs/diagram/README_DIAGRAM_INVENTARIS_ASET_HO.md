# KATALOG DOKUMENTASI DIAGRAM BPMN DAN ERD
## SISTEM INFORMASI INVENTARIS ASET KANTOR OPERASIONAL (HO)
**Project:** `inventaris-aset-ho`  
**Lokasi Direktori:** `docs/diagram/`  
**Framework:** Laravel 13 & React 19 SPA  
**Tanggal Rilis:** 30 November 2026  

---

## 1. Daftar Dokumen Diagram

| No | Nama Dokumen | Format | Cakupan & Fokus Alur |
|---|---|:---:|---|
| 1 | [ERD_INVENTARIS_ASET_HO.md](file:///c:/laragon/www/inventaris-aset-ho/docs/diagram/ERD_INVENTARIS_ASET_HO.md) | Markdown & Mermaid Crow's Foot | Struktur basis data MySQL aktual, 7 entitas bisnis, relasi, kardinalitas, kamus data lengkap, dan tabel pendukung framework. |
| 2 | [BPMN_PROSES_INVENTARIS_ASET_HO.md](file:///c:/laragon/www/inventaris-aset-ho/docs/diagram/BPMN_PROSES_INVENTARIS_ASET_HO.md) | Markdown & Mermaid Flowchart | Arsitektur proses bisnis global, kolaborasi lintas pool antara Admin IT dan Pengguna Umum, serta siklus hidup aset (*end-to-end*). |
| 3 | [BPMN_PENGELOLAAN_ASET_ADMIN_IT.md](file:///c:/laragon/www/inventaris-aset-ho/docs/diagram/BPMN_PENGELOLAAN_ASET_ADMIN_IT.md) | Markdown & Mermaid Swimlanes | Alur bisnis internal Admin IT: login Sanctum, CRUD master data (Kategori, Lokasi, PIC), registrasi aset, mutasi aset, jejak audit otomatis, dan kelola foto fisik. |
| 4 | [BPMN_PUBLIC_QR_SCAN.md](file:///c:/laragon/www/inventaris-aset-ho/docs/diagram/BPMN_PUBLIC_QR_SCAN.md) | Markdown & Mermaid Swimlanes | Alur pemindaian stiker QR Code oleh Pengguna Umum (bebas login), validasi cepat regex UUID v4, rate limiting, dan penyajian data profil publik. |
| 5 | [bpmn_pengelolaan_aset_admin_it.bpmn](file:///c:/laragon/www/inventaris-aset-ho/docs/diagram/bpmn/bpmn_pengelolaan_aset_admin_it.bpmn) | BPMN 2.0 XML Resmi | File standar industri BPMN 2.0 XML untuk alur Admin IT (kompatibel dengan Camunda Modeler, bpmn.io, Signavio). |
| 6 | [bpmn_public_qr_scan.bpmn](file:///c:/laragon/www/inventaris-aset-ho/docs/diagram/bpmn/bpmn_public_qr_scan.bpmn) | BPMN 2.0 XML Resmi | File standar industri BPMN 2.0 XML untuk alur pemindaian publik QR Code. |
| 7 | [LAPORAN_PEMBUATAN_BPMN_ERD_INVENTARIS_ASET_HO.md](file:///c:/laragon/www/inventaris-aset-ho/docs/diagram/LAPORAN_PEMBUATAN_BPMN_ERD_INVENTARIS_ASET_HO.md) | Markdown | Laporan formal pertanggungjawaban verifikasi dan penyusunan dokumentasi diagram. |

---

## 2. Tujuan Setiap Diagram

1. **Entity Relationship Diagram (ERD):**
   - Menjelaskan arsitektur data persisten di RDBMS MySQL secara presisi.
   - Menggambarkan derajat relasi (kardinalitas) dan batasan integritas kunci asing (*foreign key constraints* seperti `RESTRICT`, `CASCADE`, dan `SET NULL`).
   - Menyediakan referensi atribut teknis, tipe data, indeks unik, serta karakteristik khusus (JSON specs, UUID, SoftDeletes, dan append-only audit trail).
2. **BPMN Pengelolaan Aset (Admin IT):**
   - Menjelaskan bagaimana Administrator IT berinteraksi dengan antarmuka React dan bagaimana backend Laravel merespons secara aman.
   - Menjelaskan mekanisme keamanan token Sanctum, mitigasi *race condition* saat upload foto via `lockForUpdate`, dan pembungkusan transaksi database (`DB::transaction`).
3. **BPMN Scan QR Publik (Guest):**
   - Menjelaskan bagaimana pengguna umum di kantor dapat memverifikasi fisik aset secara instan hanya dengan memindai stiker QR.
   - Menjelaskan lapisan pengamanan *fast-failing* (validasi pola UUID v4 sebelum kueri database) dan *rate limiting*.

---

## 3. Sumber Pemeriksaan dan Landasan Analisis

Dokumentasi diagram disusun murni berdasarkan pembacaan **READ-ONLY** terhadap artefak kode aktual pada repositori `inventaris-aset-ho`:

- **Definisi Skema Basis Data:**
  - `database/migrations/0001_01_01_000000_create_users_table.php`
  - `database/migrations/2026_11_23_000001_create_categories_table.php`
  - `database/migrations/2026_11_23_000002_create_persons_table.php`
  - `database/migrations/2026_11_23_000003_create_locations_table.php`
  - `database/migrations/2026_11_23_000004_create_assets_table.php`
  - `database/migrations/2026_11_23_000005_create_asset_photos_table.php`
  - `database/migrations/2026_11_23_000006_create_asset_histories_table.php`
  - `database/migrations/2026_11_23_150232_create_personal_access_tokens_table.php`
- **Model Eloquent & Relasi:**
  - `app/Models/Asset.php`
  - `app/Models/AssetHistory.php`
  - `app/Models/AssetPhoto.php`
  - `app/Models/Category.php`
  - `app/Models/Location.php`
  - `app/Models/Person.php`
  - `app/Models/User.php`
- **Routing & Controllers Backend:**
  - `routes/api.php` & `routes/web.php`
  - `app/Http/Controllers/Api/AuthController.php`
  - `app/Http/Controllers/Api/CategoryController.php`
  - `app/Http/Controllers/Api/LocationController.php`
  - `app/Http/Controllers/Api/PersonController.php`
  - `app/Http/Controllers/Api/AssetController.php`
  - `app/Http/Controllers/Api/AssetPhotoController.php`
  - `app/Http/Controllers/Api/PublicAssetScanController.php`
- **Dokumentasi Spesifikasi:**
  - `docs/PAKET_INTEGRASI_FRONTEND_REACT_TAHAP_4E.md`
  - `docs/PAKET_SERAH_TERIMA_BACKEND_INVENTARIS_ASET_HO_TAHAP_5H.md`

---

## 4. Status Implementasi yang Digambarkan

| Komponen / Modul | Status Implementasi Backend | Status Implementasi Frontend |
|---|:---:|:---:|
| **Skema Database & Relasi (7 Tabel Bisnis)** | **100% Selesai & Teruji** | - |
| **Autentikasi Admin IT (Sanctum)** | **100% Selesai & Teruji** | **100% Selesai (Tahap 6C)** |
| **Master Data Kategori** | **100% Selesai & Teruji** | **100% Selesai (Tahap 6E1)** |
| **Master Data Lokasi** | **100% Selesai & Teruji** | **100% Selesai (Tahap 6E2)** |
| **Master Data PIC** | **100% Selesai & Teruji** | *Placeholder (Tahap 6D/6E3)* |
| **Manajemen Aset & Foto** | **100% Selesai & Teruji** | *Placeholder (Tahap 6D/6F)* |
| **Scan QR Code Publik** | **100% Selesai & Teruji** | *Placeholder (Tahap 6D/6F)* |

*Catatan: Seluruh diagram menggambarkan kontrak backend yang sudah 100% aktif dan beroperasi, sehingga diagram tetap relevan baik untuk evaluasi backend maupun acuan pengembangan frontend yang sedang berjalan.*

---

## 5. Keterangan Simbol dan Notasi

### A. Notasi ERD (Crow's Foot Notation)
- `||--o{` : Relasi **One-to-Many** wajib (*one and only one* ke *zero or many*). Contoh: 1 Kategori dapat memiliki 0 hingga banyak Aset, tetapi setiap Aset wajib memiliki tepat 1 Kategori.
- `|o--o{` : Relasi **Zero-or-One to Many** (*zero or one* ke *zero or many*). Contoh: 1 PIC dapat memegang 0 hingga banyak Aset, dan suatu Aset dapat bernilai `NULL` (tidak memiliki PIC / unassigned).
- `PK` : Primary Key (Kunci Utama penjamin keunikan baris data).
- `FK` : Foreign Key (Kunci Asing penjaga integritas referensial antar-tabel).

### B. Notasi BPMN 2.0
- **Start Event (Lingkaran Tipis):** Awal mula alur kerja.
- **End Event (Lingkaran Tebal):** Titik terminasi proses kerja.
- **User Task (Kotak Rounded):** Tugas manual yang dijalankan pengguna di antarmuka web.
- **Service Task (Kotak Rounded):** Tugas otomatisasi yang diproses oleh controller/database.
- **Exclusive Gateway (Diamond X):** Titik percabangan logika (*IF-ELSE* eksklusif).
- **Pool & Lane:** Pengelompokan batas tanggung jawab peran pengguna, layanan API, dan database.
