# LAPORAN PEMBUATAN VISUAL DIAGRAM BPMN
**Project:** Inventaris Aset Kantor Operasional HO (`inventaris-aset-ho`)  
**Format Visual:** High-Resolution Vector SVG & Ultra-HD PNG (300 DPI, 2x Scale)  
**Tanggal:** 30 November 2026  
**Status:** Selesai (Gambar Visual Terverifikasi & Siap Laporan KP)  
**Mode Pengerjaan:** READ-ONLY terhadap kode sumber, skema basis data, dan konfigurasi lingkungan.

---

## 1. Ringkasan Eksekutif

Tahap pembuatan visual diagram BPMN telah diselesaikan dengan menghasilkan diagram grafis visual utuh (bukan sekadar kode XML atau teks deskriptif). Diagram BPMN yang dihasilkan mengikuti standar visual Business Process Model and Notation (BPMN 2.0) dengan orientasi horizontal, pembagian swimlane bertingkat yang tegas, penataan node yang proporsional tanpa penumpukan elemen, dan keterbacaan teks yang optimal untuk kebutuhan presentasi maupun penulisan dokumen Laporan Kerja Praktik (KP).

Seluruh alur proses bisnis dirancang berlandaskan implementasi aktual kode backend Laravel 12 dan arsitektur frontend React SPA pada project `inventaris-aset-ho`.

---

## 2. Berkas Hasil yang Dihasilkan

Seluruh berkas visual disimpan pada direktori `docs/diagram/visual/` dan telah disalin ke lingkungan pratinjau Antigravity:

| No | Nama Berkas | Format & Resolusi | Ukuran | Deskripsi & Kegunaan |
|---|---|---|---|---|
| 1 | [`BPMN_PENGELOLAAN_ASET_ADMIN_IT.png`](file:///c:/laragon/www/inventaris-aset-ho/docs/diagram/visual/BPMN_PENGELOLAAN_ASET_ADMIN_IT.png) | Raster PNG (3800 &times; 1640 px) | ~60 KB | Diagram visual resolusi tinggi (Retina 2x scale) alur pengelolaan aset oleh Admin IT. Sangat tajam untuk disisipkan ke Word/PDF laporan KP. |
| 2 | [`BPMN_PENGELOLAAN_ASET_ADMIN_IT.svg`](file:///c:/laragon/www/inventaris-aset-ho/docs/diagram/visual/BPMN_PENGELOLAAN_ASET_ADMIN_IT.svg) | Vektor SVG (Scalable) | ~22 KB | Berkas vektor murni yang dapat diperbesar tanpa pecah, siap diedit di Adobe Illustrator, Inkscape, atau browser. |
| 3 | [`BPMN_PUBLIC_QR_SCAN.png`](file:///c:/laragon/www/inventaris-aset-ho/docs/diagram/visual/BPMN_PUBLIC_QR_SCAN.png) | Raster PNG (3040 &times; 1480 px) | ~55 KB | Diagram visual resolusi tinggi alur public scan QR label aset oleh pengguna umum. |
| 4 | [`BPMN_PUBLIC_QR_SCAN.svg`](file:///c:/laragon/www/inventaris-aset-ho/docs/diagram/visual/BPMN_PUBLIC_QR_SCAN.svg) | Vektor SVG (Scalable) | ~17 KB | Berkas vektor murni alur public scan untuk publikasi visual berkualitas tinggi. |
| 5 | [`bpmn_pengelolaan_aset_admin_it.bpmn`](file:///c:/laragon/www/inventaris-aset-ho/docs/diagram/bizagi/bpmn_pengelolaan_aset_admin_it.bpmn) | BPMN 2.0 XML + DI | ~20 KB | Berkas XML dengan Diagram Interchange lengkap yang dapat dibuka dan diedit di Bizagi Modeler. |
| 6 | [`bpmn_public_qr_scan.bpmn`](file:///c:/laragon/www/inventaris-aset-ho/docs/diagram/bizagi/bpmn_public_qr_scan.bpmn) | BPMN 2.0 XML + DI | ~11 KB | Berkas XML Bizagi Modeler untuk alur public scan. |
| 7 | [Viewer Interaktif Antigravity](file:///C:/Users/Lenovo/.gemini/antigravity/brain/2580ae35-4d2c-4e15-9851-f35002dff368/bpmn_preview.html) | HTML5 Generative UI | ~20 KB | Komponen widget interaktif untuk melihat langsung kedua gambar diagram di dalam Antigravity. |

---

## 3. Ringkasan Proses dan Alur Diagram

### Diagram 1: BPMN Pengelolaan Aset oleh Admin IT
- **Participant / Pool:** Sistem Inventaris Aset Kantor HO
- **Swimlanes (3 Jalur Tanggung Jawab):**
  1. **Lane 1: Admin IT (React SPA):**  
     Berfungsi sebagai antarmuka interaksi pengguna. Menangani input kredensial login, navigasi modul admin, pengisian formulir master data (Kategori, Lokasi, PIC), formulir pendaftaran aset baru, mutasi status/lokasi/penanggung jawab, upload foto fisik aset (slot 1-5), unduh label QR aset, dan aksi logout.
  2. **Lane 2: Backend API (Laravel 12 REST API):**  
     Berfungsi sebagai pusat logika bisnis dan otorisasi. Menjalankan rate limiting percobaan login (`login-throttle: 5 req/min`), verifikasi hash password (`Hash::check`) dan status aktif (`is_active`), penerbitan Bearer Token Sanctum, validasi FormRequest terpusat, penguncian konkurensi data aset (`DB::transaction` + `lockForUpdate`), pembuatan token unik QR (UUID v4), serta pencabutan token saat logout (`currentAccessToken()->delete()`).
  3. **Lane 3: Database & File Storage:**  
     Berfungsi sebagai lapisan persistensi data fisik dan relasional. Menyimpan entitas pengguna & token (`users`, `personal_access_tokens`), entitas master data (`categories`, `locations`, `people`), entitas aset & relasi foto (`assets`, `asset_photos`), pencatatan audit log otomatis (`asset_histories`), dan penyimpanan fisik berkas citra di `storage/app/public/assets`.

### Diagram 2: BPMN Public QR Scan Aset
- **Participant / Pool:** Proses Pemindaian QR Code Aset oleh Publik
- **Swimlanes (3 Jalur Tanggung Jawab):**
  1. **Lane 1: Pengguna Umum / Guest (Smartphone Camera & Mobile Browser):**  
     Pengguna memindai QR code fisik yang tertempel pada label aset menggunakan kamera ponsel pintar, kemudian peramban membuka URL publik tersemat (`/scan/{qr_token}`). Jika sukses, antarmuka menampilkan data publik aset beserta galeri foto. Jika gagal, menampilkan status kesalahan (400 / 404 / 429).
  2. **Lane 2: Backend Public API (Laravel 12 PublicAssetScanController):**  
     Menangani endpoint publik tanpa login (`GET /api/public/scan/{qr_token}`). Menerapkan middleware rate limiter `throttle:60,1` (maksimal 60 request per menit), validasi ekspresi reguler terhadap token UUID v4 (format 8-4-4-4-12 hex), melakukan sanitasi atribut melalui `PublicAssetScanResource` (memfilter ID internal, user audit, dan timestamp privat), serta membungkus URL foto aset ke CDN/storage publik.
  3. **Lane 3: Database (Inventaris Aset DB):**  
     Melakukan eksekusi query pencarian aset: `Asset::with(['category', 'location', 'photos'])->where('qr_token', $token)->whereNull('deleted_at')->first()`. Memastikan data aset yang berstatus soft-deleted tidak dapat diakses publik.

---

## 4. Sumber Acuan dan Landasan Implementasi

Diagram disusun berpatokan ketat pada implementasi teknis aktual yang telah diuji pada tahap-tahap sebelumnya:

1. **Rute dan Endpoint Backend:**
   - `routes/api.php` (`/api/auth/login`, `/api/auth/me`, `/api/auth/logout`, `/api/categories`, `/api/locations`, `/api/people`, `/api/assets`, `/api/public/scan/{qr_token}`).
2. **Controller & Logika Bisnis:**
   - `app/Http/Controllers/Api/AuthController.php`
   - `app/Http/Controllers/Api/CategoryController.php`
   - `app/Http/Controllers/Api/LocationController.php`
   - `app/Http/Controllers/Api/PersonController.php`
   - `app/Http/Controllers/Api/AssetController.php`
   - `app/Http/Controllers/Api/AssetPhotoController.php`
   - `app/Http/Controllers/Api/PublicAssetScanController.php`
3. **Dokumentasi Terintegrasi:**
   - `docs/diagram/BPMN_PENGELOLAAN_ASET_ADMIN_IT.md`
   - `docs/diagram/BPMN_PUBLIC_QR_SCAN.md`
   - `docs/diagram/ERD_INVENTARIS_ASET_HO.md`
   - `docs/PAKET_SERAH_TERIMA_BACKEND_INVENTARIS_ASET_HO_TAHAP_5H.md`

---

## 5. Status Validasi Visual Diagram

| Kriteria Validasi | Status | Catatan Hasil Evaluasi |
|---|---|---|
| **Keterlihatan Visual** | **TERPENUHI** | Diagram diekspor dalam format gambar raster PNG dan vektor SVG yang langsung dapat dilihat secara visual di Antigravity tanpa perlu parser eksternal. |
| **Kejelasan Swimlane** | **TERPENUHI** | Tiga jalur kolaborasi (Frontend, Backend API, Database/Storage) dibedakan dengan warna header kontras (Biru, Hijau, Amber) dan latar belakang transparan beraksen lembut. |
| **Kerapian Alur Panah** | **TERPENUHI** | Garis alur terarah (Sequence Flow) lurus dan ortogonal, dilengkapi panah penunjuk arah (marker end) serta label kondisi percabangan ("Ya", "Tidak", "Limit Habis") berupa badge pill yang jelas. |
| **Pencegahan Elemen Bertumpuk** | **TERPENUHI** | Jarak horizontal (spacing) antar-task minimal 35-60 px, jarak vertikal antar-lane 215-245 px. Tidak ada teks atau bentuk yang saling bertumpuk (zero overlapping). |
| **Keterbacaan Teks (Readability)** | **TERPENUHI** | Tipografi menggunakan keluarga font sistem modern (`Segoe UI`, `Roboto`, `system-ui`) dengan hierarki teks terstruktur: Judul aktivitas (bold 11pt), deskripsi operasi (regular 10pt), dan endpoint teknis/spesifikasi (semibold 9pt). |
| **Standar Simbol BPMN 2.0** | **TERPENUHI** | Menggunakan simbol standar: Start Event (lingkaran hijau), End Event (lingkaran merah ganda/tebal), User Task (persegi bersudut tumpul dengan ikon pengguna), Service Task (persegi bersudut tumpul dengan ikon roda gigi/server), dan Exclusive Gateway (belah ketupat kuning dengan simbol 'X'). |

---

## 6. Keterbatasan dan Catatan Penggunaan

1. **Perbedaan Media Output:**  
   - Format PNG (3800 &times; 1640 dan 3040 &times; 1480 px) ditujukan khusus untuk penulisan laporan dokumen (Word, PDF, slide presentasi) karena ukuran pikselnya yang sangat besar (Retina 2x scale) menjamin teks tidak akan buram saat dicetak dalam format kertas A4/Letter.
   - Format SVG ditujukan untuk penayangan berbasis web atau editing grafis lanjutan.
2. **Kesesuaian dengan Bizagi Modeler:**  
   - Diagram gambar PNG/SVG ini dibuat secara identik dengan semantik berkas `.bpmn` yang tersimpan pada `docs/diagram/bizagi/`. Jika ingin mengubah diagram secara interaktif menggunakan software Bizagi Modeler, gunakan berkas `.bpmn` XML terkait melalui menu **File &rarr; Import &rarr; BPMN (XML)**.
3. **Kepatuhan READ-ONLY:**  
   - Selama proses pembuatan gambar visual dan laporan ini, tidak ada kode program aplikasi, struktur database, kunci lingkungan `.env`, maupun berkas penyimpanan sistem yang dimodifikasi.
