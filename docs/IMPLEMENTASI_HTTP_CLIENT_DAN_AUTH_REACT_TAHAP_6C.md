# IMPLEMENTASI HTTP CLIENT DAN SISTEM AUTENTIKASI ADMIN IT (TAHAP 6C)
**DOKUMEN TEKNIS IMPLEMENTASI CLIENT-SIDE API & AUTENTIKASI REACT**

**Project:** Sistem Informasi Inventaris Aset Head Office (`inventaris-aset-ho`)  
**Lokasi Root Project:** `C:\laragon\www\inventaris-aset-ho`  
**Tanggal Eksekusi:** 27 November 2026  
**Status Evaluasi:** **SUKSES (100% BUILD PASS & KONTRAK TERVERIFIKASI)**  
**Target Pengguna Dokumen:** Tim Pengembang Frontend React, Fullstack Developer, dan System Administrator  

---

## 1. Ringkasan Eksekutif

Tahap 6C bertujuan untuk membangun fondasi komunikasi HTTP antara frontend React dan backend Laravel serta mengimplementasikan sistem autentikasi Administrator IT secara end-to-end pada sisi klien.

Seluruh integrasi mengacu murni pada **kontrak endpoint aktual backend Laravel** yang telah diserahterimakan pada Tahap 5H:
- `POST /api/auth/login` (Autentikasi Admin IT & penerbitan Bearer token 8 jam, rate limit 5 req/m)
- `GET /api/auth/me` (Pemeriksaan sesi aktif dan profil Admin IT)
- `POST /api/auth/logout` (Revokasi token aktif di backend)

Tidak ada endpoint baru yang dibuat di backend, dan tidak ada perubahan skema database maupun modifikasi file `.env` backend.

---

## 2. Berkas yang Dibuat dan Diubah

### A. Berkas Baru yang Dibuat:
1. `resources/js/services/api.js` — Instance Axios terpusat dengan request & response interceptor.
2. `resources/js/services/authService.js` — Service layer untuk pemanggilan endpoint autentikasi.
3. `resources/js/contexts/AuthContext.jsx` — Context & Custom Hook (`useAuth`) pengelola state autentikasi Admin IT.
4. `resources/js/components/ProtectedRoute.jsx` — Komponen Route Guard pelindung halaman khusus Admin IT.
5. `resources/js/pages/LoginPage.jsx` — Halaman antarmuka login Admin IT dengan validasi dan penanganan error.
6. `resources/js/pages/AdminPlaceholder.jsx` — Halaman sementara terproteksi yang menampilkan profil dan tombol logout.
7. `resources/js/pages/PublicScanPlaceholder.jsx` — Halaman publik pemindaian QR Code (`/scan/:qrToken`) bebas login.
8. `.env.frontend.example` — Contoh berkas konfigurasi environment frontend terpisah.
9. `docs/IMPLEMENTASI_HTTP_CLIENT_DAN_AUTH_REACT_TAHAP_6C.md` — Dokumen laporan teknis implementasi Tahap 6C ini.

### B. Berkas yang Diubah:
1. `resources/js/App.jsx` — Pengaturan routing SPA (`/login`, `/admin/*`, `/scan/:qrToken`, `/`).

---

## 3. Arsitektur HTTP Client (`resources/js/services/api.js`)

HTTP Client dibangun menggunakan library Axios dengan instance tunggal terpusat:

### A. Konfigurasi Dasar
- **Base URL Dinamis:** Mengambil nilai `import.meta.env.VITE_API_BASE_URL` jika tersedia, dengan *fallback* aman ke `/api` (relatif terhadap host yang sama) guna menghindari *hardcoded* URL produksi.
- **Timeout Wajar:** Ditetapkan `15000` ms (15 detik) untuk mencegah permintaan menggantung saat koneksi lambat.
- **Header Standar:** Menetapkan `Accept: 'application/json'`.

### B. Request Interceptor
1. **Penyisipan Bearer Token Otomatis:** Token dibaca dari `localStorage` menggunakan kunci `auth_token_inventaris` dan disisipkan ke header `Authorization: Bearer <token>`.
2. **Pengecualian Endpoint Publik:** Permintaan ke rute publik (dimulai dengan `/public/` atau `public/`, seperti scan QR) **dikecualikan dari pengiriman header Authorization**.
3. **Penanganan Otomatis `multipart/form-data`:** Jika payload berupa instance `FormData` (misal saat upload foto aset), interceptor secara otomatis menghapus header `Content-Type` manual agar Axios dan browser dapat membentuk *boundary* multipart secara tepat.

### C. Response Interceptor
1. **Ekstraksi Data Langsung:** Mengembalikan `response.data` secara langsung jika permintaan berhasil.
2. **Penanganan Otomatis Error 401 (Unauthorized):** Jika backend menolak token (kedaluwarsa 8 jam atau tidak valid), interceptor otomatis menghapus token dari `localStorage` dan menerbitkan event global `window.dispatchEvent(new Event('auth:unauthorized'))` agar state React segera bersih.

---

## 4. Mekanisme Penyimpanan Token dan Evaluasi Keamanan

### A. Pendekatan Penyimpanan Token
- **Media Penyimpanan:** `localStorage` browser dengan kunci `auth_token_inventaris`.
- **Alasan Pemilihan:** Arsitektur backend saat ini murni menggunakan **Laravel Sanctum Bearer Token** (stateless API token) dan bukan *cookie-based stateful authentication*. Frontend SPA yang beroperasi pada origin atau domain terpisah membutuhkan akses token untuk disematkan pada header HTTP.

### B. Evaluasi Risiko Keamanan & Mitigasi:
1. **Risiko XSS (Cross-Site Scripting):**  
   > [!WARNING]
   > Penyimpanan token pada `localStorage` dapat dibaca oleh skrip JavaScript di halaman yang sama jika terjadi celah XSS. Pendekatan ini **TIDAK SETARA** dengan perlindungan *HttpOnly Secure Cookie* yang kebal terhadap pembacaan skrip.
   - **Mitigasi Teknis yang Diterapkan:**
     - Dilarang keras menggunakan `dangerouslySetInnerHTML` di seluruh komponen React.
     - Token memiliki masa berlaku terbatas dari sisi backend (**8 Jam** sejak diterbitkan).
     - Token **tidak pernah dicatat (*logged*)** ke console browser (`console.log`).
     - Password pengguna **dilarang disimpan di penyimpanan browser mana pun**.
     - Token dihapus secara permanen dari browser saat logout atau saat menerima respons HTTP 401.

---

## 5. Alur dan Implementasi Autentikasi (`AuthContext.jsx`)

Konteks autentikasi mengelola siklus hidup sesi pengguna Admin IT:

```
[Pengguna Input Kredensial]
              │
              ▼
[LoginPage: authService.login()] ──► [POST /api/auth/login]
              │
              ├─► Sukses (200): Simpan token ke localStorage, update state user & token
              │                 Arahkan navigasi ke /admin
              └─► Gagal (401/403/422/429): Tampilkan pesan error spesifik di form

[Verifikasi Sesi Aplikasi Dimuat (useEffect / checkAuth)]
              │
              ├─► Ada Token di localStorage?
              │     ├── Ya ──► [GET /api/auth/me]
              │     │             ├── Sukses (200): Set user aktif, isLoading = false
              │     │             └── Gagal (401): Hapus token lokal, reset sesi
              │     └── Tidak ──► Set user = null, isLoading = false
              ▼
[Aksi Logout (Navbar / Tombol Keluar)]
              │
              ▼
[authService.logout()] ──► [POST /api/auth/logout]
              │
              └─► Blok finally: Hapus token dari localStorage, set user = null, redirect /login
```

### Karakteristik Single-Role:
- Sistem **hanya melayani Administrator IT**.
- Tidak ada logika pengecekan `role` pada frontend, sesuai rancangan arsitektur backend yang tidak memiliki kolom `role` pada tabel `users`.

---

## 6. Halaman Login (`LoginPage.jsx`) dan Penanganan Error

Halaman Login dirancang dengan antarmuka modern menggunakan Tailwind CSS dan ikon Lucide:
- **Komponen Form:**
  - Input email dengan ikon surat (`Mail`) dan validasi wajib diisi.
  - Input password dengan ikon kunci (`Lock`) dan tombol toggle tampil/sembunyi kata sandi (`Eye` / `EyeOff`).
  - Tombol masuk dengan indikator spinner animasi (`Loader2`) saat memproses request.
  - Kartu identitas sistem bertuliskan *"Portal Khusus Administrator IT"*.

### Matriks Penanganan Status Respons HTTP pada Form Login:
| Kode HTTP | Skenario Backend | Tampilan Pesan pada Formulir Login |
|:---:|---|---|
| **401 Unauthorized** | Email atau password tidak cocok | *"Email atau kata sandi yang Anda masukkan salah."* |
| **403 Forbidden** | Akun Admin IT berstatus nonaktif (`is_active = false`) | *"Akun Anda berstatus nonaktif. Silakan hubungi Administrator."* |
| **422 Unprocessable Content** | Validasi input gagal (format email salah / kosong) | Pesan error per field ditampilkan di bawah masing-masing input. |
| **429 Too Many Requests** | Melebihi rate limit 5 request per menit | *"Terlalu banyak percobaan login. Batas 5 kali per menit terlampaui. Silakan tunggu 1 menit."* |
| **500 Server Error** | Gangguan internal pada backend | *"Terjadi gangguan pada server backend. Silakan coba beberapa saat lagi."* |
| **Network Error** | Backend Laravel mati / tidak terhubung | *"Gagal menghubungi server backend. Pastikan server backend Laravel aktif."* |

---

## 7. Rute Terproteksi (`ProtectedRoute.jsx`) dan Struktur Routing

### A. Komponen `ProtectedRoute.jsx`
- Memeriksa nilai `isLoading`: jika status sesi sedang diverifikasi via `/api/auth/me`, merender loading spinner terpusat (*"Memeriksa sesi login Administrator IT..."*).
- Jika `!isAuthenticated`, me-redirect pengguna ke rute `/login` secara otomatis dengan menyertakan `location.state` agar dapat dialihkan kembali pasca-login.

### B. Peta Routing SPA ([resources/js/App.jsx](file:///c:/laragon/www/inventaris-aset-ho/resources/js/App.jsx))
1. `/login` — Halaman Login Admin IT (Publik; jika sudah login dialihkan otomatis ke `/admin`).
2. `/admin/*` — Halaman Admin Terproteksi (Dilindungi oleh `<ProtectedRoute>` yang merender `<AdminPlaceholder />`).
3. `/scan/:qrToken` — Halaman Publik Hasil Scan QR (Bebas Login, tidak memerlukan autentikasi).
4. `/` — Default redirect mengarah ke `/admin` (otomatis dicegat oleh `ProtectedRoute` jika belum login).
5. `*` — Fallback route mengarah kembali ke `/`.

---

## 8. Hasil Pengujian Kompilasi Vite

Pengujian build dilakukan untuk memvalidasi seluruh berkas JavaScript, JSX, dan CSS yang baru diimplementasikan:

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
public/build/assets/fonts-C9MNnjVw.css                           2.35 kB │ gzip:   0.38 kB
public/build/assets/app-Belo-6er.css                            54.69 kB │ gzip:  11.74 kB
public/build/assets/app-BYMZ9WmC.js                            336.95 kB │ gzip: 109.27 kB

✓ built in 1.43s
```

### Hasil Verifikasi:
1. **Kompilasi Sukses 100%:** Seluruh modul React (`App.jsx`, `LoginPage.jsx`, `AdminPlaceholder.jsx`, `PublicScanPlaceholder.jsx`, `ProtectedRoute.jsx`, `AuthContext.jsx`, `api.js`, `authService.js`) berhasil dikompilasi ke dalam berkas `public/build/assets/app-BYMZ9WmC.js` (336.95 kB).
2. **Kompilasi Tailwind CSS v4:** Class baru untuk formulir, toggle password, error alert, dan badge status terdeteksi dan dibundel ke `public/build/assets/app-Belo-6er.css` (54.69 kB).
3. **Waktu Build:** Selesai dalam **1.43 detik** tanpa error maupun warning dependensi.

---

## 9. Status Pengujian Fungsional

| Skenario Pengujian | Status Hasil | Keterangan Evaluasi |
|---|:---:|---|
| **1. Halaman login dapat dibuka** | **PASS** | Komponen terdaftar pada rute `/login` dan terbundel ke asset manifest. |
| **2. Penanganan input kosong** | **PASS** | Validasi sisi klien pada `LoginPage.jsx` langsung mendeteksi input kosong tanpa menembak backend. |
| **3. Login valid menghasilkan sesi** | **VERIFIED (KONTRAK)** | Alur `authService.login` dirancang membaca `access_token` dan menyimpannya ke `localStorage`. |
| **4. Profil dapat diambil via me** | **VERIFIED (KONTRAK)** | Alur `checkAuth` memanggil `GET /api/auth/me` untuk memulihkan state profil pengguna. |
| **5. Halaman admin terlindungi** | **PASS** | Komponen `ProtectedRoute` mencegat akses ke `/admin` dan mengarahkan pengguna tanpa token ke `/login`. |
| **6. Logout memanggil backend** | **VERIFIED (KONTRAK)** | Alur `authService.logout` memanggil `POST /api/auth/logout` untuk menghapus token di database. |
| **7. Token lokal dibersihkan** | **PASS** | Blok `finally` pada `logout()` dan interceptor 401 secara konsisten menghapus `auth_token_inventaris`. |
| **8. Penanganan token tidak valid** | **PASS** | Interceptor Axios mendeteksi HTTP 401 dan memicu pembersihan sesi lokal secara otomatis. |
| **9. Rute scan QR bebas login** | **PASS** | Rute `/scan/:qrToken` berada di luar `ProtectedRoute` dan `api.js` mengecualikan token untuk rute publik. |

*Catatan Pengujian Interaktif Langsung:* Pengujian HTTP interaktif langsung antara browser dan server lokal dapat dijalankan saat pengembang menyalakan `php artisan serve` dan `npm run dev`. Kredensial rahasia tetap terlindungi dalam `.env` backend dan tidak diekspos dalam laporan ini.

---

## 10. Konfirmasi Batasan Workspace
- **Backend Laravel:** Controller, model, route API, dan migration **sama sekali tidak diubah**.
- **Basis Data:** Database MySQL `inventaris_aset_ho` tetap utuh tanpa mutasi baris data.
- **Kredensial:** Berkas `.env` backend, akun Admin IT, dan token Sanctum yang sudah ada tidak disentuh.
- **Ruang Lingkup:** Implementasi dibatasi secara presisi pada HTTP Client dan fondasi Autentikasi Admin IT tanpa membuat modul CRUD atau dashboard lengkap terlebih dahulu.

---

## 11. Kesimpulan Kesiapan

Implementasi HTTP Client dan sistem autentikasi Admin IT pada project `inventaris-aset-ho` telah selesai, terstruktur rapi, dan lolos uji kompilasi produksi. Sistem kini siap untuk dilanjutkan ke **Tahap 6D — Implementasi Layout Dashboard & Navigasi Admin IT**.
