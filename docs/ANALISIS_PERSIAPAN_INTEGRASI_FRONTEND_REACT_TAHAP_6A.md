# ANALISIS DAN PERSIAPAN INTEGRASI FRONTEND REACT DENGAN BACKEND LARAVEL (TAHAP 6A)
**DOKUMEN ANALISIS TEKNIS DAN PERSIAPAN INTEGRASI ARSITEKTUR**

**Project:** Sistem Informasi Inventaris Aset Head Office (`inventaris-aset-ho`)  
**Lokasi Root Project:** `C:\laragon\www\inventaris-aset-ho`  
**Tanggal Pelaksanaan:** 27 November 2026  
**Status Evaluasi:** **SELESAI (Analisis READ-ONLY)**  
**Target Pengguna Dokumen:** Tim Pengembang Frontend React, Fullstack Developer, dan System Architect  

---

## 1. Informasi Teknologi Frontend

Berdasarkan pemeriksaan langsung terhadap berkas konfigurasi root project (`package.json`, `vite.config.js`, dan direktori `resources/`):

| Komponen Teknologi | Kondisi Aktual di Repository Saat Ini | Status Kesiapan | Catatan Teknis & Kebutuhan |
|---|---|:---:|---|
| **Library UI Utama** | **Belum Terpasang** (Tidak ada `react` atau `react-dom` pada `package.json`) | `[BELUM TERSEDIA]` | Wajib diinstalasi: `react: ^18.x` atau `^19.x` beserta `react-dom` dan `@vitejs/plugin-react`. |
| **Build Tool & Bundler** | Vite versi **^8.0.0** terpasang pada `devDependencies` | `[SIAP (Konfigurasi Dasar)]` | Terdaftar di `package.json`, namun `vite.config.js` saat ini baru mengonfigurasi `laravel-vite-plugin` dan `@tailwindcss/vite` tanpa plugin React. |
| **Framework Styling** | Tailwind CSS versi **^4.0.0** (`@tailwindcss/vite`) | `[SIAP]` | Berkas `resources/css/app.css` telah mengimpor `@import "tailwindcss";`. |
| **Client-Side Routing** | **Belum Terpasang** | `[BELUM TERSEDIA]` | Memerlukan instalasi `react-router-dom` (versi ^6.x atau ^7.x) untuk SPA routing. |
| **State Management** | **Belum Terpasang** | `[BELUM TERSEDIA]` | Direkomendasikan menggunakan **Zustand** (ringan dan efisien) atau React Context terpusat untuk state autentikasi Admin IT. |
| **HTTP Client Library** | **Belum Terpasang** | `[BELUM TERSEDIA]` | Memerlukan instalasi **Axios** (atau Fetch API wrapper terpusat) dengan interceptor request/response otomatis. |
| **Komponen Icons** | **Belum Terpasang** | `[BELUM TERSEDIA]` | Direkomendasikan `lucide-react` untuk ikon antarmuka modern yang konsisten. |
| **Generator QR Code** | **Belum Terpasang** | `[BELUM TERSEDIA]` | Memerlukan `qrcode.react` untuk merender kode QR fisik pada halaman detail aset Admin IT. |

---

## 2. Struktur Folder Frontend

### A. Kondisi Aktual Struktur di Repository
Saat ini direktori frontend masih berada pada tahap inisialisasi awal bawaan *scaffolding* Laravel:
```text
resources/
├── css/
│   └── app.css             (339 bytes - Tailwind CSS v4 import)
├── js/
│   └── app.js              (3 bytes - Berkas stub kosong)
└── views/
    ├── dev-auth.blade.php  (Halaman pengujian login dev Blade Tahap 1)
    └── welcome.blade.php   (Halaman pembuka default Laravel)
```

### B. Desain Struktur Folder Modular yang Direkomendasikan (Target Arsitektur)
Untuk mengintegrasikan 29 endpoint backend secara terstruktur, disarankan menyusun folder `resources/js/` (atau direktori SPA terpisah) dengan pola arsitektur modular berikut:

```text
resources/js/
├── api/                        # HTTP Client & API Service Layer
│   ├── axiosClient.js          # Instance Axios terkonfigurasi (Base URL, Interceptors)
│   ├── authService.js          # API /api/auth/login, me, logout
│   ├── categoryService.js      # API /api/categories
│   ├── locationService.js      # API /api/locations
│   ├── personService.js        # API /api/persons
│   ├── assetService.js         # API /api/assets (CRUD, histories)
│   ├── photoService.js         # API /api/assets/{id}/photos
│   └── publicScanService.js    # API /api/public/scan/{qr_token}
├── components/                 # Reusable UI Components
│   ├── common/                 # Button, Input, Modal, Toast, Badge, Pagination
│   ├── layout/                 # AdminLayout, Navbar, Sidebar, Footer, PublicLayout
│   ├── feedback/               # LoadingSpinner, ErrorAlert, EmptyState
│   └── photo/                  # PhotoUploader, PhotoPreviewModal, PhotoCard
├── contexts/ / stores/         # State Management (AuthContext / useAuthStore)
│   └── useAuthStore.js         # State user, token, isAuthenticated, login, logout
├── hooks/                      # Custom React Hooks
│   ├── useDebounce.js          # Debounce pencarian teks input
│   └── useToast.js             # Notifikasi toast global
├── pages/                      # Page Components
│   ├── auth/
│   │   └── LoginPage.jsx       # Form Login Admin IT
│   ├── dashboard/
│   │   └── DashboardPage.jsx   # Ringkasan statistik inventaris
│   ├── categories/
│   │   └── CategoryListPage.jsx# CRUD Master Data Kategori
│   ├── locations/
│   │   └── LocationListPage.jsx# CRUD Master Data Lokasi
│   ├── persons/
│   │   └── PersonListPage.jsx  # CRUD Master Data PIC
│   ├── assets/
│   │   ├── AssetListPage.jsx   # Daftar Aset (Filter, Search, Table)
│   │   ├── AssetCreatePage.jsx # Form Tambah Aset
│   │   ├── AssetDetailPage.jsx # Detail Aset, Galeri Foto, Modal Cetak QR
│   │   └── AssetEditPage.jsx   # Form Edit Aset
│   └── public/
│       └── PublicScanPage.jsx  # Tampilan Informasi Scan QR Bebas Login
├── router/
│   ├── AppRouter.jsx           # Konfigurasi Route react-router-dom
│   └── ProtectedRoute.jsx      # Guard Halaman Admin IT (Cek Token & Status)
├── utils/                      # Helper Functions
│   ├── formatters.js           # Format Tanggal (ID), Status Label, Currency
│   └── constants.js            # Enum Status, Allowlist Keys
├── App.jsx                     # Root Component
└── main.jsx / app.jsx          # Entry Point React DOM
```

---

## 3. Kondisi Aktual Halaman dan Komponen Frontend

Pemeriksaan komprehensif membuktikan bahwa **seluruh halaman antarmuka React belum tersedia** di repositori. Matriks evaluasi kesiapan halaman adalah sebagai berikut:

| Halaman / Komponen | Status Aktual | Kebutuhan Fungsional & Endpoint Backend |
|---|:---:|---|
| **Halaman Login Admin IT** | `[BELUM TERSEDIA]` | Form email/password, proteksi rate-limit (HTTP 429), penanganan error HTTP 401/403, simpan token. Target: `POST /api/auth/login`. |
| **Halaman Dashboard** | `[BELUM TERSEDIA]` | Ringkasan statistik (Total aset, aset per status, pintasan master). Konsumsi data dari endpoint index teragregasi. |
| **Master Kategori Aset** | `[BELUM TERSEDIA]` | Tabel data, modal tambah/edit, modal konfirmasi hapus (tangani HTTP 409 Conflict jika berelasi). Target: `/api/categories`. |
| **Master Lokasi Aset** | `[BELUM TERSEDIA]` | Tabel data lokasi & gedung/lantai, modal CRUD, tangani HTTP 409. Target: `/api/locations`. |
| **Master PIC Karyawan** | `[BELUM TERSEDIA]` | Tabel data personil (NIP, Nama, Divisi, Kontak, Status Aktif), modal CRUD, tangani HTTP 409. Target: `/api/persons`. |
| **Daftar Aset (Asset List)** | `[BELUM TERSEDIA]` | Filter multi-parameter (Search, Kategori, Lokasi, PIC, Status), paginasi terkendali (maks 100), tabel data aset. Target: `GET /api/assets`. |
| **Detail Aset (Asset Detail)** | `[BELUM TERSEDIA]` | Tampilan spesifikasi lengkap, penanggung jawab, riwayat mutasi (5 teranyar), galeri foto, tombol soft delete, modal cetak QR. Target: `GET /api/assets/{id}`. |
| **Tambah Aset (Asset Create)**| `[BELUM TERSEDIA]` | Formulir pendaftaran: dropdown kategori/lokasi/PIC (via `all=true`), enum status, tanggal pengadaan, dynamic JSON specifications. Target: `POST /api/assets`. |
| **Ubah Aset (Asset Edit)** | `[BELUM TERSEDIA]` | Form edit aset dengan deteksi mutasi riwayat otomatis di backend. Target: `PUT/PATCH /api/assets/{id}`. |
| **Pengelolaan Foto Aset** | `[BELUM TERSEDIA]` | Komponen galeri foto aset, uploader `multipart/form-data` (maks 5MB), preview foto, tombol hapus foto, tombol set foto utama. Target: `/api/assets/{id}/photos`. |
| **Halaman Public Scan QR** | `[BELUM TERSEDIA]` | Halaman publik bebas login (`/scan/:qrToken`), pemanggilan `GET /api/public/scan/{qr_token}`, tampilan allowlist aman, error state 404 jika token salah/dihapus. |
| **Layout & Navigasi Admin** | `[BELUM TERSEDIA]` | Sidebar menu navigasi, Header navbar dengan nama Admin IT aktif dan tombol Logout (`POST /api/auth/logout`). |
| **Feedback UI (Loading/Empty)**| `[BELUM TERSEDIA]` | Skeleton loader, spinner, alert validasi HTTP 422, dan komponen empty state saat data kosong. |

---

## 4. Pemetaan Integrasi 29 Endpoint REST API Backend

Seluruh 29 endpoint backend Laravel aktual dipetakan terhadap halaman dan komponen frontend React yang akan mengonsumsinya:

### A. Modul Autentikasi (3 Endpoint)
| Method | URL Endpoint | Fungsi Backend | Halaman / Komponen Pengguna | Format Request | Format Response | Token? | Penanganan Error |
|:---:|---|---|---|---|---|:---:|---|
| `POST` | `/api/auth/login` | Login Admin IT & token 8 jam | `LoginPage.jsx` | `{ email, password }` | `{ message, access_token, user }` | Tidak | 401 (Kredensial salah), 403 (Nonaktif), 422 (Validasi), 429 (Rate limit) |
| `GET` | `/api/auth/me` | Profil Admin IT aktif | `AdminLayout.jsx`, App init | *None* | `{ user: { id, name, email, ... } }` | **Ya** | 401 (Token kedaluwarsa -> redirect login), 403 (Akun dinonaktifkan) |
| `POST` | `/api/auth/logout` | Revokasi token aktif | `Navbar.jsx` (Tombol Logout) | *None* | `{ message: "Logout berhasil." }` | **Ya** | Hapus token lokal terlepas dari respons backend |

### B. Modul Master Data Kategori (5 Endpoint)
| Method | URL Endpoint | Fungsi Backend | Halaman / Komponen Pengguna | Format Request | Format Response | Token? | Penanganan Error |
|:---:|---|---|---|---|---|:---:|---|
| `GET` | `/api/categories` | List Kategori (Paginasi/All) | `CategoryListPage.jsx`, Dropdown Form | Query: `?search=`, `?all=true` | `{ success, data, meta }` | **Ya** | 401 (Unauthorized) |
| `POST` | `/api/categories` | Tambah Kategori Baru | Modal Tambah Kategori | `{ code, name, description }` | `{ success, message, data }` | **Ya** | 422 (Kode duplikat / nama kosong) |
| `GET` | `/api/categories/{id}` | Detail Kategori | Modal Detail / View | URL param: `id` | `{ success, data }` | **Ya** | 404 (Not Found) |
| `PUT/PATCH`| `/api/categories/{id}` | Perbarui Kategori | Modal Edit Kategori | `{ code, name, description }` | `{ success, message, data }` | **Ya** | 422 (Validasi unik ignore id) |
| `DELETE` | `/api/categories/{id}` | Hapus Kategori | Tombol Hapus Baris | URL param: `id` | `{ success, message }` | **Ya** | **409 Conflict** (Tampilkan modal peringatan: Kategori masih digunakan X aset) |

### C. Modul Master Data Lokasi (5 Endpoint)
| Method | URL Endpoint | Fungsi Backend | Halaman / Komponen Pengguna | Format Request | Format Response | Token? | Penanganan Error |
|:---:|---|---|---|---|---|:---:|---|
| `GET` | `/api/locations` | List Lokasi (Paginasi/All) | `LocationListPage.jsx`, Dropdown Form | Query: `?search=`, `?all=true` | `{ success, data, meta }` | **Ya** | 401 (Unauthorized) |
| `POST` | `/api/locations` | Tambah Lokasi Baru | Modal Tambah Lokasi | `{ name, building_floor, description }`| `{ success, message, data }` | **Ya** | 422 (Nama lokasi kosong) |
| `GET` | `/api/locations/{id}` | Detail Lokasi | Modal Detail Lokasi | URL param: `id` | `{ success, data }` | **Ya** | 404 (Not Found) |
| `PUT/PATCH`| `/api/locations/{id}` | Perbarui Lokasi | Modal Edit Lokasi | `{ name, building_floor, description }`| `{ success, message, data }` | **Ya** | 422 (Validasi gagal) |
| `DELETE` | `/api/locations/{id}` | Hapus Lokasi | Tombol Hapus Baris | URL param: `id` | `{ success, message }` | **Ya** | **409 Conflict** (Ditolak karena masih ada aset di lokasi ini) |

### D. Modul Master Data PIC Karyawan (5 Endpoint)
| Method | URL Endpoint | Fungsi Backend | Halaman / Komponen Pengguna | Format Request | Format Response | Token? | Penanganan Error |
|:---:|---|---|---|---|---|:---:|---|
| `GET` | `/api/persons` | List PIC (Paginasi/All) | `PersonListPage.jsx`, Dropdown Form | Query: `?search=`, `?is_active=`, `?all=true` | `{ success, data, meta }` | **Ya** | 401 (Unauthorized) |
| `POST` | `/api/persons` | Tambah Data PIC | Modal Tambah PIC | `{ nip, name, department, email, phone, is_active }` | `{ success, message, data }` | **Ya** | 422 (NIP duplikat / format email salah) |
| `GET` | `/api/persons/{id}` | Detail PIC & asetnya | Modal Detail PIC | URL param: `id` | `{ success, data }` | **Ya** | 404 (Not Found) |
| `PUT/PATCH`| `/api/persons/{id}` | Perbarui Data PIC | Modal Edit PIC | `{ nip, name, department, email, phone, is_active }` | `{ success, message, data }` | **Ya** | 422 (Validasi gagal) |
| `DELETE` | `/api/persons/{id}` | Hapus Data PIC | Tombol Hapus Baris | URL param: `id` | `{ success, message }` | **Ya** | **409 Conflict** (Ditolak karena PIC masih memegang aset; sarankan nonaktifkan PIC) |

### E. Modul Manajemen Aset (6 Endpoint)
| Method | URL Endpoint | Fungsi Backend | Halaman / Komponen Pengguna | Format Request | Format Response | Token? | Penanganan Error |
|:---:|---|---|---|---|---|:---:|---|
| `GET` | `/api/assets` | Daftar Aset Terfilter | `AssetListPage.jsx` | Query: `search, category_id, location_id, person_id, status, per_page` | `{ success, data, meta }` | **Ya** | 401 (Unauthorized) |
| `POST` | `/api/assets` | Daftarkan Aset Baru | `AssetCreatePage.jsx` | Body: `{ asset_code, name, category_id, location_id, person_id, status, specifications, procurement_date, notes }` | `{ success, message, data }` | **Ya** | 422 (Kode unik, tanggal masa depan, foreign key salah) |
| `GET` | `/api/assets/{id}` | Detail Aset & Riwayat | `AssetDetailPage.jsx` | URL param: `id` | `{ success, data }` (memuat `qr_token`, `photos`, 5 histories) | **Ya** | 404 (Aset tidak ditemukan / soft-deleted) |
| `PUT/PATCH`| `/api/assets/{id}` | Update Data Aset | `AssetEditPage.jsx` | Body: Payload perubahan aset | `{ success, message, data }` | **Ya** | 422 (Validasi gagal) |
| `DELETE` | `/api/assets/{id}` | Soft Delete Aset | `AssetDetailPage.jsx` (Hapus) | URL param: `id` | `{ success, message }` | **Ya** | 404 (Not Found) |
| `GET` | `/api/assets/{id}/histories` | Seluruh Riwayat Aset | `AssetDetailPage.jsx` (Tab Riwayat) | URL param: `id`, Query: `?per_page=` | `{ success, data, meta }` | **Ya** | 404 (Not Found) |

### F. Modul Galeri Foto Aset (4 Endpoint)
| Method | URL Endpoint | Fungsi Backend | Halaman / Komponen Pengguna | Format Request | Format Response | Token? | Penanganan Error |
|:---:|---|---|---|---|---|:---:|---|
| `GET` | `/api/assets/{id}/photos` | Ambil Foto Aset | `AssetDetailPage.jsx` (Tab Galeri) | URL param: `id` | `{ success, data }` | **Ya** | 404 (Not Found) |
| `POST` | `/api/assets/{id}/photos` | Unggah Foto Baru | `PhotoUploader.jsx` | `multipart/form-data`: `photo` (file), `caption`, `is_primary` | `{ success, message, data }` | **Ya** | 422 (Ukuran > 5MB, format bukan image) |
| `DELETE` | `/api/assets/{id}/photos/{photoId}` | Hapus Berkas Foto | `PhotoCard.jsx` (Tombol Hapus) | URL params: `id`, `photoId` | `{ success, message }` | **Ya** | 404 (Foto / Aset tidak ditemukan) |
| `PATCH` | `/api/assets/{id}/photos/{photoId}/primary` | Ganti Foto Utama | `PhotoCard.jsx` (Set Utama) | URL params: `id`, `photoId` | `{ success, message, data }` | **Ya** | 404 (Not Found) |

### G. Modul Scan QR Publik (1 Endpoint)
| Method | URL Endpoint | Fungsi Backend | Halaman / Komponen Pengguna | Format Request | Format Response | Token? | Penanganan Error |
|:---:|---|---|---|---|---|:---:|---|
| `GET` | `/api/public/scan/{qr_token}` | Info Publik Hasil Scan | `PublicScanPage.jsx` (Bebas Login) | URL param: `qr_token` (UUID v4) | `{ success, data: { asset_code, name, status, category, location, assigned_to, public_specifications, photos } }` | **TIDAK** | 404 (Aset tidak ada/dihapus/UUID salah), 429 (Rate limit > 60/m) |

---

## 5. Rencana Integrasi Autentikasi dan Keamanan

### A. Kebijakan Single-Role Admin IT
- Sistem **tidak mengenal multi-role**. Seluruh pengguna yang dapat login ke dashboard adalah Administrator IT.
- Frontend **dilarang menambahkan logika pengecekan peran (role-based authorization)** atau mencoba menginjeksi field `role` pada request.

### B. Evaluasi Penyimpanan Token di Browser
- **Penyimpanan Terpilih:** `localStorage` browser dengan key `auth_token_inventaris`.
- **Mitigasi Keamanan:**
  - Token Sanctum berumur terbatas (8 jam).
  - Password pengguna **dilarang disimpan di penyimpanan browser mana pun**.
  - Request logout wajib memanggil endpoint `/api/auth/logout` sebelum menghapus token lokal.
  - Penanganan XSS: hindari penggunaan `dangerouslySetInnerHTML` di seluruh komponen React.

### C. Mekanisme Interseptor HTTP (Axios)
Instance Axios terpusat dikonfigurasi untuk:
1. Menyisipkan header otomatis:
   ```javascript
   config.headers['Authorization'] = `Bearer ${token}`;
   config.headers['Accept'] = 'application/json';
   ```
2. Mengintersepsi respons error:
   - **Status 401 (Unauthorized):** Hapus token dari storage, redirect otomatis ke `/login`.
   - **Status 403 (Forbidden):** Tampilkan pesan error bahwa akun berstatus nonaktif.
   - **Status 429 (Too Many Requests):** Tampilkan notifikasi "Terlalu banyak permintaan, silakan tunggu beberapa saat".

### D. Route Protection di Frontend
Menggunakan komponen `<ProtectedRoute />`:
- Memeriksa keberadaan token di state/localStorage.
- Memanggil `GET /api/auth/me` saat pertama kali aplikasi dimuat untuk memastikan token belum kedaluwarsa di database backend.
- Menegaskan prinsip: **Proteksi rute frontend adalah pengatur kenyamanan antarmuka (UX), sedangkan otentikasi sejati ditegakkan secara absolut oleh middleware backend (`auth:sanctum` & `EnsureAccountIsActive`).**

---

## 6. Rencana Integrasi Master Data (Kategori, Lokasi, PIC)

### A. Komponen Tabel & Modal CRUD Terpadu
Setiap modul Master Data memiliki layout standar:
1. **Header:** Judul, tombol "Tambah Data Baru", dan input pencarian teks (`search`).
2. **Tabel Data:** Kolom kode/NIP, nama, deskripsi/divisi, jumlah aset terkait (`assets_count`), dan kolom aksi (Edit, Hapus).
3. **Paginasi:** Tombol *Previous*, *Next*, dan pemilih batas baris (`per_page` default 10).

### B. Penanganan Khusus Penghapusan Berelasi (HTTP 409 Conflict)
Jika pengguna menekan tombol hapus pada entitas yang memiliki aset (`assets_count > 0`):
- Frontend mengintersepsi status **HTTP 409 Conflict**.
- Menampilkan modal peringatan informatif:  
  *Contoh Kategori:* `"Kategori tidak dapat dihapus karena masih digunakan oleh X aset."`  
  *Contoh PIC:* `"Person tidak dapat dihapus permanen karena masih berelasi dengan X aset. Disarankan menonaktifkan status (is_active = false)."`

### C. Efisiensi Pengisian Dropdown Form Aset
Form Tambah/Edit Aset memerlukan daftar kategori, lokasi, dan PIC. Frontend memanggil endpoint dengan query parameter:
- `GET /api/categories?all=true`
- `GET /api/locations?all=true`
- `GET /api/persons?all=true` (secara otomatis hanya mengambil PIC yang aktif)

---

## 7. Rencana Integrasi Manajemen Aset

### A. Halaman Daftar Aset (`AssetListPage.jsx`)
- **Pencarian Cerdas:** Menggunakan custom hook `useDebounce(searchQuery, 400)` sebelum menembak API backend.
- **Filter Multi-Kriteria:** Menyediakan filter dropdown Kategori, Lokasi, PIC (termasuk opsi `Unassigned`), dan Status Kondisi.
- **Paginasi Aman:** Mematuhi batas aman backend (1 s/d 100 baris per halaman).

### B. Formulir Pendaftaran Aset (`AssetCreatePage.jsx`)
- **Penanganan Spesifikasi Dinamis (`specifications`):**
  Antarmuka menyediakan input key-value dinamis (misal: Processor, RAM, Storage, Brand, Model) yang dikompilasi menjadi objek JSON saat submit.
- **Pencegahan Pengiriman `qr_token`:**
  Field `qr_token` **dihapus dari payload pendaftaran aset**. Token akan dibangkitkan otomatis oleh backend.
- **Validasi Tanggal:** Input HTML `<input type="date" max={today} />` untuk memastikan tanggal pengadaan tidak melebihi hari ini.

### C. Halaman Detail Aset & Jejak Riwayat (`AssetDetailPage.jsx`)
- Menampilkan spesifikasi aset lengkap, penanggung jawab, dan lokasi.
- **Tab Galeri Foto:** Menampilkan foto utama dan galeri lengkap.
- **Tab Riwayat Mutasi:** Menampilkan riwayat kronologis mutasi aset (`action_label`, pelaku Admin IT, perubahan lama/baru, dan timestamp).
- **Modal Cetak Stiker QR Code:**
  Membaca atribut `qr_token` dari respons backend, membentuk URL publik `${FRONTEND_URL}/scan/${asset.qr_token}`, merendernya via `qrcode.react`, dan menyediakan tombol Cetak Label Stiker Aset.

---

## 8. Rencana Integrasi Media Foto Aset

### A. Komponen Pengunggah Foto (`PhotoUploader.jsx`)
- **Validasi Sisi Klien:** Memeriksa format (`image/jpeg`, `image/png`, `image/webp`) dan ukuran berkas (`file.size <= 5 * 1024 * 1024`) sebelum dikirim ke server.
- **Pengiriman Multipart:**
  ```javascript
  const formData = new FormData();
  formData.append('photo', selectedFile);
  if (caption) formData.append('caption', caption);
  if (isPrimary) formData.append('is_primary', '1');

  // Kirim dengan Axios TANPA mendefinisikan Content-Type manual (agar boundary terbuat otomatis)
  await axiosClient.post(`/assets/${assetId}/photos`, formData);
  ```
- **Indikator Progres:** Menampilkan progress bar pengunggahan via callback `onUploadProgress` Axios.

### B. Penanganan Tampilan URL Foto
Frontend mengonsumsi nilai `photo_url` yang dikirimkan backend:
```jsx
<img 
  src={photo.photo_url} 
  alt={photo.caption || 'Foto Aset'} 
  className="w-full h-48 object-cover rounded-lg"
  loading="lazy"
/>
```

---

## 9. Rencana Integrasi Public QR Code Scanner

### A. Alur Pemindaian Kamera Smartphone (Bebas Login)
1. Kamera HP pengunjung memindai stiker fisik QR Code aset.
2. Browser membuka URL frontend: `https://inventaris.perusahaan.co.id/scan/{qr_token}`.
3. Halaman `PublicScanPage.jsx` mendeteksi parameter `:qr_token` dari URL.
4. Memanggil endpoint publik backend: `GET /api/public/scan/{qr_token}` (Bebas token).
5. Frontend menampilkan kartu informasi publik aset.

### B. Kepatuhan Privasi Informasi Publik (Zero Data Leakage)
Frontend hanya merender atribut yang lolos allowlist backend:
- Nama aset, kode aset, status kondisi, kategori, gedung/lantai.
- PIC pemegang (hanya nama dan divisi; NIP/email/telepon tidak tersedia).
- Spesifikasi teknis publik yang lolos allowlist.
- Foto utama dan koleksi foto aset.
- **Tampilan Error 404:** Jika token tidak valid, aset telah di-soft-delete, atau dihapus, tampilkan ilustrasi ramah: *"Informasi aset tidak ditemukan atau QR Code sudah tidak berlaku"*.

---

## 10. Konfigurasi Lingkungan Lokal (Local Environment Setup)

### A. Konfigurasi Port & Host Standar Pengembangan Lokal
- **Backend Laravel:** Berjalan pada `http://localhost:8000` (atau virtual host Laragon `http://inventaris-aset-ho.test`).
- **Frontend Vite React:** Berjalan pada `http://localhost:5173`.

### B. Berkas Konfigurasi Lingkungan Frontend (`.env`)
Saat aplikasi React diinisialisasi, berkas `.env` frontend akan dikonfigurasi sebagai berikut:
```env
# URL Basis API Backend Laravel
VITE_API_BASE_URL=http://localhost:8000/api

# URL Basis Scan QR Publik (Digunakan saat Admin mencetak QR)
VITE_PUBLIC_SCAN_BASE_URL=http://localhost:5173/scan

# Nama Aplikasi
VITE_APP_NAME="Sistem Inventaris Aset HO"
```

### C. Catatan Pengujian Lintas Perangkat (Smartphone Testing)
Untuk menguji pemindaian QR menggunakan kamera smartphone fisik di jaringan Wi-Fi lokal kantor:
- Backend dijalankan dengan bind host IP lokal: `php artisan serve --host=0.0.0.0 --port=8000`.
- Frontend Vite dijalankan dengan: `npm run dev -- --host 0.0.0.0`.
- Nilai `.env` disesuaikan dengan IP jaringan lokal (misal: `http://192.168.1.50:8000/api`).

---

## 11. Daftar Masalah dan Ketidaksesuaian yang Ditemukan

| No | Area / Komponen | Masalah yang Ditemukan | Analisis Risiko & Dampak | Solusi & Rekomendasi Teknis |
|:--:|---|---|---|---|
| **1** | **Inisialisasi Frontend** | Library React dan React DOM belum terpasang di `package.json`. | Frontend belum dapat dijalankan dalam bentuk SPA React. | Jalankan inisialisasi paket React pada tahap pengerjaan berikutnya. |
| **2** | **Konfigurasi Vite** | `vite.config.js` saat ini hanya mengonfigurasi Laravel Vite Plugin untuk Blade, belum mengaktifkan `@vitejs/plugin-react`. | File JSX/React tidak akan ter-compile dengan benar jika langsung dijalankan. | Tambahkan plugin `@vitejs/plugin-react` ke dalam konfigurasi Vite. |
| **3** | **CORS Origin Whitelist** | Backend saat ini merespons origin default Vite (`localhost:5173`). Jika frontend dideploy pada domain berbeda, CORS dapat memblokir request. | Risiko penolakan request oleh browser pada tahap integrasi lanjut. | Pastikan `FRONTEND_URL` backend disinkronkan dengan URL frontend aktual. |
| **4** | **Struktur Respons Validation** | Endpoint Auth login mengembalikan error validasi langsung dari Laravel, sementara Master Data & Aset menggunakan `BaseApiRequest` (`success: false, message, errors`). | Potensi pembacaan error form yang inkonsisten pada antarmuka. | Buat helper ekstraksi error terpusat pada Axios interceptor: `error.response?.data?.errors`. |

---

## 12. Rekomendasi Urutan Pengerjaan Integrasi (Roadmap Tahap Berikutnya)

Integrasi frontend React disarankan dieksekusi secara bertahap dalam 8 tahapan logis:

```
[Tahap 1: Setup React, Vite & Dependencies]
                     │
                     ▼
[Tahap 2: Konfigurasi Axios Interceptor & State Autentikasi]
                     │
                     ▼
[Tahap 3: Pembuatan Halaman Login & Protected Route Guard]
                     │
                     ▼
[Tahap 4: Pembuatan Layout Admin (Sidebar, Navbar, Feedback UI)]
                     │
                     ▼
[Tahap 5: Integrasi Modul Master Data (Kategori, Lokasi, PIC)]
                     │
                     ▼
[Tahap 6: Integrasi Manajemen Aset (List, Filter, Create, Edit, Soft Delete)]
                     │
                     ▼
[Tahap 7: Integrasi Galeri Media Foto & Komponen Upload Multipart]
                     │
                     ▼
[Tahap 8: Integrasi Halaman Public Scan QR & Pengujian End-to-End (E2E)]
```

---

## 13. Kesimpulan Kesiapan

1. **Status Backend:** **100% SIAP DAN STABIL**. Seluruh 29 endpoint, format JSON, aturan validasi, dan autentikasi telah siap menerima panggilan API.
2. **Status Frontend:** **SIAP MEMULAI INISIALISASI DAN INTEGRASI (READY FOR IMPLEMENTATION)**. Analisis arsitektur, pemetaan rute, dan mitigasi keamanan telah selesai dirumuskan secara tuntas dalam dokumen ini tanpa ada pelanggaran terhadap batasan READ-ONLY.
