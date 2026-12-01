# PANDUAN UTAMA INTEGRASI BACKEND LARAVEL DENGAN FRONTEND REACT (TAHAP 4E)

**Project:** Sistem Informasi Inventaris Aset Head Office (`inventaris-aset-ho`)  
**Backend Framework:** Laravel 13 (PHP 8.4)  
**Database Server:** MySQL (`inventaris_aset_ho`)  
**Mekanisme Autentikasi:** Laravel Sanctum Bearer Token  
**Target Pengguna Dokumen:** Tim Pengembang Frontend (React / Vite / Next.js)  
**Sumber Kebenaran Utama:** Kode Implementasi Aktual pada Direktori `app/`, `routes/api.php`, dan `config/`  

---

## 1. Gambaran Umum Arsitektur Backend

1. **Komunikasi REST API:**
   - Seluruh pertukaran data antara backend Laravel dan frontend React berjalan melalui protokol HTTP RESTful API dengan payload standar **JSON**.
   - Khusus pengunggahan berkas media foto aset, pengiriman data menggunakan format **`multipart/form-data`**.
2. **Model Autentikasi & Hak Akses:**
   - Sistem dirancang menggunakan model **Single-Role: Administrator IT**.
   - **TIDAK ADA** kolom atau atribut `role` pada basis data `users`. Seluruh akun terdaftar yang berstatus aktif (`is_active = true`) memiliki wewenang penuh sebagai Administrator IT.
3. **Pemisahan Jalur Akses:**
   - **Jalur Terproteksi (Admin IT):** Memerlukan header `Authorization: Bearer <token>` dan status akun aktif.
   - **Jalur Publik (Scan QR Smartphone):** Bebas login tanpa token, dilindungi oleh *rate limiter* `throttle:60,1`.

---

## 2. Daftar Lengkap 29 Endpoint REST API Backend

Berdasarkan pemeriksaan rute aktual melalui `routes/api.php` dan `php artisan route:list`, berikut 29 endpoint yang beroperasi:

### A. Autentikasi Admin IT (3 Endpoint)
| Method | Endpoint | Fungsi | Autentikasi | Rate Limit |
| :---: | :--- | :--- | :---: | :---: |
| `POST` | `/api/auth/login` | Otentikasi Admin IT & penerbitan token Sanctum | Publik | `throttle:5,1` |
| `GET` | `/api/auth/me` | Mengambil profil user Admin IT yang sedang login | Bearer Token | Default API |
| `POST` | `/api/auth/logout` | Revokasi/menghapus token Sanctum yang sedang aktif | Bearer Token | Default API |

### B. Master Data Kategori (`categories`) (5 Endpoint)
| Method | Endpoint | Fungsi | Autentikasi | Parameter Query / Body |
| :---: | :--- | :--- | :---: | :--- |
| `GET` | `/api/categories` | Daftar kategori (Paginasi / Dropdown) | Bearer Token | `?search=`, `?per_page=`, `?all=true` |
| `POST` | `/api/categories` | Tambah kategori baru | Bearer Token | Body: `code`, `name`, `description` |
| `GET` | `/api/categories/{id}` | Detail kategori & jumlah aset terkait | Bearer Token | URL param: `id` |
| `PUT/PATCH` | `/api/categories/{id}` | Ubah data kategori | Bearer Token | Body: `code`, `name`, `description` |
| `DELETE` | `/api/categories/{id}` | Hapus kategori (Ditolak 409 jika beraset) | Bearer Token | URL param: `id` |

### C. Master Data Lokasi (`locations`) (5 Endpoint)
| Method | Endpoint | Fungsi | Autentikasi | Parameter Query / Body |
| :---: | :--- | :--- | :---: | :--- |
| `GET` | `/api/locations` | Daftar lokasi penempatan aset | Bearer Token | `?search=`, `?building_floor=`, `?per_page=`, `?all=true` |
| `POST` | `/api/locations` | Tambah lokasi baru | Bearer Token | Body: `name`, `building_floor`, `description` |
| `GET` | `/api/locations/{id}` | Detail lokasi & jumlah aset terkait | Bearer Token | URL param: `id` |
| `PUT/PATCH` | `/api/locations/{id}` | Ubah data lokasi | Bearer Token | Body: `name`, `building_floor`, `description` |
| `DELETE` | `/api/locations/{id}` | Hapus lokasi (Ditolak 409 jika beraset) | Bearer Token | URL param: `id` |

### D. Master Data PIC Karyawan (`persons`) (5 Endpoint)
| Method | Endpoint | Fungsi | Autentikasi | Parameter Query / Body |
| :---: | :--- | :--- | :---: | :--- |
| `GET` | `/api/persons` | Daftar PIC penanggung jawab | Bearer Token | `?search=`, `?department=`, `?is_active=`, `?per_page=`, `?all=true` |
| `POST` | `/api/persons` | Tambah data PIC baru | Bearer Token | Body: `nip`, `name`, `department`, `email`, `phone`, `is_active` |
| `GET` | `/api/persons/{id}` | Detail PIC & jumlah aset terkait | Bearer Token | URL param: `id` |
| `PUT/PATCH` | `/api/persons/{id}` | Ubah data / nonaktifkan PIC | Bearer Token | Body: `nip`, `name`, `department`, `email`, `phone`, `is_active` |
| `DELETE` | `/api/persons/{id}` | Hapus PIC (Ditolak 409 jika memegang aset) | Bearer Token | URL param: `id` |

### E. Manajemen Aset (`assets`) (5 Endpoint)
| Method | Endpoint | Fungsi | Autentikasi | Parameter Query / Body |
| :---: | :--- | :--- | :---: | :--- |
| `GET` | `/api/assets` | Daftar aset terfilter & terpaginasi | Bearer Token | `?search=`, `?category_id=`, `?location_id=`, `?person_id=`, `?status=`, `?per_page=` |
| `POST` | `/api/assets` | Daftarkan aset baru & catat riwayat awal | Bearer Token | Body: JSON Aset lengkap |
| `GET` | `/api/assets/{id}` | Detail aset, foto, dan 5 riwayat terbaru | Bearer Token | URL param: `id` |
| `PUT/PATCH` | `/api/assets/{id}` | Perbarui data aset & catat mutasi | Bearer Token | Body: JSON Aset update |
| `DELETE` | `/api/assets/{id}` | Hapus aset (Soft Delete) | Bearer Token | URL param: `id` |

### F. Jejak Audit Mutasi Aset (`asset_histories`) (1 Endpoint)
| Method | Endpoint | Fungsi | Autentikasi | Parameter Query / Body |
| :---: | :--- | :--- | :---: | :--- |
| `GET` | `/api/assets/{id}/histories` | Seluruh riwayat kronologis aset (Append-Only) | Bearer Token | URL param: `id`, Query: `?per_page=` |

### G. Galeri Foto Aset (`asset_photos`) (4 Endpoint)
| Method | Endpoint | Fungsi | Autentikasi | Parameter Form-Data / Body |
| :---: | :--- | :--- | :---: | :--- |
| `GET` | `/api/assets/{id}/photos` | Ambil seluruh foto milik aset | Bearer Token | URL param: `id` |
| `POST` | `/api/assets/{id}/photos` | Upload foto aset baru (Maks 5MB) | Bearer Token | Multipart: `photo`, `caption`, `is_primary` |
| `DELETE` | `/api/assets/{id}/photos/{photoId}` | Hapus foto fisik & record DB | Bearer Token | URL params: `id`, `photoId` |
| `PATCH` | `/api/assets/{id}/photos/{photoId}/primary` | Tetapkan foto sebagai foto utama | Bearer Token | URL params: `id`, `photoId` |

### H. Scan QR Publik (1 Endpoint)
| Method | Endpoint | Fungsi | Autentikasi | Rate Limit |
| :---: | :--- | :--- | :---: | :---: |
| `GET` | `/api/public/scan/{qr_token}` | Informasi publik hasil scan kamera smartphone | Bebas Login | `throttle:60,1` |

---

## 3. Panduan Autentikasi Admin IT

### A. Alur Login (`POST /api/auth/login`)
- **Headers:** `Content-Type: application/json`, `Accept: application/json`
- **Rate Limit:** Maksimal 5 percobaan per menit per alamat IP.
- **Request Body:**
  ```json
  {
      "email": "admin.it@gmail.com",
      "password": "password"
  }
  ```
- **Response Sukses (HTTP 200 OK):**
  ```json
  {
      "message": "Login berhasil.",
      "access_token": "1|qXyZ89AbCdEf1234567890abcdef...",
      "token_type": "Bearer",
      "expires_at": "2026-11-26T22:15:00.000000Z",
      "user": {
          "id": 3,
          "name": "Administrator IT",
          "email": "admin.it@gmail.com",
          "is_active": true
      }
  }
  ```
- **Ketentuan Token:**
  - Token berjenis `Bearer` dan berlaku selama **8 jam** sejak diterbitkan.
  - Simpan `access_token` ke dalam `localStorage` / `sessionStorage` frontend.

> [!IMPORTANT]
> **Catatan Khusus Format Error Validasi Login:**  
> Pada endpoint login, validasi ditangani oleh `LoginRequest` bawaan Laravel, sehingga jika input kosong atau format email keliru, format response adalah:
> ```json
> {
>     "message": "Email wajib diisi. (and 1 more error)",
>     "errors": {
>         "email": ["Email wajib diisi."],
>         "password": ["Password wajib diisi."]
>     }
> }
> ```
> Sementara endpoint Master Data dan Aset menggunakan `BaseApiRequest` yang menyertakan kunci `"success": false`. Tim frontend disarankan membaca error formulir melalui pengecekan `error.response?.data?.errors`.

### B. Validasi Profil Sesi (`GET /api/auth/me`)
- **Headers:** `Authorization: Bearer <access_token>`, `Accept: application/json`
- **Response (HTTP 200 OK):**
  ```json
  {
      "user": {
          "id": 3,
          "name": "Administrator IT",
          "email": "admin.it@gmail.com",
          "is_active": true,
          "created_at": "2026-11-23T11:03:00.000000Z"
      }
  }
  ```
- Gunakan endpoint ini saat aplikasi React pertama kali dimuat (`useEffect`) untuk memverifikasi apakah token masih aktif atau sudah kedaluwarsa.

### C. Alur Logout (`POST /api/auth/logout`)
- **Headers:** `Authorization: Bearer <access_token>`, `Accept: application/json`
- **Response (HTTP 200 OK):**
  ```json
  {
      "message": "Logout berhasil."
  }
  ```
- Backend akan menghapus token yang sedang aktif dari database `personal_access_tokens`. Frontend harus membersihkan token dari penyimpanan browser dan mengarahkan pengguna ke halaman login.

### D. Penanganan Akun Nonaktif (`is_active = false`)
Jika akun dinonaktifkan oleh administrator, setiap request dengan token akan ditolak seketika oleh middleware `EnsureAccountIsActive` dengan status **HTTP 403 Forbidden**:
```json
{
    "success": false,
    "message": "Akun Anda berstatus nonaktif. Silakan hubungi Administrator."
}
```

---

## 4. Panduan Master Data (Categories, Locations, Persons)

### A. Fitur Paginasi, Filter, dan Pencarian
1. **Dropdown / Select Options (`?all=true`):**
   - Tambahkan query `?all=true` untuk mengambil seluruh daftar tanpa paginasi (misalnya untuk komponen `<select>` formulir aset).
   - Pada `PersonController`, query `?all=true` otomatis hanya mengembalikan karyawan yang berstatus aktif (`is_active = true`).
2. **Paginasi Normal:**
   - Parameter: `?page=1&per_page=10` (Default 10 baris, maksimal 100 baris per request).
   - Struktur metadata yang dikembalikan:
     ```json
     "meta": {
         "current_page": 1,
         "per_page": 10,
         "total": 9,
         "last_page": 1
     }
     ```
3. **Pencarian Teks (`?search=`):**
   - Kategori mencari pada: `name`, `code`, `description`.
   - Lokasi mencari pada: `name`, `building_floor`, `description`.
   - PIC Person mencari pada: `name`, `nip`, `department`, `email`, `phone`.

### B. Validasi Input Master Data
- **Kategori (`POST /api/categories`):**
  - `code`: Wajib, unik, maks 20 karakter. *Otomatis dinormalisasi menjadi UPPERCASE oleh backend.*
  - `name`: Wajib, unik, maks 100 karakter.
  - `description`: Nullable, teks.
- **Lokasi (`POST /api/locations`):**
  - `name`: Wajib, maks 100 karakter.
  - `building_floor`: Nullable, maks 50 karakter (contoh: "Lantai 2").
  - `description`: Nullable, teks.
- **PIC Person (`POST /api/persons`):**
  - `name`: Wajib, maks 150 karakter.
  - `nip`: Nullable, unik, maks 50 karakter.
  - `department`: Nullable, maks 100 karakter.
  - `email`: Nullable, format email valid, maks 100 karakter.
  - `phone`: Nullable, maks 30 karakter.
  - `is_active`: Nullable, boolean (default `true`).

### C. Penolakan Penghapusan Berelasi Aset (HTTP 409 Conflict)
Jika frontend mencoba menghapus kategori, lokasi, atau person yang masih terikat dengan minimal satu aset, backend menolak operasi dengan status **HTTP 409 Conflict**:
```json
{
    "success": false,
    "message": "Kategori tidak dapat dihapus karena masih digunakan oleh 3 aset."
}
```
*Frontend Action:* Tangkap status 409 dan tampilkan pesan error dalam bentuk modal/toast informasi kepada user.

---

## 5. Panduan Manajemen Aset (`assets`)

### A. Field Data Aset
| Field | Tipe Data | Status Input | Keterangan Validasi |
| :--- | :--- | :---: | :--- |
| `asset_code` | String | **Wajib** | Unik di sistem, maks 50 karakter. |
| `name` | String | **Wajib** | Nama perangkat/barang, maks 150 karakter. |
| `category_id` | Integer | **Wajib** | Harus terdaftar pada tabel `categories`. |
| `location_id` | Integer | **Wajib** | Harus terdaftar pada tabel `locations`. |
| `person_id` | Integer / Null | **Opsional** | Boleh `null` jika aset disimpan di gudang/tanpa PIC. |
| `status` | Enum String | **Wajib** | Harus salah satu dari: `'baik'`, `'rusak_ringan'`, `'rusak_berat'`, `'maintenance'`, `'disimpan'`. |
| `specifications` | JSON Object | **Opsional** | Objek spesifikasi teknis fleksibel (key-value). |
| `procurement_date`| Date String | **Opsional** | Format `YYYY-MM-DD`, tidak boleh melebihi tanggal hari ini. |
| `notes` | String | **Opsional** | Catatan internal admin, maks 1000 karakter. |
| `qr_token` | UUID String | **Otomatis** | **DILARANG DIKIRIMKAN DARI FRONTEND.** Dibuat otomatis oleh backend saat pendaftaran. |

### B. Contoh Request Pendaftaran Aset (`POST /api/assets`)

#### Contoh 1: Perangkat Laptop / PC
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
        "display": "14 inch IPS WUXGA",
        "color": "Storm Grey",
        "serial_number": "PF-4X89AB"
    },
    "procurement_date": "2026-01-15",
    "notes": "Pengadaan unit kerja IT batch 1"
}
```

#### Contoh 2: Perangkat Printer / Peripheral
```json
{
    "asset_code": "HO-PRN-2026-0005",
    "name": "Epson EcoTank L3210",
    "category_id": 4,
    "location_id": 2,
    "person_id": null,
    "status": "baik",
    "specifications": {
        "brand": "Epson",
        "model": "EcoTank L3210",
        "type": "All-in-One Ink Tank Printer",
        "connectivity": "USB 2.0",
        "color": "Black",
        "serial_number": "X89K001298"
    },
    "procurement_date": "2026-02-10",
    "notes": "Ditempatkan di meja administrasi Finance"
}
```

### C. Pembaruan Aset (`PUT/PATCH /api/assets/{id}`)
- Kirimkan field yang diperbarui dengan format yang sama.
- Backend menggunakan transaksi database atomik: jika `location_id`, `person_id`, atau `status` berubah, sistem otomatis mencatat riwayat mutasi tanpa membuat catatan duplikat.

### D. Penghapusan Aset (`DELETE /api/assets/{id}`)
- Menggunakan **Soft Delete** (`deleted_at` diisi timestamp).
- Data aset tidak dihapus permanen dari MySQL. Riwayat mutasi tetap utuh.
- Aset yang di-soft-delete otomatis tidak muncul lagi di daftar maupun pencarian.

---

## 6. Panduan Jejak Riwayat Mutasi (`asset_histories`)

Endpoint: `GET /api/assets/{id}/histories?per_page=20`

- **Sifat Data:** Bersifat **APPEND-ONLY**. Riwayat mutasi dibuat otomatis oleh sistem dan **TIDAK BISA DIUBAH ATAU DIHAPUS** melalui API apapun.
- **Daftar Action yang Digunakan Backend:**
  1. `created` $\rightarrow$ *"Pendaftaran Aset"*
  2. `updated` $\rightarrow$ *"Pembaruan Informasi"* (mencatat diff kolom umum before-after)
  3. `relocated` $\rightarrow$ *"Relokasi Aset"* (mencatat lokasi lama vs lokasi baru)
  4. `assigned` $\rightarrow$ *"Penyerahan ke PIC"* (mencatat PIC baru)
  5. `unassigned` $\rightarrow$ *"Penarikan dari PIC"* (mencatat pelepasan aset)
  6. `status_changed` $\rightarrow$ *"Perubahan Status"* (mencatat kondisi fisik lama vs baru)
  7. `photo_added` $\rightarrow$ *"Penambahan Foto"*
  8. `photo_deleted` $\rightarrow$ *"Penghapusan Foto"*
  9. `photo_primary_changed` $\rightarrow$ *"Perubahan Foto Utama"*
  10. `deleted` $\rightarrow$ *"Penghapusan Aset (Soft Delete)"*
- **Contoh Item Riwayat JSON:**
  ```json
  {
      "id": 12,
      "action": "relocated",
      "action_label": "Relokasi Aset",
      "user": {
          "id": 3,
          "name": "Administrator IT",
          "email": "admin.it@gmail.com"
      },
      "changes": {
          "location": {
              "old": { "id": 1, "name": "Ruang IT Support", "building_floor": "Lantai 2" },
              "new": { "id": 2, "name": "Ruang Finance", "building_floor": "Lantai 1" }
          }
      },
      "notes": "Lokasi penempatan aset dipindahkan.",
      "created_at": "2026-11-26T14:10:00.000000Z"
  }
  ```

---

## 7. Panduan Media Foto Aset (`asset_photos`)

### A. Ketentuan Upload Foto (`POST /api/assets/{id}/photos`)
- **Format Form:** Wajib `multipart/form-data`.
- **Field Berkas:** Nama key wajib **`photo`** (tipe binary file).
- **Format File:** Hanya menerima berkas gambar `JPEG`, `JPG`, `PNG`, atau `WEBP`.
- **Ukuran Maksimal:** **5 MB** (5120 KB).
- **Field Tambahan:**
  - `caption`: Teks keterangan foto (maks 150 karakter, opsional).
  - `is_primary`: Boolean / integer (`1` atau `0`, opsional).

### B. Aturan Pengelolaan Foto Utama
1. **Foto Pertama Otomatis Utama:** Jika aset belum memiliki foto, foto pertama yang diunggah otomatis berstatus `is_primary = true`.
2. **Penggantian Foto Utama:** Jika foto diunggah dengan `is_primary = 1` atau endpoint `PATCH /api/assets/{id}/photos/{photoId}/primary` dipanggil, backend otomatis mereset foto utama lama.
3. **Penghapusan Foto Utama:** Jika foto utama dihapus melalui `DELETE /api/assets/{id}/photos/{photoId}`, backend otomatis mempromosikan foto tertua yang tersisa menjadi foto utama baru.

### C. Penggunaan URL Foto di React
Backend selalu mengembalikan URL foto dalam bentuk **URL ABSOLUT LENGKAP**:
Contoh: `http://localhost:8000/storage/asset-photos/C7S7C915uP6CPwEyp90zkYZ8CcwpmhjOaLByvO7l.webp`.  
Frontend dapat langsung menampilkannya pada tag gambar:
```jsx
<img src={item.photo_url} alt={item.caption || item.name} />
```

---

## 8. Panduan Scan QR Code Publik

Endpoint: `GET /api/public/scan/{qr_token}`

### A. Karakteristik Endpoint
- **Bebas Login:** Tidak membutuhkan token Bearer.
- **Rate Limit:** Maksimal 60 request per menit per alamat IP (`throttle:60,1`).
- **Aset Soft-Delete:** Mengembalikan HTTP 404 seragam (`{"success": false, "message": "Aset tidak ditemukan atau QR Code tidak valid."}`).

### B. Aturan Ketat Allowlist Informasi Publik
Backend telah menyaring data secara presisi:
- **DATA YANG DITAMPILKAN KE PUBLIK:**
  `asset_code`, `name`, `status`, `status_label`, `category.name`, `location.name`, `location.building_floor`, `assigned_to.name`, `assigned_to.department`, `public_specifications` (prosesor, RAM, penyimpanan, layar, warna, dimensi), `primary_photo_url`, dan `photos`.
- **DATA YANG DIJAMIN TIDAK AKAN MUNCUL (DIBLOKIR 100%):**
  - `qr_token` (tidak di-echo ulang di JSON)
  - `serial_number` (disembunyikan demi keamanan garansi)
  - Data pribadi PIC: `nip`, `email`, dan `phone`
  - Catatan internal admin: `notes`
  - Jejak audit: `asset_histories`

### C. Alur Cetak & Pemindaian Label Fisik
1. Admin IT membuka halaman detail aset di web panel.
2. Frontend membaca atribut `qr_token` dari response detail Admin (`/api/assets/{id}`).
3. Frontend membentuk URL tujuan scan:
   `${VITE_PUBLIC_SCAN_BASE_URL}/${asset.qr_token}`
4. Nilai URL ini dirender menggunakan library generator QR (misal `qrcode.react`) untuk dicetak pada stiker fisik inventaris.
5. Saat stiker dipindai kamera smartphone, browser HP membuka halaman React:
   `/scan/:qrToken`
6. Komponen React memanggil API backend `GET /api/public/scan/{qrToken}` dan menampilkan detail barang kepada pengunjung.

---

## 9. Struktur Kode Status HTTP & Penanganan Error

| Status Code | Makna | Contoh Respons JSON Aktual | Tindakan yang Harus Dilakukan Frontend |
| :---: | :--- | :--- | :--- |
| **`200 OK`** | Permintaan sukses (GET, PUT, DELETE) | `{"success": true, "data": ...}` | Render data ke komponen antarmuka. |
| **`201 Created`** | Data baru tersimpan (POST aset/foto) | `{"success": true, "message": "...", "data": ...}` | Tampilkan notifikasi sukses, tutup modal/form. |
| **`401 Unauthorized`** | Token tidak ada / kedaluwarsa / salah | `{"message": "Unauthenticated."}` | Hapus token dari storage, redirect ke `/login`. |
| **`403 Forbidden`** | Akun dinonaktifkan (`is_active = 0`) | `{"success": false, "message": "Akun Anda berstatus nonaktif..."}` | Tampilkan pesan pemblokiran akun. |
| **`404 Not Found`** | Data / Token QR tidak ditemukan | `{"success": false, "message": "Aset tidak ditemukan atau QR Code tidak valid."}` | Tampilkan halaman/komponen not found. |
| **`409 Conflict`** | Pelanggaran integritas (hapus master beraset) | `{"success": false, "message": "Kategori tidak dapat dihapus karena masih digunakan oleh X aset."}` | Tampilkan modal/toast peringatan kesalahan relasi. |
| **`422 Unprocessable Content`** | Validasi input gagal | `{"success": false, "message": "Validasi gagal.", "errors": {"asset_code": ["Kode aset sudah digunakan."]}}` | Petakan pesan error ke masing-masing input form. |
| **`429 Too Many Requests`** | Melebihi batas rate limit | `{"message": "Too Many Attempts."}` | Tampilkan notifikasi tunggu beberapa saat. |
| **`500 Server Error`** | Kesalahan sistem backend | `{"message": "Server Error"}` | Tampilkan toast kegagalan internal server. |

---

## 10. Konfigurasi Lingkungan Frontend React (`.env`)

### A. Kondisi 1: Pengembangan pada Satu Komputer (Localhost)
Digunakan saat frontend dan backend berjalan di satu PC/laptop yang sama.

```env
# URL Base Backend API
VITE_API_BASE_URL=http://localhost:8000/api

# URL Target Pembuatan Stiker QR Code
VITE_PUBLIC_SCAN_BASE_URL=http://localhost:5173/scan

# Kunci LocalStorage untuk Token Sanctum
VITE_AUTH_TOKEN_KEY=ho_asset_admin_token
```

---

### B. Kondisi 2: Pengujian Lintas Perangkat Menggunakan Kamera HP (Wi-Fi LAN)
Digunakan saat Admin mencetak stiker QR lalu mengujinya menggunakan kamera smartphone sungguhan di jaringan Wi-Fi kantor/rumah yang sama.

> [!WARNING]
> **Peringatan Penting:** Kamera smartphone **TIDAK BISA** membuka URL yang bertuliskan `localhost` karena pada HP, `localhost` merujuk ke ponsel itu sendiri. Gunakan alamat IP laptop/server lokal (misal: `192.168.1.50`).

Misalkan IP laptop pada Wi-Fi lokal adalah `192.168.1.50` *(Placeholder, sesuaikan dengan perintah `ipconfig`)*:

#### Konfigurasi Frontend (`.env`):
```env
# Arahkan base API ke IP laptop
VITE_API_BASE_URL=http://192.168.1.50:8000/api

# Arahkan URL cetak QR ke IP laptop agar dapat dibuka browser HP
VITE_PUBLIC_SCAN_BASE_URL=http://192.168.1.50:5173/scan

VITE_AUTH_TOKEN_KEY=ho_asset_admin_token
```

#### Cara Menjalankan Server:
1. **Backend Laravel:**
   Wajib dijalankan mengikat ke seluruh interface:
   ```bash
   php artisan serve --host=0.0.0.0 --port=8000
   ```
   *Pastikan file `.env` Laravel memiliki `APP_URL=http://192.168.1.50:8000` agar URL foto yang dihasilkan juga mengarah ke IP laptop.*
2. **Frontend React (Vite):**
   Wajib dijalankan mengikat host:
   ```bash
   npm run dev -- --host
   ```

---

## 11. Panduan Kode Integrasi Request (Axios / Fetch)

### A. Konfigurasi Axios Global Instance
```javascript
import axios from 'axios';

const api = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL,
    headers: {
        'Accept': 'application/json',
    },
});

// Interceptor: Tambahkan Bearer Token Otomatis
api.interceptors.request.use((config) => {
    // Jangan kirim token pada rute scan publik
    if (!config.url.includes('/public/scan/')) {
        const token = localStorage.getItem(import.meta.env.VITE_AUTH_TOKEN_KEY);
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
    }
    return config;
});

// Interceptor: Tangani 401 Unauthorized Otomatis
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response && error.response.status === 401) {
            localStorage.removeItem(import.meta.env.VITE_AUTH_TOKEN_KEY);
            window.location.href = '/login';
        }
        return Promise.reject(error);
    }
);

export default api;
```

---

### B. Contoh Operasi Autentikasi
```javascript
// 1. Login
export const loginAdmin = async (email, password) => {
    const response = await api.post('/auth/login', { email, password });
    const { access_token, user } = response.data;
    localStorage.setItem(import.meta.env.VITE_AUTH_TOKEN_KEY, access_token);
    return user;
};

// 2. Cek Profil Session
export const getAdminProfile = async () => {
    const response = await api.get('/auth/me');
    return response.data.user;
};

// 3. Logout
export const logoutAdmin = async () => {
    try {
        await api.post('/auth/logout');
    } finally {
        localStorage.removeItem(import.meta.env.VITE_AUTH_TOKEN_KEY);
        window.location.href = '/login';
    }
};
```

---

### C. Contoh Operasi Master Data
```javascript
// Mengambil Dropdown Kategori untuk Form Aset
export const getCategoryOptions = async () => {
    const response = await api.get('/categories?all=true');
    return response.data.data;
};

// Mengambil Daftar Aset Terpaginasi & Terfilter
export const getAssetList = async ({ page = 1, search = '', categoryId = '', status = '' }) => {
    const params = { page, per_page: 15 };
    if (search) params.search = search;
    if (categoryId) params.category_id = categoryId;
    if (status) params.status = status;

    const response = await api.get('/assets', { params });
    return response.data; // berisi { success, data, meta }
};
```

---

### D. Contoh Pendaftaran Aset Baru
```javascript
export const createAsset = async (assetData) => {
    const payload = {
        asset_code: assetData.assetCode,
        name: assetData.name,
        category_id: Number(assetData.categoryId),
        location_id: Number(assetData.locationId),
        person_id: assetData.personId ? Number(assetData.personId) : null,
        status: assetData.status, // 'baik' | 'rusak_ringan' | 'rusak_berat' | 'maintenance' | 'disimpan'
        specifications: assetData.specifications, // Objek JSON murni
        procurement_date: assetData.procurementDate || null, // 'YYYY-MM-DD'
        notes: assetData.notes || null,
    };

    const response = await api.post('/assets', payload);
    return response.data;
};
```

---

### E. Contoh Upload Foto Media Aset (`multipart/form-data`)
> [!IMPORTANT]
> **PENTING:** Saat mengunggah `FormData`, **JANGAN** mengatur header `Content-Type: multipart/form-data` secara manual di Axios. Biarkan browser secara otomatis membentuk header beserta *boundary hash*-nya!

```javascript
export const uploadAssetPhoto = async (assetId, file, caption = '', isPrimary = false) => {
    const formData = new FormData();
    formData.append('photo', file); // Wajib key 'photo'
    if (caption) formData.append('caption', caption);
    if (isPrimary) formData.append('is_primary', '1');

    const response = await api.post(`/assets/${assetId}/photos`, formData);
    return response.data;
};
```

---

### F. Contoh Konsumsi Scan QR Publik (Tanpa Autentikasi)
```javascript
// Dipanggil oleh Halaman Publik /scan/:qrToken
export const fetchPublicAssetByQr = async (qrToken) => {
    // Memanggil endpoint publik tanpa token
    const response = await axios.get(`${import.meta.env.VITE_API_BASE_URL}/public/scan/${qrToken}`, {
        headers: { 'Accept': 'application/json' },
    });
    return response.data.data;
};
```

---

## 12. Checklist Verifikasi Integrasi Frontend

Gunakan checklist ini saat melakukan *acceptance testing* integrasi frontend React:

- [ ] **Login:** Formulir berhasil login, menyimpan token, dan menolak kredensial salah (HTTP 401).
- [ ] **Sesi & Guard:** Route admin terlindungi dari akses tanpa token (auto-redirect ke `/login`).
- [ ] **Akun Nonaktif:** Tampil modal peringatan jika menerima HTTP 403.
- [ ] **Master Data CRUD:** Dapat menambah, mengedit, mencari, dan menghapus kategori, lokasi, dan PIC.
- [ ] **Konflik Integritas 409:** Muncul peringatan jelas saat menghapus kategori/lokasi/person yang masih memiliki aset.
- [ ] **Dropdown Master:** Dropdown form aset mengambil data via query `?all=true`.
- [ ] **Manajemen Aset:** Berhasil input aset dengan spesifikasi JSON dan status valid.
- [ ] **Detail Aset:** Menampilkan relasi lengkap, foto utama, dan 5 riwayat terakhir.
- [ ] **Riwayat Mutasi:** Menampilkan daftar kronologis audit trail aset dari `/api/assets/{id}/histories`.
- [ ] **Galeri Foto:** Berhasil upload foto (maks 5 MB), render foto URL absolut, ganti foto utama, dan hapus foto.
- [ ] **Pencetakan QR:** Mengambil `qr_token` dari detail Admin dan merender gambar QR dengan target URL frontend.
- [ ] **Scan QR Smartphone:** Kamera smartphone dapat membuka halaman publik dan menampilkan data yang disaring tanpa error.
- [ ] **Pengujian Wi-Fi:** Backend dan frontend berjalan via IP LAN (bukan localhost) saat diuji menggunakan ponsel fisik.
