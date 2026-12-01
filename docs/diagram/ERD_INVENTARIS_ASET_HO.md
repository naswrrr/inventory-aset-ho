# ENTITY RELATIONSHIP DIAGRAM (ERD) SISTEM INVENTARIS ASET HO
**Project:** Inventaris Aset Kantor Operasional (HO)  
**Framework:** Laravel 13 (PHP 8.2+)  
**RDBMS:** MySQL 8.0+ / MariaDB (Driver: InnoDB)  
**Lokasi Dokumen:** `docs/diagram/ERD_INVENTARIS_ASET_HO.md`  
**Metode Analisis:** 100% Berdasarkan Migration Aktual (`database/migrations/`) dan Model Eloquent (`app/Models/`)  
**Status Evaluasi:** FINAL & TERVERIFIKASI  
**Tanggal Penyusunan:** 30 November 2026  

---

## 1. Pendahuluan

Dokumen ini menyajikan **Entity Relationship Diagram (ERD)** dan **Kamus Data (Data Dictionary)** untuk database project `inventaris-aset-ho`. Seluruh entitas, atribut, tipe data, kunci primer (Primary Key), kunci asing (Foreign Key), indeks, batasan integritas (Constraints), serta relasi antar-entitas disusun secara akurat berdasarkan file migrasi resmi Laravel dan model Eloquent yang aktif pada repositori.

### Karakteristik Utama Arsitektur Basis Data:
1. **Integritas Referensial Ketat (Foreign Key Constraints):**
   - Relasi Kategori dan Lokasi terhadap Aset menerapkan aturan `RESTRICT ON DELETE` untuk mencegah penghapusan data master yang sedang mereferensikan aset aktif.
   - Relasi PIC Karyawan (`persons`) terhadap Aset menerapkan aturan `NULL ON DELETE` (`person_id` bersifat nullable), memungkinkan aset berstatus *unassigned* (tersimpan di gudang / tanpa penanggung jawab perorangan).
   - Relasi Foto Aset (`asset_photos`) menerapkan aturan `CASCADE ON DELETE` terhadap Aset pemiliknya.
   - Relasi Riwayat Aset (`asset_histories`) menerapkan aturan `RESTRICT ON DELETE` terhadap Aset, dan `NULL ON DELETE` terhadap Admin IT pencatat perubahan.
2. **Jejak Audit Append-Only (Immutable Audit Trail):**
   - Tabel `asset_histories` hanya memiliki kolom `created_at` (kolom `updated_at` dinonaktifkan) dan dilindungi pada level model dari operasi modifikasi (UPDATE) maupun penghapusan (DELETE).
3. **Penghapusan Logis (Soft Deletes):**
   - Tabel `assets` menerapkan kolom `deleted_at` (`SoftDeletes`) guna mencegah kehilangan jejak inventaris secara permanen.
4. **Tokenisasi Publik & QR Code Unik:**
   - Kolom `qr_token` pada tabel `assets` bertipe data `UUID` (v4) unik terindeks untuk pemindaian publik yang aman tanpa mengekspos ID numerik database.
5. **Autentikasi Single-Role:**
   - Tabel `users` dikhususkan bagi Administrator IT internal kantor tanpa kolom `role` atau tabel pivot hak akses berlebih.

---

## 2. Diagram ERD Entitas Bisnis Utama (Mermaid Crow's Foot)

Diagram berikut menampilkan 7 entitas inti yang mengelola proses bisnis inventaris kantor operasional:

```mermaid
erDiagram
    CATEGORIES ||--o{ ASSETS : "categorizes (1 to 0..N) [RESTRICT]"
    LOCATIONS ||--o{ ASSETS : "houses (1 to 0..N) [RESTRICT]"
    PERSONS |o--o{ ASSETS : "assigned_to (0..1 to 0..N) [SET NULL]"
    ASSETS ||--o{ ASSET_PHOTOS : "has_photos (1 to 0..N) [CASCADE]"
    ASSETS ||--o{ ASSET_HISTORIES : "has_logs (1 to 0..N) [RESTRICT]"
    USERS |o--o{ ASSET_HISTORIES : "recorded_by (0..1 to 0..N) [SET NULL]"
    USERS ||--o{ PERSONAL_ACCESS_TOKENS : "owns_tokens (1 to 0..N via morph)"

    CATEGORIES {
        bigint id PK "unsigned auto_increment"
        varchar name "varchar(100) UNIQUE"
        varchar code "varchar(20) UNIQUE"
        text description "nullable"
        timestamp created_at "nullable"
        timestamp updated_at "nullable"
    }

    LOCATIONS {
        bigint id PK "unsigned auto_increment"
        varchar name "varchar(100)"
        varchar building_floor "varchar(50) nullable"
        text description "nullable"
        timestamp created_at "nullable"
        timestamp updated_at "nullable"
    }

    PERSONS {
        bigint id PK "unsigned auto_increment"
        varchar nip "varchar(50) UNIQUE nullable"
        varchar name "varchar(150)"
        varchar department "varchar(100) nullable"
        varchar email "varchar(100) nullable"
        varchar phone "varchar(30) nullable"
        boolean is_active "default true"
        timestamp created_at "nullable"
        timestamp updated_at "nullable"
    }

    ASSETS {
        bigint id PK "unsigned auto_increment"
        varchar asset_code "varchar(50) UNIQUE"
        uuid qr_token "uuid UNIQUE"
        varchar name "varchar(150)"
        bigint category_id FK "unsigned, NOT NULL"
        bigint location_id FK "unsigned, NOT NULL"
        bigint person_id FK "unsigned, nullable"
        enum status "'baik','rusak_ringan','rusak_berat','maintenance','disimpan'"
        json specifications "nullable"
        date procurement_date "nullable"
        text notes "nullable"
        timestamp created_at "nullable"
        timestamp updated_at "nullable"
        timestamp deleted_at "nullable (SoftDeletes)"
    }

    ASSET_PHOTOS {
        bigint id PK "unsigned auto_increment"
        bigint asset_id FK "unsigned, NOT NULL"
        varchar photo_path "varchar(255)"
        varchar caption "varchar(150) nullable"
        boolean is_primary "default false"
        timestamp created_at "nullable"
        timestamp updated_at "nullable"
    }

    ASSET_HISTORIES {
        bigint id PK "unsigned auto_increment"
        bigint asset_id FK "unsigned, NOT NULL"
        bigint user_id FK "unsigned, nullable"
        varchar action "varchar(50)"
        json changes "nullable"
        text notes "nullable"
        timestamp created_at "useCurrent (Append-Only)"
    }

    USERS {
        bigint id PK "unsigned auto_increment"
        varchar name "varchar(255)"
        varchar email "varchar(255) UNIQUE"
        timestamp email_verified_at "nullable"
        varchar password "varchar(255)"
        boolean is_active "default true"
        varchar remember_token "varchar(100) nullable"
        timestamp created_at "nullable"
        timestamp updated_at "nullable"
    }

    PERSONAL_ACCESS_TOKENS {
        bigint id PK "unsigned auto_increment"
        varchar tokenable_type "varchar(255)"
        bigint tokenable_id "unsigned"
        text name "text"
        varchar token "varchar(64) UNIQUE"
        text abilities "nullable"
        timestamp last_used_at "nullable"
        timestamp expires_at "nullable, indexed"
        timestamp created_at "nullable"
        timestamp updated_at "nullable"
    }
```

---

## 3. Diagram ERD Tabel Pendukung Framework Laravel

Selain tabel bisnis di atas, database mencakup tabel infrastruktur framework Laravel untuk sesi, antrean, dan token:

```mermaid
erDiagram
    USERS ||--o{ SESSIONS : "sessions_held (0..1 to 0..N)"

    SESSIONS {
        string id PK "varchar(255)"
        bigint user_id FK "unsigned nullable, indexed"
        string ip_address "varchar(45) nullable"
        text user_agent "nullable"
        longtext payload "not null"
        integer last_activity "indexed"
    }

    PASSWORD_RESET_TOKENS {
        string email PK "varchar(255)"
        string token "varchar(255)"
        timestamp created_at "nullable"
    }

    CACHE {
        string key PK "varchar(255)"
        mediumtext value "not null"
        integer expiration "not null"
    }

    CACHE_LOCKS {
        string key PK "varchar(255)"
        string owner "varchar(255) not null"
        integer expiration "not null"
    }

    JOBS {
        bigint id PK "unsigned auto_increment"
        string queue "varchar(255) indexed"
        longtext payload "not null"
        tinyint attempts "unsigned not null"
        integer reserved_at "unsigned nullable"
        integer available_at "unsigned not null"
        integer created_at "unsigned not null"
    }

    JOB_BATCHES {
        string id PK "varchar(255)"
        string name "varchar(255) not null"
        integer total_jobs "not null"
        integer pending_jobs "not null"
        integer failed_jobs "not null"
        longtext failed_job_ids "not null"
        mediumtext options "nullable"
        integer cancelled_at "nullable"
        integer created_at "not null"
        integer finished_at "nullable"
    }

    FAILED_JOBS {
        bigint id PK "unsigned auto_increment"
        string uuid "varchar(255) UNIQUE"
        text connection "not null"
        text queue "not null"
        longtext payload "not null"
        longtext exception "not null"
        timestamp failed_at "useCurrent"
    }
```

---

## 4. Kamus Data Lengkap (Data Dictionary)

### 4.1. Tabel `categories`
- **File Migrasi:** `2026_11_23_000001_create_categories_table.php`
- **Model Eloquent:** `App\Models\Category`
- **Deskripsi:** Menyimpan pengelompokan jenis aset operasional kantor (misal: Komputer, Furniture, Kendaraan).

| Nama Kolom | Tipe Data | Nullable | Default | Keterangan & Index |
|---|---|:---:|:---:|---|
| `id` | `BIGINT UNSIGNED` | NO | AUTO_INCREMENT | **Primary Key** |
| `name` | `VARCHAR(100)` | NO | - | **UNIQUE**, Nama kategori aset |
| `code` | `VARCHAR(20)` | NO | - | **UNIQUE**, Kode singkatan kategori (misal: `KOMP`, `FURN`) |
| `description` | `TEXT` | YES | NULL | Deskripsi cakupan jenis aset |
| `created_at` | `TIMESTAMP` | YES | NULL | Waktu pembuatan baris |
| `updated_at` | `TIMESTAMP` | YES | NULL | Waktu pembaruan data terakhir |

---

### 4.2. Tabel `locations`
- **File Migrasi:** `2026_11_23_000003_create_locations_table.php`
- **Model Eloquent:** `App\Models\Location`
- **Deskripsi:** Menyimpan lokasi fisik penempatan aset di kantor operasional.

| Nama Kolom | Tipe Data | Nullable | Default | Keterangan & Index |
|---|---|:---:|:---:|---|
| `id` | `BIGINT UNSIGNED` | NO | AUTO_INCREMENT | **Primary Key** |
| `name` | `VARCHAR(100)` | NO | - | Nama ruangan atau area kerja |
| `building_floor` | `VARCHAR(50)` | YES | NULL | Tingkat lantai atau nama gedung |
| `description` | `TEXT` | YES | NULL | Catatan tambahan mengenai akses atau lokasi |
| `created_at` | `TIMESTAMP` | YES | NULL | Waktu pembuatan baris |
| `updated_at` | `TIMESTAMP` | YES | NULL | Waktu pembaruan data terakhir |

---

### 4.3. Tabel `persons`
- **File Migrasi:** `2026_11_23_000002_create_persons_table.php`
- **Model Eloquent:** `App\Models\Person`
- **Deskripsi:** Menyimpan data karyawan yang menjadi penanggung jawab operasional (*Person In Charge*) suatu aset.

| Nama Kolom | Tipe Data | Nullable | Default | Keterangan & Index |
|---|---|:---:|:---:|---|
| `id` | `BIGINT UNSIGNED` | NO | AUTO_INCREMENT | **Primary Key** |
| `nip` | `VARCHAR(50)` | YES | NULL | **UNIQUE**, Nomor Induk Pegawai karyawan |
| `name` | `VARCHAR(150)` | NO | - | Nama lengkap karyawan / PIC |
| `department` | `VARCHAR(100)` | YES | NULL | Divisi / departemen karyawan |
| `email` | `VARCHAR(100)` | YES | NULL | Alamat email resmi |
| `phone` | `VARCHAR(30)` | YES | NULL | Nomor telepon / kontak darurat |
| `is_active` | `BOOLEAN` | NO | `true` | Status keaktifan pegawai |
| `created_at` | `TIMESTAMP` | YES | NULL | Waktu pembuatan data |
| `updated_at` | `TIMESTAMP` | YES | NULL | Waktu pembaruan data |

---

### 4.4. Tabel `assets`
- **File Migrasi:** `2026_11_23_000004_create_assets_table.php`
- **Model Eloquent:** `App\Models\Asset`
- **Deskripsi:** Tabel entitas pusat yang mencatat setiap unit fisik aset kantor.

| Nama Kolom | Tipe Data | Nullable | Default | Keterangan & Aturan Relasi |
|---|---|:---:|:---:|---|
| `id` | `BIGINT UNSIGNED` | NO | AUTO_INCREMENT | **Primary Key** |
| `asset_code` | `VARCHAR(50)` | NO | - | **UNIQUE**, Kode registrasi inventaris internal |
| `qr_token` | `CHAR(36)` / `UUID` | NO | - | **UNIQUE**, Token UUID v4 untuk rute scan QR publik |
| `name` | `VARCHAR(150)` | NO | - | Nama unit aset (misal: MacBook Pro M2 14") |
| `category_id` | `BIGINT UNSIGNED` | NO | - | **Foreign Key** -> `categories.id` (`ON DELETE RESTRICT`) |
| `location_id` | `BIGINT UNSIGNED` | NO | - | **Foreign Key** -> `locations.id` (`ON DELETE RESTRICT`) |
| `person_id` | `BIGINT UNSIGNED` | YES | NULL | **Foreign Key** -> `persons.id` (`ON DELETE SET NULL`) |
| `status` | `ENUM` | NO | `'baik'` | Nilai: `'baik'`, `'rusak_ringan'`, `'rusak_berat'`, `'maintenance'`, `'disimpan'` |
| `specifications` | `JSON` | YES | NULL | Atribut teknis dinamis (RAM, processor, nomor seri, dll.) |
| `procurement_date`| `DATE` | YES | NULL | Tanggal pengadaan aset |
| `notes` | `TEXT` | YES | NULL | Catatan tambahan internal |
| `created_at` | `TIMESTAMP` | YES | NULL | Waktu pencatatan aset |
| `updated_at` | `TIMESTAMP` | YES | NULL | Waktu pembaruan status aset |
| `deleted_at` | `TIMESTAMP` | YES | NULL | Waktu penghapusan logis (**SoftDeletes**) |

---

### 4.5. Tabel `asset_photos`
- **File Migrasi:** `2026_11_23_000005_create_asset_photos_table.php`
- **Model Eloquent:** `App\Models\AssetPhoto`
- **Deskripsi:** Menyimpan rekaman berkas foto dokumentasi fisik aset.

| Nama Kolom | Tipe Data | Nullable | Default | Keterangan & Aturan Relasi |
|---|---|:---:|:---:|---|
| `id` | `BIGINT UNSIGNED` | NO | AUTO_INCREMENT | **Primary Key** |
| `asset_id` | `BIGINT UNSIGNED` | NO | - | **Foreign Key** -> `assets.id` (`ON DELETE CASCADE`) |
| `photo_path` | `VARCHAR(255)` | NO | - | Path relatif file pada storage publik (`asset-photos/...`) |
| `caption` | `VARCHAR(150)` | YES | NULL | Keterangan foto (tampak depan, nomor seri, dll.) |
| `is_primary` | `BOOLEAN` | NO | `false` | Penanda foto utama (thumbnail utama aset) |
| `created_at` | `TIMESTAMP` | YES | NULL | Waktu upload foto |
| `updated_at` | `TIMESTAMP` | YES | NULL | Waktu update foto / penanda primary |

---

### 4.6. Tabel `asset_histories`
- **File Migrasi:** `2026_11_23_000006_create_asset_histories_table.php`
- **Model Eloquent:** `App\Models\AssetHistory`
- **Deskripsi:** Tabel audit trail pencatatan mutasi lokasi, perubahan PIC, kondisi status, dan pembuatan aset secara permanen (*Append-Only*).

| Nama Kolom | Tipe Data | Nullable | Default | Keterangan & Aturan Relasi |
|---|---|:---:|:---:|---|
| `id` | `BIGINT UNSIGNED` | NO | AUTO_INCREMENT | **Primary Key** |
| `asset_id` | `BIGINT UNSIGNED` | NO | - | **Foreign Key** -> `assets.id` (`ON DELETE RESTRICT`) |
| `user_id` | `BIGINT UNSIGNED` | YES | NULL | **Foreign Key** -> `users.id` (`ON DELETE SET NULL`) |
| `action` | `VARCHAR(50)` | NO | - | Jenis aksi: `created`, `updated`, `relocated`, `assigned`, `status_changed` |
| `changes` | `JSON` | YES | NULL | Snapshot JSON perubahan nilai `old` vs `new` |
| `notes` | `TEXT` | YES | NULL | Alasan mutasi atau catatan pemeliharaan |
| `created_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | Waktu pencatatan log (Immutable, tanpa `updated_at`) |

---

### 4.7. Tabel `users`
- **File Migrasi:** `0001_01_01_000000_create_users_table.php`
- **Model Eloquent:** `App\Models\User`
- **Deskripsi:** Akun pengguna sistem terotentikasi (khusus Administrator IT).

| Nama Kolom | Tipe Data | Nullable | Default | Keterangan & Index |
|---|---|:---:|:---:|---|
| `id` | `BIGINT UNSIGNED` | NO | AUTO_INCREMENT | **Primary Key** |
| `name` | `VARCHAR(255)` | NO | - | Nama lengkap Administrator IT |
| `email` | `VARCHAR(255)` | NO | - | **UNIQUE**, Alamat email kredensial login |
| `email_verified_at`| `TIMESTAMP` | YES | NULL | Waktu verifikasi email |
| `password` | `VARCHAR(255)` | NO | - | Kata sandi terenkripsi (Bcrypt / Argon2) |
| `is_active` | `BOOLEAN` | NO | `true` | Status aktif akun (diperiksa oleh middleware `EnsureAccountIsActive`) |
| `remember_token` | `VARCHAR(100)` | YES | NULL | Token sesi remember me |
| `created_at` | `TIMESTAMP` | YES | NULL | Waktu pembuatan akun |
| `updated_at` | `TIMESTAMP` | YES | NULL | Waktu pembaruan profil |

---

### 4.8. Tabel `personal_access_tokens` (Sanctum)
- **File Migrasi:** `2026_11_23_150232_create_personal_access_tokens_table.php`
- **Deskripsi:** Menyimpan token autentikasi API Bearer Token yang diterbitkan oleh Laravel Sanctum saat Admin IT login.

| Nama Kolom | Tipe Data | Nullable | Default | Keterangan & Index |
|---|---|:---:|:---:|---|
| `id` | `BIGINT UNSIGNED` | NO | AUTO_INCREMENT | **Primary Key** |
| `tokenable_type` | `VARCHAR(255)` | NO | - | Class model pemilik token (`App\Models\User`) |
| `tokenable_id` | `BIGINT UNSIGNED` | NO | - | ID user pemilik token |
| `name` | `TEXT` | NO | - | Nama pengenal token (misal: `auth-token`) |
| `token` | `VARCHAR(64)` | NO | - | **UNIQUE**, Hash SHA-256 dari token plainText |
| `abilities` | `TEXT` | YES | NULL | Daftar hak izin (JSON/array abilities) |
| `last_used_at` | `TIMESTAMP` | YES | NULL | Waktu terakhir token digunakan memanggil API |
| `expires_at` | `TIMESTAMP` | YES | NULL | **Indexed**, Waktu kedaluwarsa token (default: 8 jam) |
| `created_at` | `TIMESTAMP` | YES | NULL | Waktu penerbitan token |
| `updated_at` | `TIMESTAMP` | YES | NULL | Waktu pembaruan token |

---

## 5. Ringkasan Integritas Relasi dan Kardinalitas

| Hubungan Entitas | Kardinalitas | Foreign Key | Constraint Aksi | Alasan Bisnis |
|---|:---:|---|:---:|---|
| `categories` -> `assets` | `1 : 0..N` | `assets.category_id` | `ON DELETE RESTRICT` | Kategori tidak boleh dihapus jika masih ada aset aktif di dalamnya. |
| `locations` -> `assets` | `1 : 0..N` | `assets.location_id` | `ON DELETE RESTRICT` | Lokasi ruangan tidak boleh dihapus selama masih terdapat aset ditempatkan di sana. |
| `persons` -> `assets` | `0..1 : 0..N` | `assets.person_id` | `ON DELETE SET NULL` | Jika PIC berhenti/dihapus, status kepemilikan aset menjadi `NULL` (unassigned) tanpa menghapus data aset. |
| `assets` -> `asset_photos` | `1 : 0..N` | `asset_photos.asset_id` | `ON DELETE CASCADE` | Seluruh foto dokumentasi aset ikut terhapus dari basis data saat aset dihapus permanen. |
| `assets` -> `asset_histories`| `1 : 0..N` | `asset_histories.asset_id` | `ON DELETE RESTRICT` | Riwayat audit tidak boleh terputus jika aset memiliki riwayat audit resmi. |
| `users` -> `asset_histories` | `0..1 : 0..N` | `asset_histories.user_id` | `ON DELETE SET NULL` | Jika akun Admin IT dihapus, log riwayat perubahan aset tetap tersimpan dengan `user_id = NULL`. |
| `users` -> `personal_access_tokens`| `1 : 0..N` | Morph (`tokenable_id`, `tokenable_type`) | Morph Relation | Pengelolaan Bearer token Sanctum untuk multi-sesi login Admin IT. |
