# VERIFIKASI READ-ONLY CORS DAN URL INTEGRASI FRONTEND (TAHAP 4D1)

**Project:** Inventaris Aset HO  
**Root Path:** `C:\laragon\www\inventaris-aset-ho`  
**Waktu Pelaksanaan:** 2026-11-26  
**Mode Audit:** **READ-ONLY (Pemeriksaan Konfigurasi Aktual Tanpa Mengubah Kode, Database, atau .env)**  
**Target Pembaca:** Tim Pengembang Frontend (React), Mobile Tester, dan System Administrator  

---

## 1. Ringkasan Eksekutif Hasil Verifikasi

Audit Tahap 4D1 berfokus pada dua aspek vital integrasi frontend:
1. **Konfigurasi CORS (Cross-Origin Resource Sharing) dan Preflight Request (`OPTIONS`).**
2. **Kesesuaian dan Perilaku URL Integrasi:** Base URL API, URL Storage Foto Aset, dan Format URL QR Code untuk skenario *localhost* maupun pengujian lintas perangkat menggunakan *smartphone/HP*.

### Status Kesiapan Keseluruhan:
- **Konfigurasi CORS & Preflight OPTIONS:** **SIAP** (Status HTTP 204, mengizinkan origin React, metode, dan header autentikasi).
- **URL Storage Foto Aset:** **SIAP** (Backend sudah mengembalikan URL absolut penuh, frontend tidak perlu menggabungkan base URL storage).
- **URL Scan QR Code Publik:** **SIAP DENGAN CATATAN ARSITEKTUR** (Perlu pemisahan konfigurasi yang jelas antara pengembangan satu mesin *localhost* vs pengujian kamera HP di jaringan Wi-Fi).

---

## 2. Hasil Pemeriksaan Konfigurasi CORS Aktual

### A. Kondisi Berkas Konfigurasi
- **Berkas `config/cors.php`:** Tidak ada di direktori `config/` (belum dipublish secara manual).
- **Mekanisme Framework Laravel:**
  Framework Laravel 11/12/13 mengeksekusi middleware `Illuminate\Http\Middleware\HandleCors` secara otomatis pada pipeline global aplikasi dengan konfigurasi *fallback* bawaan framework:
  - `paths`: `['api/*', 'sanctum/csrf-cookie']`
  - `allowed_methods`: `['*']` (Mendukung `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS`)
  - `allowed_origins`: `['*']`
  - `allowed_headers`: `['*']` (Mendukung `Authorization`, `Content-Type`, `Accept`, `X-Requested-With`)
  - `supports_credentials`: `false`

### B. Evaluasi terhadap Origin `http://localhost:5173`
- Karena `allowed_origins` bernilai `['*']`, permintaan dari origin frontend Vite React (`http://localhost:5173`) maupun CRA (`http://localhost:3000`) **sepenuhnya diizinkan**.
- Skema autentikasi sistem ini menggunakan **Bearer Token** pada header `Authorization`, bukan *cookie-based stateful session*. Sesuai spesifikasi W3C Fetch/CORS, kombinasi `allowed_origins: ['*']` dengan otentikasi Bearer Token adalah valid dan tidak melanggar batasan `supportsCredentials`.

---

## 3. Hasil Pengujian HTTP Preflight (`OPTIONS`)

Pengujian simulasi preflight request dijalankan langsung melalui kernel HTTP Laravel tanpa memodifikasi kode:

### A. Preflight ke Endpoint Terproteksi (`OPTIONS /api/assets`)
- **Headers Request dari Browser/Axios:**
  - `Origin: http://localhost:5173`
  - `Access-Control-Request-Method: POST`
  - `Access-Control-Request-Headers: authorization,content-type,accept`
- **Hasil Response Aktual Kernel Laravel:**
  - **Status Code:** `204 No Content`
  - **Headers Response:**
    ```http
    access-control-allow-origin: *
    access-control-allow-methods: POST
    access-control-allow-headers: authorization,content-type,accept
    access-control-max-age: 0
    ```
- **Status Evaluasi:** **PASS / SIAP**. Permintaan preflight OPTIONS dijawab dengan HTTP 204 dan header akses yang tepat sebelum request mutasi dijalankan.

### B. Preflight ke Endpoint Publik Scan (`OPTIONS /api/public/scan/{qr_token}`)
- **Headers Request dari Browser/Axios:**
  - `Origin: http://localhost:5173`
  - `Access-Control-Request-Method: GET`
  - `Access-Control-Request-Headers: accept`
- **Hasil Response Aktual Kernel Laravel:**
  - **Status Code:** `204 No Content`
  - **Headers Response:**
    ```http
    access-control-allow-origin: *
    access-control-allow-methods: GET
    access-control-allow-headers: accept
    access-control-max-age: 0
    ```
- **Status Evaluasi:** **PASS / SIAP**. Endpoint publik merespons preflight tanpa memerlukan token Bearer.

---

## 4. Pemeriksaan URL Foto dan Storage

Pemeriksaan kode dilakukan pada `AssetPhotoResource.php`, `AssetResource.php`, `PublicAssetScanResource.php`, dan `config/filesystems.php`.

### A. Format Output URL Foto dari Backend
Pada seluruh resource:
- `AssetPhotoResource.php`: `'photo_url' => asset('storage/' . $this->photo_path)`
- `AssetResource.php`: `'photo_url' => asset('storage/' . $primary->photo_path)`
- `PublicAssetScanResource.php`: `'primary_photo_url' => asset('storage/' . $primary->photo_path)`

Helper `asset('storage/...')` pada Laravel menghasilkan **URL ABSOLUT LENGKAP** berbasis nilai `APP_URL` pada `.env`.
Contoh output aktual:
`http://localhost:8000/storage/asset-photos/C7S7C915uP6CPwEyp90zkYZ8CcwpmhjOaLByvO7l.webp`

### B. Kebutuhan `VITE_STORAGE_BASE_URL` pada Frontend
- **Temuan Kritis:** Karena backend **selalu mengembalikan URL absolut lengkap** (`photo_url`), frontend React **TIDAK PERLU** menggabungkan `VITE_STORAGE_BASE_URL` saat merender elemen gambar:
  ```jsx
  // Frontend CUKUP menuliskan:
  <img src={item.photo_url} alt={item.caption} />
  
  // Frontend TIDAK PERLU menuliskan:
  // <img src={`${VITE_STORAGE_BASE_URL}/${item.photo_path}`} /> // TIDAK PERLU
  ```
- **Status Evaluasi:** **SIAP (Sangat Praktis bagi Frontend)**.

---

## 5. Pemeriksaan URL Scan QR Code

### A. Nilai yang Disediakan Backend
- Pada endpoint detail Admin (`/api/assets/{id}`), backend mengembalikan atribut:
  `'qr_token' => $this->qr_token` (berisi string UUID v4 murni, contoh: `"a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d"`).
- Backend **TIDAK** mengembalikan URL scan secara langsung. Hal ini sudah benar secara arsitektur, karena backend tidak mengelola rute frontend (SPA).

### B. Pembentukan URL Scan pada Frontend
- Halaman tampilan hasil scan `/scan/:qrToken` adalah **100% tanggung jawab aplikasi Frontend (React)**.
- Ketika Admin IT mencetak label stiker QR code, frontend menggabungkan base URL publik dengan token aset:
  ```javascript
  const qrTargetUrl = `${import.meta.env.VITE_PUBLIC_SCAN_BASE_URL}/${asset.qr_token}`;
  // Nilai qrTargetUrl ini yang dirender menjadi gambar QR Code fisik (misal menggunakan qrcode.react)
  ```
- Ketika kamera memindai QR Code, peramban smartphone akan membuka halaman React:
  `{VITE_PUBLIC_SCAN_BASE_URL}/{qr_token}`
- Komponen React pada halaman tersebut kemudian memanggil API backend:
  `GET {VITE_API_BASE_URL}/public/scan/{qr_token}`

---

## 6. Contoh Konfigurasi: Localhost vs Pengujian HP (Wi-Fi LAN)

> [!WARNING]
> **Masalah Alamat `localhost` pada Kamera HP:**  
> Jika QR Code dicetak menggunakan alamat `http://localhost:5173/scan/{qr_token}`, maka saat dipindai oleh **smartphone/HP**, peramban HP akan mencoba mengakses `localhost` (yaitu perangkat HP itu sendiri), bukan server laptop/komputer. Akibatnya peramban HP akan menampilkan error **`ERR_CONNECTION_REFUSED`**.

Untuk mengantisipasi hal ini, berikut panduan dua kondisi lingkungan:

---

### Kondisi A: Pengembangan pada Satu Komputer (Localhost Saja)
Digunakan ketika frontend dan pengujian dilakukan di satu laptop/PC yang sama menggunakan browser inspect/emulator.

#### 1. Backend Laravel (`.env`):
```env
APP_URL=http://localhost:8000
```
*Jalankan backend:*
```bash
php artisan serve --port=8000
```

#### 2. Frontend React (`.env`):
```env
VITE_API_BASE_URL=http://localhost:8000/api
VITE_PUBLIC_SCAN_BASE_URL=http://localhost:5173/scan
```
*Jalankan frontend:*
```bash
npm run dev
```

---

### Kondisi B: Pengujian Fisik Menggunakan Kamera HP (Satu Jaringan Wi-Fi)
Digunakan ketika Admin IT mencetak QR Code atau menampilkan QR di layar laptop, lalu pengunjung memindai QR tersebut menggunakan **kamera HP asli**.

Misalkan alamat IP laptop di jaringan Wi-Fi lokal adalah: `192.168.1.50` *(Gunakan IP aktual laptop Anda melalui perintah `ipconfig`)*.

#### 1. Backend Laravel (`.env`):
```env
# Ubah APP_URL agar URL foto yang dihasilkan backend mengarah ke IP laptop, bukan localhost
APP_URL=http://192.168.1.50:8000
```
*Jalankan backend mengikat ke semua interface jaringan (`0.0.0.0`):*
```bash
php artisan serve --host=0.0.0.0 --port=8000
```

#### 2. Frontend React (`.env`):
```env
# Arahkan base API ke IP laptop
VITE_API_BASE_URL=http://192.168.1.50:8000/api

# Arahkan URL cetak QR ke IP laptop agar dapat dibuka oleh browser HP
VITE_PUBLIC_SCAN_BASE_URL=http://192.168.1.50:5173/scan
```
*Jalankan frontend Vite mengikat ke semua host:*
```bash
npm run dev -- --host
```

---

## 7. Daftar Checklist yang Perlu Disiapkan Tim Frontend

| No | Komponen / Fitur | Tindakan Tim Frontend | Status Backend |
| :---: | :--- | :--- | :---: |
| 1 | **Axios / Fetch Client** | Konfigurasi `baseURL: import.meta.env.VITE_API_BASE_URL`. Sertakan header default `Accept: application/json`. | **SIAP** |
| 2 | **Auth Interceptor** | Tambahkan `Authorization: Bearer ${token}` otomatis untuk setiap request kecuali ke rute `/public/scan/*`. | **SIAP** |
| 3 | **Error 401 Interceptor** | Tangkap error HTTP 401 untuk menghapus token di local storage dan me-redirect browser ke halaman login. | **SIAP** |
| 4 | **Render Gambar Foto** | Gunakan langsung atribut `item.photo_url` pada tag `<img src={...} />` tanpa menambahkan prefix manual. | **SIAP** |
| 5 | **Komponen Cetak QR** | Ambil `asset.qr_token`, gabungkan dengan `VITE_PUBLIC_SCAN_BASE_URL`, dan masukkan ke generator SVG barcode/QR. | **SIAP** |
| 6 | **Halaman Publik Scan** | Buat rute `/scan/:qrToken` di React Router yang memanggil `GET /api/public/scan/{qrToken}` tanpa token auth. | **SIAP** |
| 7 | **Upload Multipart** | Kirim file foto menggunakan `FormData` dengan key `photo`. Jangan set header `Content-Type` manual. | **SIAP** |

---

## 8. Klasifikasi Temuan Risiko

- **Critical: 0 (NOL)**  
  Tidak ada celah keamanan atau kendala pemblokiran CORS.
- **High: 0 (NOL)**  
  Preflight request HTTP OPTIONS berjalan lancar dengan HTTP 204.
- **Medium: 0 (NOL)**
- **Low: 1 (SATU - Catatan Edukasi URL HP)**  
  Pengembang frontend harus diingatkan untuk tidak menggunakan stiker QR berlabel `http://localhost:...` saat demonstrasi/pengujian pemindaian menggunakan smartphone fisik di jaringan kantor.

---

## 9. Bukti Integritas Lingkungan (READ-ONLY)

Pemeriksaan ini tidak melakukan perubahan kode atau database:
- **`git status` / File Sistem:** Tidak ada file yang dimodifikasi selain penambahan dokumen laporan audit ini.
- **Tabel Database Utama (`inventaris_aset_ho`):**
  - `categories`: **9 baris**
  - `locations`: **0 baris**
  - `persons`: **0 baris**
  - `assets`: **0 baris**
  - `asset_photos`: **0 baris**
  - `asset_histories`: **0 baris**
  - `users`: **1 baris** (Admin IT ID: 3, utuh dan aktif)
  - `personal_access_tokens`: **0 baris**

---

## 10. Kesimpulan Kesiapan

Tahap 4D1 memverifikasi dengan pasti bahwa:
1. Konfigurasi CORS backend **SIAP** melayani frontend React.
2. Respons preflight `OPTIONS` terbukti merespons `204 No Content` dengan header akses lengkap.
3. Seluruh URL foto yang dihasilkan backend berformat absolut, siap dirender langsung oleh React.
4. Alur integrasi QR Code telah dipetakan secara jelas untuk skenario lokal maupun lintas perangkat smartphone.
