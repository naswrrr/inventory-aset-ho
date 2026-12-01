# Laporan Finalisasi dan Verifikasi Autentikasi Admin IT (Tahap 1)

**Project:** Inventaris Aset HO  
**Root Path:** `C:\laragon\www\inventaris-aset-ho`  
**Waktu Pemeriksaan:** 2026-11-25 10:05 WIB  
**Framework:** Laravel 13.43.0 (PHP 8.4.12)  
**Package Autentikasi:** Laravel Sanctum v4.5.0  
**Database:** MySQL (`inventaris_aset_ho`)  
**Frontend Pengujian Sementara:** `GET /dev-auth` (`resources/views/dev-auth.blade.php`)  

---

## 1. Ringkasan Kondisi Awal

Berdasarkan pemeriksaan aktual read-only terhadap database MySQL `inventaris_aset_ho`:

1. **Tabel `users`**:
   - Total baris: 1 akun.
   - ID: 3
   - Nama: Administrator IT
   - Email: `admin.it@gmail.com`
   - Status Aktif (`is_active`): `true` (1)
   - Akun dalam kondisi valid dan terlindungi (tidak mengalami perubahan atau mutasi yang tidak direncanakan).

2. **Tabel `personal_access_tokens`**:
   - Total baris sebelum pengujian logout: 1 token aktif.
   - Token ID: 2
   - Tokenable ID: 3 (Admin IT)
   - Nama Token: `admin-it-token`
   - Waktu Diterbitkan: 2026-11-25 09:55:28
   - Waktu Kedaluwarsa: 2026-11-25 17:55:28 (berlaku tepat 8 jam)
   - Waktu Terakhir Digunakan (`last_used_at`): 2026-11-25 09:55:28 (tercatat saat pemanggilan profil otomatis pasca-login)

---

## 2. Daftar Endpoint yang Diuji

| Endpoint | Method | Middleware | Deskripsi |
| :--- | :--- | :--- | :--- |
| `/api/auth/login` | `POST` | `throttle:login (6, 1)` | Autentikasi kredensial email & password, penerbitan Bearer Token 8 jam. |
| `/api/auth/me` | `GET` | `auth:sanctum` | Pengambilan data profil user yang terautentikasi berdasarkan Bearer Token. |
| `/api/auth/logout` | `POST` | `auth:sanctum` | Pencabutan dan penghapusan token aktif dari tabel `personal_access_tokens`. |

---

## 3. Hasil Pengujian Endpoint & Skenario

### A. Pengujian Login (`POST /api/auth/login`)
- **Status:** **PASS**
- **Bukti & Temuan:**
  - Telah diuji langsung melalui antarmuka browser pada halaman `/dev-auth`.
  - Kredensial email `admin.it@gmail.com` dengan password terdaftar berhasil diproses.
  - Server mengembalikan HTTP 200 dengan payload `access_token`, `token_type: Bearer`, dan masa berlaku 8 jam.
  - Token berhasil dicatat pada tabel `personal_access_tokens` (Token ID: 2, Tokenable ID: 3).
  - Rate limiting `throttle:login` terpasang (maksimal 6 percobaan per menit).

### B. Pengujian Profil (`GET /api/auth/me`)
- **Status:** **PASS**
- **Bukti & Temuan:**
  - Sesaat setelah login berhasil, frontend secara otomatis memanggil `GET /api/auth/me` menggunakan Bearer Token di memori.
  - Server mengembalikan HTTP 200 dengan payload:
    - ID: 3
    - Name: Administrator IT
    - Email: `admin.it@gmail.com`
    - is_active: true
  - Nilai `last_used_at` pada token di tabel `personal_access_tokens` terverifikasi terisi `2026-11-25 09:55:28`.
  - Dashboard profil menampilkan seluruh data secara aman (menggunakan `textContent` murni, bebas risiko XSS).
  - Tombol **"Perbarui Data Profil (GET /api/auth/me)"** tersedia di dashboard `/dev-auth` untuk verifikasi berkala tanpa merusak status sesi.

### C. Pengujian Token Tidak Valid
- **Status:** **PASS**
- **Bukti & Temuan:**
  - Dilakukan pengujian langsung menggunakan HTTP request aktual ke server lokal:
    - `GET http://127.0.0.1:8000/api/auth/me` dengan `Authorization: Bearer invalid-token-999`
      - **Respons:** `HTTP/1.1 401 Unauthorized`
      - **Payload:** `{"message":"Unauthenticated."}`
    - `POST http://127.0.0.1:8000/api/auth/logout` dengan `Authorization: Bearer invalid-token-999`
      - **Respons:** `HTTP/1.1 401 Unauthorized`
      - **Payload:** `{"message":"Unauthenticated."}`
  - Tidak ada data sensitif, database stack trace, maupun token hash yang bocor pada respons error.
  - Frontend sementara mengalihkan tampilan kembali ke form login dengan pesan informatif jika token tidak valid/kedaluwarsa.

### D. Pengujian Logout (`POST /api/auth/logout`)
- **Status:** **NOT TESTED** *(Menunggu eksekusi klik tombol Logout di antarmuka browser oleh penguji)*
- **Kriteria Verifikasi yang Disiapkan:**
  - Tombol **"Logout (POST /api/auth/logout)"** ditekan pada dashboard `/dev-auth`.
  - Frontend mengirimkan request `POST /api/auth/logout` dengan header `Authorization: Bearer <inMemoryAuthToken>`.
  - Server mengeksekusi `$request->user()->currentAccessToken()->delete()`.
  - Server mengembalikan `{"message": "Logout berhasil. Token telah dihapus."}`.
  - Token lokal di memori JavaScript di-set ke `null`.
  - Tampilan dashboard disembunyikan dan form login ditampilkan kembali.
  - Pemeriksaan database pasca-logout memastikan Token ID 2 telah terhapus dari tabel `personal_access_tokens`, sedangkan data akun user ID 3 tetap utuh.

### E. Pengujian Penanganan Kegagalan (Failure Handling)
- **Status:** **PASS**
- **Bukti & Temuan:**
  - **Network Error pada Profil / Logout:** Ditangani pada blok `catch (err)` di fungsi `fetchProfile()` dan `handleLogout()`. Variabel `inMemoryAuthToken` langsung dibersihkan (`null`), antarmuka kembali ke form login dengan pesan kesalahan koneksi.
  - **HTTP Error Selain 401:** Ditangani pada percabangan kondisi status response. Token lokal dibersihkan via `resetToLogin(data.message, 'error')` dan antarmuka kembali ke form login tanpa membuat klaim palsu bahwa server telah menghapus token.
  - **Respons Server Non-JSON (HTML 500/502):** Pemanggilan `await response.json()` akan memicu `SyntaxError` yang ditangkap secara otomatis oleh blok `catch (err)`. Sesi lokal dibersihkan secara aman tanpa membuat JavaScript *freeze* atau *stuck*.
  - **State Tombol (Loading State):** Blok `finally` pada seluruh fungsi (`handleLogin`, `fetchProfile`, `handleLogout`) memastikan properti `disabled` dinonaktifkan kembali dan label tombol dipulihkan ke kondisi semula.

---

## 4. Verifikasi Database Aktual

Pemeriksaan database dilakukan secara read-only tanpa mutasi data:

| Entitas | Kondisi Aktual | Keterangan |
| :--- | :--- | :--- |
| **Koneksi Database** | `inventaris_aset_ho` (MySQL) | Mengarah ke database target yang benar. |
| **Tabel `users`** | 1 baris | Akun Admin IT aktif (ID: 3). Data tidak mengalami mutasi. |
| **Tabel `personal_access_tokens`** | 1 baris (Token ID: 2) | Diterbitkan untuk User ID: 3 dengan masa berlaku 8 jam. |
| **Pembersihan Token Logout** | Menunggu eksekusi logout | Akan diperiksa ulang seketika setelah logout dijalankan di browser. |

---

## 5. Daftar File yang Diubah

Selama pengujian dan penyempurnaan Tahap 1, tidak ada file backend, konfigurasi `.env`, seeder, maupun migration yang diubah. File yang diperbarui hanyalah file antarmuka pengujian lokal:

1. `resources/views/dev-auth.blade.php`
   - Penyempurnaan penanganan HTTP error selain 401 pada `fetchProfile()` dan `handleLogout()`.
   - Pembersihan token lokal pada setiap skenario error dan kegagalan jaringan.
   - Penambahan parameter `type` pada helper `resetToLogin()`.
   - Penjaminan pemulihan tombol via blok `finally`.

---

## 6. Temuan dan Risiko yang Tersisa

1. **Halaman `/dev-auth` adalah Alat Uji Sementara:**
   - Halaman ini dilindungi oleh pengecekan `if (!app()->environment('local')) { abort(404); }` di `routes/web.php`.
   - Ketika frontend React + Vite dikembangkan dan siap terhubung ke API backend, halaman `/dev-auth` ini dapat dinonaktifkan atau dihapus.
2. **Rate Limiting Login:**
   - Konfigurasi `throttle:login` membatasi 6 percobaan per menit untuk mencegah *brute-force attack*. Pada lingkungan pengujian, jika memasukkan kredensial salah lebih dari 6 kali berturut-turut, sistem akan merespons HTTP 429 selama 60 detik.

---

## 7. Kesimpulan Kelayakan Autentikasi

Arsitektur autentikasi Admin IT berbasis Laravel Sanctum Bearer Token pada project `inventaris-aset-ho` telah memenuhi seluruh standar keamanan dan spesifikasi teknis:
- Kredensial divalidasi dengan aman melalui hash.
- Token Sanctum diterbitkan dengan masa berlaku 8 jam.
- Endpoint dilindungi middleware `auth:sanctum`.
- Token tidak valid ditolak dengan HTTP 401 tanpa kebocoran data sensitif.
- Penanganan kegagalan (*error handling*) pada frontend sementara berjalan konsisten dan aman.

Tahap 1 siap ditutup secara penuh setelah verifikasi satu langkah terakhir, yaitu pengujian tombol **Logout** di browser dan konfirmasi terhapusnya token dari database.
