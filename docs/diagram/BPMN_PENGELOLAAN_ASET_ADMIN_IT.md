# BUSINESS PROCESS MODEL AND NOTATION (BPMN)
## PENGELOLAAN ASET DAN MASTER DATA OLEH ADMIN IT
**Project:** Inventaris Aset Kantor Operasional (HO)  
**Dokumen:** `docs/diagram/BPMN_PENGELOLAAN_ASET_ADMIN_IT.md`  
**Standar Notasi:** BPMN 2.0 (Business Process Model and Notation)  
**Aktor / Pool:** Admin IT & Sistem Inventaris Aset HO  
**Metode Analisis:** 100% Berdasarkan Implementasi Aktual Controller, Requests, dan Frontend  
**Status Evaluasi:** FINAL & TERVERIFIKASI  
**Tanggal Penyusunan:** 30 November 2026  

---

## 1. Ruang Lingkup dan Deskripsi Proses

Diagram BPMN ini memodelkan seluruh siklus aktivitas internal yang dilakukan oleh **Administrator IT** pada sistem inventaris kantor operasional:
1. **Autentikasi & Verifikasi Sesi:** Proses login dengan pembatasan percobaan (Rate Limiting), verifikasi status keaktifan akun, penerbitan Bearer token Sanctum, dan terminasi sesi (logout).
2. **Pengelolaan Master Data (Kategori, Lokasi, PIC):** Alur penambahan, pengubahan, dan penghapusan master data yang diproteksi oleh validasi integritas referensial (penolakan HTTP 409 jika entitas masih mereferensikan aset aktif).
3. **Pendaftaran Aset Baru (Asset Registration):** Perekaman data unit, nomor aset unik, pembuatan UUID token QR Code secara otomatis, penetapan spesifikasi teknis dinamis, dan pencatatan riwayat awal (*Initial Creation History*) dalam transaksi basis data terpadu (`DB::transaction`).
4. **Mutasi & Pembaruan Aset (Asset Mutation & Update):** Alur pembaruan atribut aset, mutasi lokasi fisik, pengalihan penanggung jawab (PIC), atau perubahan kondisi fisik aset yang secara otomatis memicu perekaman jejak audit (*Append-Only Audit Log*) ke tabel `asset_histories`.
5. **Pengelolaan Media Foto Aset:** Alur pengunggahan berkas gambar multipart (maksimal 5MB), penguncian konkurensi (`lockForUpdate`), penentuan foto utama (*primary photo*), serta penghapusan fisik berkas foto dan rekaman basis data.
6. **Penghapusan Aset:** Penghapusan logis aman (*Soft Deletes*) dengan pengisian timestamp `deleted_at`.

---

## 2. Diagram BPMN: Siklus Pengelolaan Aset oleh Admin IT

Diagram di bawah dimodelkan menggunakan swimlanes (Pool & Lanes) formal:
- **Lane 1: Administrator IT** (Antarmuka Pengguna Frontend React SPA)
- **Lane 2: Backend API Laravel 13** (Middleware, Controller, FormRequest, Transaction Engine)
- **Lane 3: Database & File Storage** (MySQL InnoDB & Disk Public Storage)

```mermaid
flowchart TD
    %% Events
    startEvent((Start Event<br>Admin Mengakses Portal))
    endSuccess((End Event<br>Sesi & Data Berhasil Tersimpan))
    endFailAuth((End Event<br>Akses Ditolak / Akun Terkunci))
    endLogout((End Event<br>Sesi Berakhir / Logout))

    %% Subgraphs as Swimlanes
    subgraph POOL_ADMIN ["POOL: SISTEM INVENTARIS ASET HO - PENGELOLAAN INTERNAL ADMIN IT"]
        
        subgraph LANE_USER ["LANE: Administrator IT (Frontend React SPA)"]
            T_InputLogin["Task: Input Email & Kata Sandi"]
            T_PilihModul["Task: Pilih Menu Navigasi (Master Data / Aset)"]
            T_InputMaster["Task: Input Data Kategori / Lokasi / PIC"]
            T_KonfirmHapusMaster["Task: Konfirmasi Hapus Data Master"]
            T_InputAset["Task: Input Data Aset Baru & Spesifikasi"]
            T_MutasiAset["Task: Ubah Status / Lokasi / PIC Aset"]
            T_UploadFoto["Task: Pilih Berkas Foto & Tandai Foto Utama"]
            T_KlikLogout["Task: Klik Tombol Keluar (Logout)"]
        end

        subgraph LANE_API ["LANE: Backend API Laravel 13 (Sanctum & Controllers)"]
            T_CheckRateLimit["Service Task: Periksa Rate Limiter (5 req/min)"]
            GW_RateLimit{"Exclusive Gateway:<br>Batas Percobaan?"}
            T_VerifyCreds["Service Task: Verifikasi Hash Password & EnsureAccountIsActive"]
            GW_CredsValid{"Exclusive Gateway:<br>Kredensial Valid?"}
            T_IssueToken["Service Task: Terbitkan Sanctum Bearer Token"]
            T_ValidateInput["Service Task: Validasi Form Request (Unique, Max, Required)"]
            GW_Validation{"Exclusive Gateway:<br>Validasi Lolos?"}
            T_CheckRelasiAset["Service Task: Periksa Relasi Aset Terkait (Foreign Key)"]
            GW_HasRelasi{"Exclusive Gateway:<br>Masih Digunakan Aset?"}
            T_BeginTx["Service Task: Mulai Transaksi Database (DB::transaction)"]
            T_GenerateQR["Service Task: Auto-Generate UUID v4 (qr_token)"]
            T_AutoLogHistory["Service Task: Rekam Snapshot Perubahan ke asset_histories"]
            T_CommitTx["Service Task: Commit Transaksi Basis Data"]
            T_HandlePhotoLock["Service Task: Kunci Baris Aset (lockForUpdate) & Simpan Berkas"]
            T_RevokeToken["Service Task: Hapus Token Sanctum Aktif"]
        end

        subgraph LANE_STORAGE ["LANE: Basis Data MySQL & Disk Storage"]
            DB_Users[("Tabel: users & personal_access_tokens")]
            DB_Master[("Tabel: categories, locations, persons")]
            DB_Assets[("Tabel: assets (dengan SoftDeletes)")]
            DB_Histories[("Tabel: asset_histories (Append-Only)")]
            FS_Photos[("Disk Public: storage/app/public/asset-photos/")]
        end

    end

    %% Sequence Flows - Autentikasi
    startEvent --> T_InputLogin
    T_InputLogin --> T_CheckRateLimit
    T_CheckRateLimit --> GW_RateLimit
    GW_RateLimit -- "Melebihi Batas (429)" --> endFailAuth
    GW_RateLimit -- "Dalam Batas" --> T_VerifyCreds
    T_VerifyCreds --> DB_Users
    DB_Users --> GW_CredsValid
    GW_CredsValid -- "Salah / Nonaktif (401/403)" --> endFailAuth
    GW_CredsValid -- "Sukses" --> T_IssueToken
    T_IssueToken --> DB_Users
    T_IssueToken --> T_PilihModul

    %% Sequence Flows - Master Data
    T_PilihModul --> T_InputMaster
    T_InputMaster --> T_ValidateInput
    T_ValidateInput --> GW_Validation
    GW_Validation -- "Gagal (422)" --> T_InputMaster
    GW_Validation -- "Lolos" --> DB_Master
    DB_Master --> endSuccess

    T_PilihModul --> T_KonfirmHapusMaster
    T_KonfirmHapusMaster --> T_CheckRelasiAset
    T_CheckRelasiAset --> DB_Assets
    DB_Assets --> GW_HasRelasi
    GW_HasRelasi -- "Ya: Berelasi (409 Conflict)" --> T_KonfirmHapusMaster
    GW_HasRelasi -- "Tidak: Bebas Aset (200 OK)" --> DB_Master

    %% Sequence Flows - Pendaftaran Aset Baru
    T_PilihModul --> T_InputAset
    T_InputAset --> T_ValidateInput
    GW_Validation -- "Input Aset Valid" --> T_BeginTx
    T_BeginTx --> T_GenerateQR
    T_GenerateQR --> DB_Assets
    DB_Assets --> T_AutoLogHistory
    T_AutoLogHistory --> DB_Histories
    DB_Histories --> T_CommitTx
    T_CommitTx --> endSuccess

    %% Sequence Flows - Mutasi Aset
    T_PilihModul --> T_MutasiAset
    T_MutasiAset --> T_BeginTx
    T_BeginTx --> DB_Assets
    DB_Assets --> T_AutoLogHistory
    T_AutoLogHistory --> DB_Histories
    DB_Histories --> T_CommitTx

    %% Sequence Flows - Upload Foto Aset
    T_PilihModul --> T_UploadFoto
    T_UploadFoto --> T_HandlePhotoLock
    T_HandlePhotoLock --> FS_Photos
    FS_Photos --> DB_Assets
    DB_Assets --> endSuccess

    %% Sequence Flows - Logout
    T_PilihModul --> T_KlikLogout
    T_KlikLogout --> T_RevokeToken
    T_RevokeToken --> DB_Users
    DB_Users --> endLogout
```

---

## 3. Rincian Penjelasan Tahapan Alur Bisnis (Task & Decision Points)

### 3.1. Sub-Proses: Autentikasi Admin IT
- **Pemicu (Start Event):** Admin membuka halaman `/login`.
- **User Task (`T_InputLogin`):** Admin menginput email dan kata sandi.
- **Service Task (`T_CheckRateLimit`):** Middleware `throttle:5,1` memeriksa alamat IP request. Jika lebih dari 5 kali dalam 1 menit, proses dihentikan dengan status HTTP `429 Too Many Requests`.
- **Gateway Keputusan (`GW_CredsValid`):** Backend memeriksa kecocokan hash password (`Hash::check`) dan memeriksa kolom `is_active` via middleware `EnsureAccountIsActive`.
  - Jika tidak cocok / akun nonaktif: Mengembalikan HTTP `401 Unauthorized` atau HTTP `403 Forbidden`.
  - Jika valid: Memanggil `createToken('auth-token')` Sanctum, menyimpan hash SHA-256 pada tabel `personal_access_tokens`, dan mengirimkan string `plainTextToken` ke frontend.

### 3.2. Sub-Proses: Pengelolaan Master Data (Kategori, Lokasi, PIC)
- **Validasi Unik & Format (`T_ValidateInput`):**
  - Kategori: Kode unik maksimal 20 karakter (dikonversi otomatis ke uppercase) dan nama unik maksimal 100 karakter.
  - Lokasi: Nama lokasi wajib maksimal 100 karakter, lantai/gedung maksimal 50 karakter.
  - PIC: NIP unik (nullable) maksimal 50 karakter, nama lengkap wajib maksimal 150 karakter, status aktif boolean.
- **Gateway Proteksi Integritas (`GW_HasRelasi`):**
  - Saat permintaan hapus (`DELETE /api/{entity}/{id}`), controller mengeksekusi kueri `$entity->assets()->exists()`.
  - Jika ditemukan aset yang masih tertaut: Sistem mengembalikan HTTP `409 Conflict` dengan pesan *"Data tidak dapat dihapus karena masih digunakan oleh X aset."* Penghapusan digagalkan.
  - Jika tidak ada aset terkait: Data master dihapus permanen dari basis data.

### 3.3. Sub-Proses: Pendaftaran Aset Baru & Auto-Generation Token QR
- **Pemicu:** Admin mengisi form pendaftaran aset baru (`POST /api/assets`).
- **Transaksi Basis Data (`T_BeginTx`):** Seluruh proses pendaftaran dibungkus dalam `DB::transaction` untuk menjamin konsistensi.
- **Otomatisasi UUID (`T_GenerateQR`):** Model Eloquent `Asset::booted()` mendeteksi field `qr_token`. Jika kosong, sistem otomatis meng-generate string `Str::uuid()` (UUID v4) sebelum query `INSERT` dieksekusi.
- **Pencatatan Jejak Audit Otomatis (`T_AutoLogHistory`):** Di dalam transaksi yang sama, sistem mencatat record baru pada tabel `asset_histories`:
  - `action`: `'created'`
  - `changes`: Snapshot JSON atribut awal aset.
  - `user_id`: ID Admin IT yang mengeksekusi aksi.
- **Komit Transaksi (`T_CommitTx`):** Transaksi diselesaikan dan sistem mengembalikan HTTP `201 Created`.

### 3.4. Sub-Proses: Mutasi Status, Lokasi, dan PIC Aset
- **Pemicu:** Admin memperbarui data aset (`PUT/PATCH /api/assets/{id}`).
- **Pencatatan Riwayat Mutasi Otomatis:**
  - Controller mendeteksi perubahan nilai pada kolom `location_id`, `person_id`, atau `status`.
  - Sistem membuat baris riwayat baru pada `asset_histories` dengan nilai `action`:
    - `'relocated'` jika lokasi berubah.
    - `'assigned'` atau `'reassigned'` jika penanggung jawab berubah.
    - `'status_changed'` jika kondisi aset berubah (misal: dari `baik` ke `rusak_ringan` atau `maintenance`).
    - Atribut `changes` menyimpan array JSON berisi pasangan nilai `old` vs `new`.

### 3.5. Sub-Proses: Pengelolaan Foto Fisik Aset
- **Validasi Berkas:** Berkas foto diperiksa oleh `UploadAssetPhotoRequest` (wajib berupa format gambar jpeg/png/webp, ukuran maksimal 5.120 KB / 5 MB).
- **Penyimpanan Berkas Fisik:** Berkas disimpan ke disk public di bawah direktori `storage/app/public/asset-photos/`.
- **Penguncian Baris (`T_HandlePhotoLock`):** Menggunakan `Asset::lockForUpdate()->findOrFail($id)` untuk mencegah *race condition* saat beberapa request upload berjalan bersamaan.
- **Logika Foto Utama:**
  - Jika merupakan foto pertama aset, sistem otomatis menandainya sebagai foto utama (`is_primary = true`).
  - Jika admin mencentang opsi foto utama pada foto baru, foto utama lama pada aset tersebut di-reset menjadi `is_primary = false`.
- **Penghapusan Foto:** Saat foto dihapus (`DELETE /api/assets/{id}/photos/{photoId}`), berkas fisik di storage dihapus via `Storage::disk('public')->delete(...)`, dan record pada `asset_photos` dihapus dari database.
