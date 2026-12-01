# PERENCANAAN TEKNIS API ASET, MEDIA FOTO, DAN QR PUBLIK (TAHAP 4B)

**Project:** Inventaris Aset HO  
**Root Path:** `C:\laragon\www\inventaris-aset-ho`  
**Waktu Penyusunan:** 2026-11-26  
**Status Dokumen:** **RANCANGAN TEKNIS FINAL (READ-ONLY, Menunggu Persetujuan Eksekusi)**  
**Acuan:** Hasil Audit Tahap 4A (`docs/AUDIT_DAN_PERENCANAAN_API_ASET_TAHAP_4A.md`)  

---

## 1. Pendahuluan dan Tujuan

Dokumen ini memuat spesifikasi teknis arsitektur backend untuk Modul Aset Inventaris Head Office (`assets`, `asset_photos`, `asset_histories`, dan `public scan`).

Rancangan ini disiapkan untuk memastikan:
1. **Keamanan Maksimal:** Proteksi multi-layer untuk Admin IT (`auth:sanctum` dan `EnsureAccountIsActive`) serta isolasi data sensitif pada pemindaian publik QR Code.
2. **Konsistensi ACID Transaksional:** Menggunakan `DB::transaction()` pada setiap operasi mutasi data, unggah foto, dan pencatatan riwayat audit.
3. **Penyimpanan Berkas yang Tangguh:** Pencegahan berkas sampah (*orphan storage files*) melalui penanganan rollback berkas fisik jika transaksi database gagal.
4. **Audit Trail Append-Only:** Menjamin histori mutasi aset (`asset_histories`) tidak dapat diubah atau dihapus oleh siapapun.

---

## 2. Spesifikasi 11 Endpoint API

### A. Rangkuman Seluruh Endpoint

| No | Kategori | HTTP Method | URI Endpoint | Handler Controller | Middleware / Keamanan |
| :---: | :--- | :--- | :--- | :--- | :--- |
| 1 | Admin IT | `GET` | `/api/assets` | `AssetController@index` | `auth:sanctum`, `EnsureAccountIsActive` |
| 2 | Admin IT | `POST` | `/api/assets` | `AssetController@store` | `auth:sanctum`, `EnsureAccountIsActive` |
| 3 | Admin IT | `GET` | `/api/assets/{id}` | `AssetController@show` | `auth:sanctum`, `EnsureAccountIsActive` |
| 4 | Admin IT | `PUT/PATCH` | `/api/assets/{id}` | `AssetController@update` | `auth:sanctum`, `EnsureAccountIsActive` |
| 5 | Admin IT | `DELETE` | `/api/assets/{id}` | `AssetController@destroy` | `auth:sanctum`, `EnsureAccountIsActive` |
| 6 | Admin IT | `GET` | `/api/assets/{id}/histories` | `AssetController@histories` | `auth:sanctum`, `EnsureAccountIsActive` |
| 7 | Admin IT | `GET` | `/api/assets/{id}/photos` | `AssetPhotoController@index` | `auth:sanctum`, `EnsureAccountIsActive` |
| 8 | Admin IT | `POST` | `/api/assets/{id}/photos` | `AssetPhotoController@store` | `auth:sanctum`, `EnsureAccountIsActive` |
| 9 | Admin IT | `DELETE` | `/api/assets/{id}/photos/{photoId}` | `AssetPhotoController@destroy` | `auth:sanctum`, `EnsureAccountIsActive` |
| 10 | Admin IT | `PATCH` | `/api/assets/{id}/photos/{photoId}/primary` | `AssetPhotoController@setPrimary` | `auth:sanctum`, `EnsureAccountIsActive` |
| 11 | Publik | `GET` | `/api/public/scan/{qr_token}` | `PublicScanController@show` | Publik, `throttle:60,1` |

---

### B. Rincian Teknis Endpoint Admin IT

#### 1. `GET /api/assets`
- **Tujuan:** Menampilkan daftar aset dengan filter, pencarian, dan paginasi.
- **Query Parameters:**
  - `page` (integer, default: 1): Nomor halaman.
  - `per_page` (integer, default: 15, max: 100): Jumlah baris per halaman.
  - `search` (string, optional): Pencarian teks pada `asset_code` dan `name`.
  - `category_id` (integer, optional): Filter ID kategori.
  - `location_id` (integer, optional): Filter ID lokasi.
  - `person_id` (integer/string, optional): Filter ID PIC (`unassigned` untuk aset tanpa PIC).
  - `status` (string, optional): Filter status (`baik`, `rusak_ringan`, `rusak_berat`, `maintenance`, `disimpan`).
- **Eager Loading:** `with(['category:id,code,name', 'location:id,name,building_floor', 'person:id,name,department', 'photos' => fn($q) => $q->where('is_primary', true)])`.
- **Status HTTP:** `200 OK`, `401 Unauthorized`, `403 Forbidden`.

#### 2. `POST /api/assets`
- **Tujuan:** Mendaftarkan aset inventaris baru dan mencatat riwayat awal (`created`).
- **Content-Type:** `application/json`.
- **Request Body:**
  ```json
  {
      "asset_code": "HO-LAP-2026-0001",
      "name": "ThinkPad T14 Gen 3",
      "category_id": 1,
      "location_id": 1,
      "person_id": 1,
      "status": "baik",
      "specifications": {
          "processor": "Intel Core i7-13700H",
          "operating_system": "Windows 11 Pro",
          "ram": "16 GB DDR5",
          "storage": "512 GB SSD NVMe",
          "color": "Storm Grey",
          "serial_number": "PF-4X89AB"
      },
      "procurement_date": "2026-01-15",
      "notes": "Pengadaan batch laptop IT 2026"
  }
  ```
- **Proses Transaksional (`DB::transaction`):**
  1. Insert record ke tabel `assets` (UUID `qr_token` terisi otomatis lewat model).
  2. Insert log awal ke `asset_histories` (`action: 'created'`, `user_id: Auth::id()`).
- **Status HTTP:** `201 Created`, `422 Unprocessable Content`, `401 Unauthorized`, `403 Forbidden`.

#### 3. `GET /api/assets/{id}`
- **Tujuan:** Menampilkan informasi detail aset, relasi lengkap, foto-foto, dan 5 riwayat mutasi terakhir.
- **URL Parameter:** `id` (integer, ID aset).
- **Eager Loading:** `category`, `location`, `person`, `photos`, dan `histories` (limit 5, latest).
- **Status HTTP:** `200 OK`, `404 Not Found`, `401 Unauthorized`, `403 Forbidden`.

#### 4. `PUT/PATCH /api/assets/{id}`
- **Tujuan:** Memperbarui data aset dan mencatat perubahan ke riwayat audit.
- **Content-Type:** `application/json`.
- **Proses Transaksional (`DB::transaction`):**
  1. Identifikasi atribut yang berubah (`$asset->getDirty()`).
  2. Simpan pembaruan data `$asset->save()`.
  3. Catat riwayat audit berdasarkan kategori perubahan (relokasi, serah terima PIC, perubahan status, atau update spesifikasi).
- **Status HTTP:** `200 OK`, `422 Unprocessable Content`, `404 Not Found`, `401 Unauthorized`, `403 Forbidden`.

#### 5. `DELETE /api/assets/{id}`
- **Tujuan:** Menghapus aset secara aman menggunakan mekanisme **Soft Delete** (`deleted_at`).
- **Proses Transaksional (`DB::transaction`):**
  1. Jalankan soft delete `$asset->delete()`.
  2. Catat riwayat audit (`action: 'deleted'`, `user_id: Auth::id()`).
  3. Berkas foto fisik **TIDAK DIHAPUS** pada soft delete demi menjaga riwayat jika sewaktu-waktu dipulihkan.
- **Status HTTP:** `200 OK`, `404 Not Found`, `401 Unauthorized`, `403 Forbidden`.

#### 6. `GET /api/assets/{id}/histories`
- **Tujuan:** Mengambil seluruh jejak audit mutasi aset secara kronologis (terbaru ke terlama).
- **Paginasi:** `per_page` (default: 20, max: 100).
- **Eager Loading:** `user:id,name,email`.
- **Status HTTP:** `200 OK`, `404 Not Found`, `401 Unauthorized`, `403 Forbidden`.

#### 7. `GET /api/assets/{id}/photos`
- **Tujuan:** Mengambil seluruh daftar foto milik suatu aset.
- **Status HTTP:** `200 OK`, `404 Not Found`, `401 Unauthorized`, `403 Forbidden`.

#### 8. `POST /api/assets/{id}/photos`
- **Tujuan:** Mengunggah foto baru untuk galeri aset.
- **Content-Type:** `multipart/form-data`.
- **Payload:**
  - `photo`: File gambar (wajib, image, max: 5120 KB / 5 MB, mimes: jpeg, png, jpg, webp).
  - `caption`: Teks keterangan foto (opsional, string, max: 150).
  - `is_primary`: Boolean / `1` / `0` (opsional, default: false).
- **Proses Transaksional:** Simpan file fisik ke storage -> Simpan record database -> Update foto primary jika aktif -> Catat riwayat `photo_added`. (Rollback berkas fisik jika DB gagal).
- **Status HTTP:** `201 Created`, `422 Unprocessable Content`, `404 Not Found`, `401 Unauthorized`, `403 Forbidden`.

#### 9. `DELETE /api/assets/{id}/photos/{photoId}`
- **Tujuan:** Menghapus foto dari galeri aset.
- **Validasi Keamanan:** Memastikan `photoId` benar-benar terasosiasi dengan `asset_id` pada URL.
- **Proses Transaksional:** Hapus record DB -> Catat riwayat `photo_deleted` -> Promosikan foto pengganti jika foto utama dihapus -> Hapus berkas fisik dari storage setelah commit.
- **Status HTTP:** `200 OK`, `404 Not Found`, `401 Unauthorized`, `403 Forbidden`.

#### 10. `PATCH /api/assets/{id}/photos/{photoId}/primary`
- **Tujuan:** Menjadikan foto terpilih sebagai foto utama aset.
- **Proses Transaksional (`DB::transaction`):**
  1. Ubah seluruh foto lain milik aset menjadi `is_primary = false`.
  2. Ubah foto target menjadi `is_primary = true`.
  3. Catat riwayat audit (`action: 'photo_primary_changed'`).
- **Status HTTP:** `200 OK`, `404 Not Found`, `401 Unauthorized`, `403 Forbidden`.

---

### C. Rincian Teknis Endpoint Publik

#### 11. `GET /api/public/scan/{qr_token}`
- **Tujuan:** Mengembalikan data aset untuk tampilan publik saat pengunjung atau karyawan memindai stiker QR Code aset menggunakan kamera HP tanpa login.
- **Autentikasi:** **None** (Bebas login).
- **Rate Limiting:** `middleware('throttle:60,1')` (Maksimal 60 request per menit per alamat IP).
- **Prinsip Keamanan dan Perlindungan Privasi:**
  1. **Tidak Mengembalikan `qr_token`:** Token tidak disertakan ulang di dalam payload JSON.
  2. **Isolasi Data Pribadi PIC:** NIP, email pribadi, nomor telepon pribadi, dan alamat **TIDAK BOLEH** dikembalikan. Hanya menampilkan `name` dan `department`.
  3. **Isolasi Catatan Internal:** Kolom `notes` internal admin disaring dan **TIDAK DITAMPILKAN**.
  4. **Isolasi Log Mutasi:** Riwayat mutasi/audit (`histories`) dan ID internal pengguna (`user_id`) disembunyikan.
  5. **Allowlist Spesifikasi Publik:** Hanya field spesifikasi non-rahasia yang dikembalikan ke publik.
  6. **Perlindungan Serial Number:** Sesuai instruksi, atribut `serial_number` **DILARANG** ditampilkan ke publik sebelum ada persetujuan tertulis resmi perusahaan.
- **Penanganan Aset Tidak Ditemukan / Soft-Deleted:**
  - Jika token tidak terdaftar atau aset telah di-soft-delete (`deleted_at IS NOT NULL`), sistem mengembalikan respons seragam:
    - Status HTTP: **`404 Not Found`**
    - JSON: `{ "success": false, "message": "Aset tidak ditemukan atau QR Code tidak valid." }`
  - Pesan sengaja dibuat seragam agar tidak membocorkan status apakah aset tersebut pernah ada atau telah dihapus.

---

## 3. Format Contoh Request dan Response JSON

### A. Registrasi Aset Baru (`POST /api/assets`)
**Request Payload:**
```json
{
    "asset_code": "HO-LAP-2026-0001",
    "name": "ThinkPad T14 Gen 3",
    "category_id": 1,
    "location_id": 1,
    "person_id": 1,
    "status": "baik",
    "specifications": {
        "processor": "Intel Core i7-13700H",
        "operating_system": "Windows 11 Pro 64-bit",
        "ram": "16 GB DDR5",
        "storage": "512 GB SSD NVMe",
        "graphics": "Intel Iris Xe Graphics",
        "display": "14 inch WUXGA IPS",
        "color": "Storm Grey",
        "serial_number": "PF-4X89AB"
    },
    "procurement_date": "2026-01-15",
    "notes": "Pengadaan unit kerja IT Support batch 1"
}
```

**Response JSON (201 Created):**
```json
{
    "success": true,
    "message": "Aset berhasil didaftarkan.",
    "data": {
        "id": 1,
        "asset_code": "HO-LAP-2026-0001",
        "qr_token": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
        "name": "ThinkPad T14 Gen 3",
        "status": "baik",
        "procurement_date": "2026-01-15",
        "notes": "Pengadaan unit kerja IT Support batch 1",
        "category": {
            "id": 1,
            "code": "LAPTOP",
            "name": "Laptop & Notebook"
        },
        "location": {
            "id": 1,
            "name": "Ruang IT Support",
            "building_floor": "Lantai 2"
        },
        "person": {
            "id": 1,
            "nip": "HO-2026-001",
            "name": "Budi Santoso",
            "department": "Information Technology"
        },
        "specifications": {
            "processor": "Intel Core i7-13700H",
            "operating_system": "Windows 11 Pro 64-bit",
            "ram": "16 GB DDR5",
            "storage": "512 GB SSD NVMe",
            "graphics": "Intel Iris Xe Graphics",
            "display": "14 inch WUXGA IPS",
            "color": "Storm Grey",
            "serial_number": "PF-4X89AB"
        },
        "primary_photo": null,
        "photos_count": 0,
        "created_at": "2026-11-26T11:20:00+07:00",
        "updated_at": "2026-11-26T11:20:00+07:00"
    }
}
```

---

### B. Upload Foto Aset (`POST /api/assets/{id}/photos`)
**Response JSON (201 Created):**
```json
{
    "success": true,
    "message": "Foto aset berhasil diunggah.",
    "data": {
        "id": 1,
        "asset_id": 1,
        "photo_url": "http://localhost:8000/storage/asset-photos/thinkpad-front-65f8a.webp",
        "caption": "Tampak Depan dan Keyboard",
        "is_primary": true,
        "created_at": "2026-11-26T11:25:00+07:00"
    }
}
```

---

### C. Riwayat Audit Aset (`GET /api/assets/{id}/histories`)
**Response JSON (200 OK):**
```json
{
    "success": true,
    "data": [
        {
            "id": 2,
            "action": "relocated",
            "action_label": "Relokasi Aset",
            "user": {
                "id": 3,
                "name": "Administrator IT",
                "email": "admin.it@gmail.com"
            },
            "changes": {
                "location_id": {
                    "old": { "id": 1, "name": "Ruang IT Support" },
                    "new": { "id": 2, "name": "Ruang Finance" }
                }
            },
            "notes": "Dipindahkan untuk kebutuhan audit tahunan",
            "created_at": "2026-11-26T11:30:00+07:00"
        },
        {
            "id": 1,
            "action": "created",
            "action_label": "Pendaftaran Aset",
            "user": {
                "id": 3,
                "name": "Administrator IT",
                "email": "admin.it@gmail.com"
            },
            "changes": null,
            "notes": "Aset baru didaftarkan",
            "created_at": "2026-11-26T11:20:00+07:00"
        }
    ]
}
```

---

### D. Hasil Pindai QR Publik (`GET /api/public/scan/{qr_token}`)
**Response JSON (200 OK) — Saring Ketat Data Publik:**
```json
{
    "success": true,
    "data": {
        "asset_code": "HO-LAP-2026-0001",
        "name": "ThinkPad T14 Gen 3",
        "status": "baik",
        "status_label": "Kondisi Baik",
        "category": {
            "name": "Laptop & Notebook"
        },
        "location": {
            "name": "Ruang IT Support",
            "building_floor": "Lantai 2"
        },
        "assigned_to": {
            "name": "Budi Santoso",
            "department": "Information Technology"
        },
        "public_specifications": {
            "processor": "Intel Core i7-13700H",
            "operating_system": "Windows 11 Pro 64-bit",
            "ram": "16 GB DDR5",
            "storage": "512 GB SSD NVMe",
            "display": "14 inch WUXGA IPS",
            "color": "Storm Grey"
        },
        "primary_photo_url": "http://localhost:8000/storage/asset-photos/thinkpad-front-65f8a.webp",
        "photos": [
            {
                "url": "http://localhost:8000/storage/asset-photos/thinkpad-front-65f8a.webp",
                "caption": "Tampak Depan dan Keyboard"
            }
        ]
    }
}
```
*(Catatan: Perhatikan bahwa `qr_token`, `notes` admin, `serial_number`, NIP, nomor HP, email PIC, serta jejak riwayat mutasi sama sekali **TIDAK ADA** pada payload publik di atas).*

---

## 4. Rancangan Validasi Data Aset (`StoreAssetRequest` & `UpdateAssetRequest`)

### A. Validasi Atribut Utama
- `asset_code`:
  - `POST`: `['required', 'string', 'max:50', 'unique:assets,asset_code']`.
  - `PUT/PATCH`: `['required', 'string', 'max:50', Rule::unique('assets', 'asset_code')->ignore($id)]`.
- `name`: `['required', 'string', 'max:150']`.
- `category_id`: `['required', 'integer', 'exists:categories,id']`.
- `location_id`: `['required', 'integer', 'exists:locations,id']`.
- `person_id`: `['nullable', 'integer', 'exists:persons,id']`.
- `status`: `['required', Rule::in(['baik', 'rusak_ringan', 'rusak_berat', 'maintenance', 'disimpan'])]`.
- `procurement_date`: `['nullable', 'date', 'date_format:Y-m-d', 'before_or_equal:today']`.
- `notes`: `['nullable', 'string', 'max:1000']`.

### B. Validasi Fleksibel Kolom `specifications`
Kolom `specifications` berupa JSON objek terstruktur:
- Aturan dasar: `['nullable', 'array']`.
- Validasi key-value dasar: Setiap key harus bertipe string, dan value berupa scalar (string, integer, boolean) tanpa nesting berbahaya:
  - `specifications.*` => `['nullable', 'string', 'max:255']`.
- **Rekomendasi Skema Spesifikasi Berdasarkan Kategori:**
  - Kategori Komputer / Laptop (`LAPTOP`, `PC`, `SERVER`):
    - Disarankan mengisi: `processor`, `operating_system`, `ram`, `storage`, `graphics`, `display`, `color`, `serial_number`.
  - Kategori Jaringan & Peripheral (`NETWORK`, `PRINTER`, `PERIPHERAL`):
    - Disarankan mengisi: `brand`, `model`, `port_count`, `connectivity`, `serial_number`.
  - Kategori Fasilitas / Kantor (`FURNITURE`, `KENDARAAN`):
    - Disarankan mengisi: `brand`, `model`, `dimensions`, `color`, `material` / `police_number`.
- *Catatan Desain:* Validasi Form Request tidak memblokir kategori jika ada field spesifikasi tambahan, melainkan memastikan format payload valid sebagai JSON objek tanpa error parsing.

---

## 5. Rancangan Riwayat Aset (Asset History Engine)

Untuk menjaga audit trail bersih tanpa duplikasi riwayat yang membingungkan, satu permintaan update aset (`PUT/PATCH`) akan dianalisis perubahannya oleh engine riwayat:

```
               +--------------------------------------+
               |    PUT/PATCH /api/assets/{id}        |
               +--------------------------------------+
                                  |
                                  v
              +---------------------------------------+
              | Deteksi Atribut Berubah (getDirty)    |
              +---------------------------------------+
                |           |             |         |
    location_id |  person_id|       status|  atribut| lain
        berubah |    berubah|      berubah|  berubah|
                v           v             v         v
           [relocated]  [assigned/     [status_   [updated]
                        unassigned]    changed]
                |           |             |         |
                +-----------+-------------+---------+
                                  |
                                  v
               +--------------------------------------+
               | Simpan ke asset_histories (Per Aksi) |
               +--------------------------------------+
```

### Logika Pemilahan Aksi:
1. **Perubahan Lokasi (`relocated`):**
   Jika `location_id` berubah, sistem mencatat record riwayat tersendiri dengan aksi `relocated` dan snapshot:
   ```json
   { "old": { "id": 1, "name": "Lantai 1" }, "new": { "id": 2, "name": "Lantai 2" } }
   ```
2. **Perubahan PIC (`assigned` / `unassigned`):**
   - Jika `person_id` berubah dari null ke ada, catat `assigned`.
   - Jika `person_id` berubah dari ada ke null, catat `unassigned`.
   - Jika berpindah tangan dari PIC A ke PIC B, catat `assigned` dengan snapshot sebelum dan sesudah.
3. **Perubahan Kondisi Fisik (`status_changed`):**
   Jika `status` berubah (misal: `baik` -> `maintenance`), catat `status_changed`.
4. **Pembaruan Deskriptif (`updated`):**
   Jika atribut umum berubah (misal: `name`, `specifications`, `notes`), dicatat sebagai `updated` berisi selisih key yang berubah saja.
5. **Pencegahan Redundansi:**
   Jika suatu update hanya mengubah lokasi, maka HANYA 1 riwayat beraksi `relocated` yang dicatat. Tidak ada tambahan riwayat `updated` generik sehingga log mutasi sangat informatif dan tidak berulang.

---

## 6. Transaksi Database dan Manajemen Media Foto

### A. Alur Unggah Foto (`POST /api/assets/{id}/photos`)

```
[Klien Mengirim Multipart Foto]
              |
              v
[Validasi Request: Format Gambar, Max 5MB]
              |
              v
[Simpan Berkas Fisik: Storage::disk('public')->putFile('asset-photos', $file)]
              |
              v
       DB::beginTransaction()
              |
       +------+---------------------------------------+
       | 1. Jika is_primary == true:                  |
       |    Update foto lama aset -> is_primary=false |
       | 2. Insert record ke tabel asset_photos       |
       | 3. Insert record ke asset_histories          |
       |    (action: 'photo_added')                   |
       +----------------------------------------------+
              |
       +------+------+
       |             |
   [Sukses]       [Gagal / Eksepsi]
       |             |
   DB::commit()   DB::rollBack()
       |             |
  (Return 201)    [Cleanup Berkas Fisik: Storage::disk('public')->delete($path)]
                     |
                  (Rethrow Error / Return 500)
```

### B. Alur Hapus Foto (`DELETE /api/assets/{id}/photos/{photoId}`)
1. **Verifikasi Kepemilikan:**
   Pastikan record foto ditemukan dan field `asset_id` identik dengan `id` pada URL. Jika tidak cocok, tolak dengan **HTTP 404 Not Found**.
2. **Transaksi Database:**
   ```php
   DB::transaction(function () use ($asset, $photo) {
       $isWasPrimary = $photo->is_primary;
       $photo->delete();

       // Aturan Promosi Foto Utama Otomatis:
       if ($isWasPrimary) {
           $nextPhoto = $asset->photos()->oldest()->first();
           if ($nextPhoto) {
               $nextPhoto->update(['is_primary' => true]);
           }
       }

       // Catat Riwayat Mutasi
       $asset->histories()->create([
           'user_id' => Auth::id(),
           'action' => 'photo_deleted',
           'notes' => 'Foto aset dihapus.',
       ]);
   });
   ```
3. **Pembersihan Berkas Fisik Setelah Commit:**
   - Berkas fisik dihapus **SETELAH** transaksi database berhasil di-commit:
     ```php
     Storage::disk('public')->delete($photoPath);
     ```
   - Jika penghapusan berkas fisik di storage gagal (misal file lock/permission), sistem mencatat pesan peringatan via `Log::error('Gagal menghapus file foto fisik: ' . $photoPath)`. Dengan cara ini, konsistensi data database tetap terjaga dan kegagalan storage tidak membatalkan histori penghapusan.

---

## 7. Persiapan Penyimpanan dan QR Publik

1. **Pembuatan Symlink Publik:**
   - Perintah `php artisan storage:link` wajib dijalankan saat awal implementasi Tahap 4C.
   - Symlink menghubungkan `public/storage` ke direktori `storage/app/public`.
2. **Format URL Berkas Foto:**
   - Disajikan melalui helper `asset('storage/' . $photo->photo_path)` atau `Storage::disk('public')->url($photo->photo_path)`.
   - Menggunakan format URL absolut: `http://localhost:8000/storage/asset-photos/{filename}.webp`.
3. **Pencetakan Label QR Code:**
   - URL target yang dikodekan ke dalam QR Code fisik:
     `{FRONTEND_URL}/scan/{qr_token}` (contoh: `http://localhost:3000/scan/9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d`).
   - Kamera smartphone yang memindai QR code akan langsung membuka halaman frontend publik, yang kemudian memanggil API backend `GET /api/public/scan/{qr_token}`.

---

## 8. Penghapusan dan Pemulihan Aset (Soft Delete & Restore)

1. **Perilaku Penghapusan Normal (`DELETE /api/assets/{id}`):**
   - Menggunakan mekanisme `SoftDeletes` bawaan Laravel (`deleted_at = now()`).
   - Record aset tetap ada di database, relasi riwayat audit tetap utuh dan valid.
   - Pengecekan query normal (`Asset::all()`) otomatis mengecualikan data yang berstatus terhapus.
2. **Pencatatan Riwayat Penghapusan:**
   - Tercatat di `asset_histories` dengan `action: 'deleted'` dan `user_id: Auth::id()`.
3. **Rekomendasi Pemulihan (Restore):**
   - Saat ini belum diperlukan endpoint restore publik/API langsung.
   - Jika kelak dibutuhkan oleh operasional bisnis, endpoint yang direkomendasikan adalah:
     `PATCH /api/assets/{id}/restore` (dengan otorisasi ketat Admin IT dan pencatatan riwayat `restored`).

---

## 9. Daftar Keputusan yang Memerlukan Konfirmasi Perusahaan

Sebelum implementasi Tahap 4C difinalisasi, berikut 4 poin kebijakan yang ditandai untuk konfirmasi:

| No | Poin Keputusan | Kondisi / Opsi Teknis | Rekomendasi Default |
| :---: | :--- | :--- | :--- |
| 1 | **Tampilan `serial_number` pada QR Publik** | Apakah nomor seri perangkat boleh dilihat publik saat scan QR? | **DILARANG / TIDAK DITAMPILKAN** demi keamanan dan pencegahan pemalsuan garansi, kecuali diinstruksikan sebaliknya oleh manajemen. |
| 2 | **Otomasi Foto Utama saat Foto Terhapus** | Jika foto berstatus `is_primary` dihapus, apakah foto tertua otomatis dipromosikan jadi primary? | **YA, OTOMATIS DIPROMOSIKAN** ke foto tertua berikutnya agar aset tidak kehilangan foto display utama. |
| 3 | **Format Domain URL Stiker Label QR** | Domain resmi yang akan dicetak pada barcode/QR label fisik. | Menggunakan konfigurasi `APP_URL` / env frontend (misal: `https://inventaris.ho.perusahaan.com/scan/{qr_token}`). |
| 4 | **Kebutuhan Endpoint Restore Aset** | Apakah fitur pemulihan soft-deleted aset perlu disediakan langsung di API Tahap 4C? | **DITUNDA / ON-DEMAND**; fokus utama Tahap 4C adalah pendaftaran, mutasi, galeri foto, dan pemindaian QR. |

---

## 10. Urutan Implementasi Tahap 4C

Langkah-langkah eksekusi terstruktur pada Tahap 4C mendatang:

1. **Langkah 1 — Storage Link & Helper:**
   - Jalankan `php artisan storage:link`.
   - Pastikan direktori `storage/app/public/asset-photos` tersedia dan *writable*.
2. **Langkah 2 — Pembuatan Form Request:**
   - `app/Http/Requests/Asset/StoreAssetRequest.php`
   - `app/Http/Requests/Asset/UpdateAssetRequest.php`
   - `app/Http/Requests/Asset/UploadAssetPhotoRequest.php`
3. **Langkah 3 — Pembuatan API Resources:**
   - `app/Http/Resources/AssetResource.php` (Detail Admin IT)
   - `app/Http/Resources/AssetListResource.php` (Koleksi Ringan)
   - `app/Http/Resources/AssetPublicResource.php` (Scan QR Publik Terisolasi)
   - `app/Http/Resources/AssetPhotoResource.php`
   - `app/Http/Resources/AssetHistoryResource.php`
4. **Langkah 4 — Implementasi Controller:**
   - `app/Http/Controllers/Api/AssetController.php` (CRUD, filter, histories)
   - `app/Http/Controllers/Api/AssetPhotoController.php` (Upload, delete, primary switch)
   - `app/Http/Controllers/Api/PublicScanController.php` (Scan QR publik)
5. **Langkah 5 — Pendaftaran Rute (`routes/api.php`):**
   - Daftarkan rute publik rate-limited `GET /api/public/scan/{qr_token}`.
   - Daftarkan seluruh rute aset di dalam grup middleware Sanctum & Akun Aktif.
6. **Langkah 6 — Pengujian & Verifikasi Komprehensif:**
   - Uji CRUD aset, mutasi status/lokasi/PIC, upload & delete foto, rollback cleanup file fisik, immutability log riwayat, dan keamanan scan QR publik.
