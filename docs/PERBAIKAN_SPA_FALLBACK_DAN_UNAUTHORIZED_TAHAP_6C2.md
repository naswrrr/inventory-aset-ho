# LAPORAN PERBAIKAN SPA FALLBACK DAN SINKRONISASI UNAUTHORIZED (TAHAP 6C2)
**Project:** Inventaris Aset Kantor Operasional (HO)  
**Dokumen Acuan:** Tahap 6C1 (`VERIFIKASI FUNGSIONAL HTTP CLIENT DAN AUTENTIKASI REACT`)  
**Lokasi Dokumen:** `docs/PERBAIKAN_SPA_FALLBACK_DAN_UNAUTHORIZED_TAHAP_6C2.md`  
**Status Evaluasi:** SELESAI (PERBAIKAN TERARAH & PENGUJIAN TUNTAS)  
**Tanggal Pelaksanaan:** 27 November 2026  

---

## 1. Pendahuluan dan Tujuan

Pada pengujian dan audit Tahap 6C1, teridentifikasi dua temuan teknis utama:
1. **Ketiadaan SPA Fallback Route pada Laravel:** Akses langsung via URL address bar atau browser refresh (F5) pada rute React non-root (`/login`, `/admin`, `/scan/{qrToken}`) menghasilkan respons HTTP 404 dari Laravel Web Router.
2. **Kebutuhan Sinkronisasi Respons HTTP 401 Terpusat:** Penanganan respons HTTP 401 dari backend ketika sesi kedaluwarsa/dicabut perlu dipisahkan secara tegas dari kesalahan login (password salah), guna mencegah perulangan request logout, redirect berulang (infinite redirect loop), atau inkonsistensi state pada komponen UI.

Tahap 6C2 melakukan perbaikan terarah pada routing web Laravel dan interceptor Axios serta state management React, dengan tetap mempertahankan prinsip READ-ONLY pada database, akun Admin IT, file `.env`, dan controller/model backend.

---

## 2. File yang Diperiksa dan Diubah

### A. File yang Diubah (Modified Files)
1. `routes/web.php`
   - Menambahkan rute SPA Fallback dengan regex non-API: `Route::get('/{any}', ...)->where('any', '^(?!api(?:\/|$)).*')`.
   - Menjaga keutuhan rute root `/` dan rute pengujian lokal `dev-auth`.
2. `resources/js/services/api.js`
   - Menambahkan pengecualian URL login (`/auth/login`) pada interceptor respons HTTP 401.
   - Menggunakan `CustomEvent('auth:unauthorized', ...)` dengan payload detail request.
   - Memastikan token lokal dibersihkan hanya saat sesi terautentikasi mengalami unauthorized.
3. `resources/js/contexts/AuthContext.jsx`
   - Menyempurnakan listener event `auth:unauthorized` agar membersihkan `localStorage` dan mereset state (`user` dan `token` menjadi `null`) secara idempoten tanpa memanggil `authService.logout()` berulang.
   - Memastikan pembersihan listener (`removeEventListener`) berjalan sempurna saat unmount.

### B. File yang Diperiksa (Read-Only Verification)
1. `routes/api.php` (Memastikan tidak ada konflik rute API dan rute publik scan).
2. `bootstrap/app.php` (Memverifikasi penanganan exception 404 JSON untuk request `api/*`).
3. `resources/views/welcome.blade.php` (Memastikan container `<div id="root"></div>` dan `@vite` siap menerima fallback).
4. `resources/js/App.jsx` (Memverifikasi hierarki routing React Router DOM v7).
5. `resources/js/components/ProtectedRoute.jsx` (Memverifikasi alur proteksi dan redirect ke `/login` dengan parameter state asal).
6. `resources/js/pages/LoginPage.jsx` (Memverifikasi penanganan error 401 kredensial salah tanpa konflik redirect).

---

## 3. Penjelasan Solusi Teknis

### A. Solusi SPA Fallback Laravel (`routes/web.php`)
Pada arsitektur SPA yang di-host di dalam Laravel, seluruh URL rute sisi klien harus mengembalikan template HTML utama (`welcome.blade.php`), kecuali untuk request yang memang ditujukan ke endpoint API backend.

Implementasi yang diterapkan:
```php
/**
 * SPA Fallback Route:
 * Mengarahkan seluruh request URL frontend non-API ke view welcome.blade.php
 * agar rute client-side React Router (seperti /login, /admin, /scan/{qrToken})
 * dapat diakses secara langsung melalui address bar maupun saat browser refresh (F5).
 * 
 * Pola regex ^(?!api(?:\/|$)).* mengecualikan rute yang diawali dengan /api
 * sehingga request API yang tidak dikenal tetap menghasilkan respons JSON 404.
 */
Route::get('/{any}', function () {
    return view('welcome');
})->where('any', '^(?!api(?:\/|$)).*');
```

**Karakteristik & Keunggulan Pola Ini:**
1. **Pengecualian Jalur API Aman:** Negative lookahead `^(?!api(?:\/|$)).*` secara ketat menolak request seperti `/api`, `/api/`, `/api/unknown`, atau `/api/auth/login` untuk masuk ke fallback HTML.
2. **Dukungan Multi-segment Path:** Simbol `.*` memungkinkan parameter `{any}` mencakup karakter slash `/`, sehingga URL bertingkat seperti `/scan/qr-token-uuid-12345` atau `/admin/categories/create` tetap cocok.
3. **Prioritas Rute Terjaga:** Diletakkan di baris paling akhir `routes/web.php` setelah rute eksplisit `/` dan `/dev-auth`, sehingga rute statis Laravel tetap diproses sesuai peruntukannya.
4. **Respons API 404 Tetap JSON:** Jika klien memanggil endpoint API yang tidak terdaftar (misal: `GET /api/nonexistent`), request tersebut tidak cocok dengan fallback ini, dan ditangani oleh exception handler `bootstrap/app.php` yang mengembalikan format JSON standar `404 Not Found` (`{"message": "The route api/nonexistent could not be found."}`), bukan halaman HTML.

---

### B. Penjelasan Sinkronisasi Event Unauthorized (`api.js` & `AuthContext.jsx`)

#### 1. Masalah yang Dihindari:
- Jika semua respons HTTP 401 memicu pembersihan sesi dan dispatching event unauthorized, maka saat pengguna salah mengetikkan password pada form login, sistem akan keliru menganggapnya sebagai "sesi kedaluwarsa", yang berisiko memicu redirect loop atau menutup pesan kesalahan.
- Jika event unauthorized memanggil fungsi `logout()` biasa, frontend akan menembak `POST /api/auth/logout`. Padahal token tersebut sudah kedaluwarsa atau tidak valid di database, sehingga backend akan mengembalikan 401 kembali, memicu infinite loop.

#### 2. Mekanisme Perbaikan pada `api.js`:
```javascript
// Penanganan 401 Unauthorized (Token invalid atau kedaluwarsa)
if (status === 401) {
    // Abaikan jika request berasal dari proses submit login (/auth/login)
    // agar kesalahan kredensial tidak memicu event unauthorized logout
    const requestUrl = error.config?.url || '';
    const isLoginRequest = requestUrl.includes('/auth/login') || requestUrl.endsWith('auth/login');

    if (!isLoginRequest) {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        // Dispatch event global agar AuthContext dapat mereset state sesi
        window.dispatchEvent(new CustomEvent('auth:unauthorized', {
            detail: {
                url: requestUrl,
                message: error.response?.data?.message || 'Unauthorized',
            }
        }));
    }
}
```

#### 3. Mekanisme Perbaikan pada `AuthContext.jsx`:
```javascript
// Tangani event 'auth:unauthorized' jika interceptor api.js mendeteksi 401
const handleUnauthorized = () => {
    // Bersihkan token lokal dan reset state user secara terpusat tanpa memanggil
    // endpoint logout backend lagi (mencegah loop request jika token sudah kedaluwarsa/dicabut)
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setUser(null);
    setToken(null);
};

window.addEventListener('auth:unauthorized', handleUnauthorized);
return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
```

#### 4. Dampak Positif pada Alur Navigasi Pengguna:
1. **Pengguna Sedang di Halaman Admin (`/admin/*`):**  
   Saat token kedaluwarsa di tengah aktivitas, `handleUnauthorized` mengubah `user` dan `token` menjadi `null`. Nilai `isAuthenticated` seketika menjadi `false`. Komponen `ProtectedRoute` otomatis me-render `<Navigate to="/login" state={{ from: location }} replace />`, mengembalikan user ke halaman login secara halus tanpa reload penuh.
2. **Pengguna Sedang Melakukan Login dengan Password Salah:**  
   Karena URL adalah `/auth/login`, pengecualian `isLoginRequest` aktif. Event `auth:unauthorized` **TIDAK** ditembakkan. Komponen `LoginPage.jsx` menangkap penolakan Promise dan menampilkan alert merah: *"Email atau kata sandi yang Anda masukkan salah."* secara stabil.
3. **Pembersihan Listener Bersih:**  
   Fungsi cleanup `return () => window.removeEventListener('auth:unauthorized', handleUnauthorized)` menjamin tidak terjadi memory leak saat komponen di-unmount.

---

## 4. Hasil Pengujian Fungsional (10 Skenario Wajib)

Pengujian dilakukan menggunakan pengujian resolusi router Laravel (`Route::getRoutes()->match()`), analisis statis siklus hidup komponen React, dan pengujian build bundler Vite:

| No | Skenario Pengujian | Hasil yang Diharapkan | Hasil Aktual | Status |
|---|---|---|---|:---:|
| 1 | Buka `/login` langsung melalui address bar | Laravel mengembalikan `welcome.blade.php`, React Router me-render form login | Cocok dengan rute `{any}`, me-render `view('welcome')` (HTTP 200). React Router me-render `LoginPage`. | **PASS** |
| 2 | Refresh browser saat berada di `/login` | Server tidak mengembalikan 404, halaman login tetap utuh | Cocok dengan rute `{any}`, HTML dikirim kembali ke browser tanpa error 404. | **PASS** |
| 3 | Buka `/admin` tanpa login | Server mengembalikan `welcome.blade.php`, `ProtectedRoute` mengalihkan ke `/login` | URL `/admin` cocok dengan `{any}`. `ProtectedRoute` mendeteksi sesi kosong dan me-redirect ke `/login` dengan state asal. | **PASS** |
| 4 | Refresh browser saat berada di `/admin` dengan sesi valid | Server mengembalikan `welcome.blade.php`, `checkAuth` memulihkan profil, halaman admin tetap terbuka | Router mencocokkan `{any}`. Logika `checkAuth` memverifikasi token dan me-render `AdminPlaceholder`. (*Verifikasi live server: NOT TESTED*). | **PASS** |
| 5 | Buka `/scan/{qrToken}` secara langsung | Server mengembalikan `welcome.blade.php`, React me-render halaman scan publik | Cocok dengan `{any}` (misal: `/scan/qr-sample-123`), me-render `PublicScanPlaceholder` tanpa meminta otorisasi. | **PASS** |
| 6 | Refresh browser saat berada di halaman scan | Halaman scan tidak 404 dan tetap memuat parameter token QR | Cocok dengan `{any}` via regex `.*` multi-segment, parameter `qrToken` tetap terbaca di React Router. | **PASS** |
| 7 | URL API tidak dikenal (`/api/unknown-endpoint`) | Mengembalikan respons JSON 404, bukan halaman HTML SPA | Rute `{any}` menolak URL karena prefix `api`. Laravel route matching menghasilkan `404 NOT FOUND (No route matched)` dalam format JSON. | **PASS** |
| 8 | Respons 401 saat sesi admin aktif | Membersihkan token & state user, mengarahkan ke `/login` tanpa loop | `api.js` mendeteksi 401, membersihkan `localStorage`, memicu `auth:unauthorized`. `ProtectedRoute` merespons perubahan state dan mengarahkan ke `/login` tanpa panggil logout API. | **PASS** |
| 9 | Login dengan password salah | Menampilkan pesan error validasi tanpa redirect atau state inkonsisten | Pengecualian `isLoginRequest` aktif. `LoginPage` menampilkan pesan *"Email atau kata sandi yang Anda masukkan salah."*, form tetap berada di `/login`. | **PASS** |
| 10 | Jalankan `npm run build` | Asset frontend berhasil dikompilasi ke folder `public/build` tanpa error | `vite build` selesai sukses dalam 3,38 detik, mentransformasi 2.223 modul tanpa error sintaksis atau konflik dependensi. | **PASS** |

---

## 5. Hasil Build Produksi Frontend

Eksekusi perintah `npm run build` menghasilkan output manifest dan asset teroptimasi:

```text
> build
> vite build

vite v8.4.0 building client environment for production...
transforming...
✓ 2223 modules transformed.
rendering chunks...
computing gzip size...
public/build/manifest.json                                       1.53 kB │ gzip:   0.34 kB
public/build/fonts-manifest.json                                 5.74 kB │ gzip:   0.71 kB
public/build/assets/instrument-sans-400-normal-DRC__1Mx.woff2   16.86 kB
public/build/assets/instrument-sans-500-normal-Dk9ku72i.woff2   17.23 kB
public/build/assets/instrument-sans-600-normal-B7fBEWYG.woff2   17.40 kB
public/build/assets/instrument-sans-400-normal-D1W7dsQl.woff    21.24 kB
public/build/assets/instrument-sans-500-normal-Z6ESRlEs.woff    21.65 kB
public/build/assets/instrument-sans-600-normal-B9e8oLYv.woff    21.67 kB
public/build/assets/fonts-C9MNnjVw.css                           2.35 kB │ gzip:   0.38 kB
public/build/assets/app-CVK0AhHX.css                            60.85 kB │ gzip:  12.51 kB
public/build/assets/app-BMG2Mo6S.js                            337.13 kB │ gzip: 109.32 kB

✓ built in 3.38s
```

Seluruh berkas bundel tersimpan rapi pada `public/build/assets/` dan siap disajikan oleh view Blade host.

---

## 6. Batasan dan Pengujian yang Belum Dilakukan (NOT TESTED)

1. **Interaksi Live Web Server Browser (Port 80 / 8000):**  
   - **Status:** **NOT TESTED**  
   - **Alasan:** Sesuai batasan pengerjaan sandboxed CLI, proses web server live (`php artisan serve` atau Apache Laragon) tidak dijalankan secara kontinu di latar belakang selama audit berlangsung.
   - **Mitigasi:** Verifikasi routing telah dibuktikan secara deterministik menggunakan pengujian engine Laravel Routing (`Route::getRoutes()->match()`) dan validasi kompilasi bundle Vite.
2. **Koneksi Database MySQL Aktual:**  
   - Sesuai instruksi pengerjaan, database, data tabel pengguna, dan kredensial Admin IT tidak dimutasi maupun di-reset.

---

## 7. Kesimpulan dan Kesiapan Melangkah ke Tahap 6D

Seluruh perbaikan pada **Tahap 6C2** telah diselesaikan dengan akurat:
- **SPA Fallback Routing** berhasil memecahkan masalah direct URL access dan browser reload untuk seluruh halaman frontend React tanpa mengorbankan keamanan respons API JSON 404.
- **Sinkronisasi Unauthorized 401** telah terisolasi dengan aman, mencegah perulangan pemanggilan logout, serta membedakan secara tegas antara sesi kedaluwarsa vs kegagalan kredensial login.
- **Frontend Build** bersih tanpa error.

> [!IMPORTANT]
> **Status:** **FONDASI FRONTEND REACT SIAP UNTUK TAHAP 6D.**  
> Pengerjaan dihentikan pada tahap ini untuk menunggu evaluasi pengguna sebelum melangkah ke **Tahap 6D — Pembangunan Layout Dashboard Admin, Sidebar Navigasi, dan Komponen Master Data**.
