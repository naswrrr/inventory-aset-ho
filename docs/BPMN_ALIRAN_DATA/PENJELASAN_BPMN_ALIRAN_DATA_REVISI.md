# Revisi Penjelasan Teknis BPMN 2.0: Sumber Data & Proses Backend Inventaris Aset HO

**Project:** `inventory-aset-ho` (BKL Asset Monitor — PT Banyan Koalindo Lestari)  
**Arsitektur:** React + Vite (`frontend/`) ↔ Laravel REST API (`backend/`) ↔ MySQL (`assets`, `categories`, `locations`, `persons`, `asset_photos`, `asset_histories`, `scan_histories`, `users`, `personal_access_tokens`)  
**Metode Penyusunan:** *Static code inspection* (read-only) terhadap kode sumber aktual terbaru di folder `backend/` dan `frontend/`.

---

## 1. Daftar Output Revisi (Folder `docs/BPMN_ALIRAN_DATA/`)

Seluruh file revisi telah diperbarui agar sesuai dengan kondisi kode proyek terbaru:

1. `01_BPMN_AUTHENTICATION_REVISI.png` — Autentikasi Admin IT (Login, Verifikasi Sesi, dan Logout dengan penanda banner hijau di `/login`).
2. `02_BPMN_DASHBOARD_REVISI.png` — Aliran Data Dashboard (`loadDashboardOverview()` melalui **1x** `GET /api/dashboard` dari `DashboardController@index`).
3. `03_BPMN_MASTER_DATA_REVISI.png` — Pengelolaan Master Data (`categories`, `locations`, `persons`, termasuk *auto-create* lokasi/PIC dari `AssetFormPage.jsx` dan proteksi `409 Conflict`).
4. `04_BPMN_ASSET_MANAGEMENT_REVISI.png` — Navigasi Dashboard → Data Aset, filter terpusat `?condition=`, *auto-code* `GET /api/assets/next-code`, CRUD Aset, dan Pengelolaan Foto Aset.
5. `05_BPMN_PUBLIC_QR_SCAN_REVISI.png` — Scan QR Admin IT (`AdminScanPage.jsx` + `POST /api/scan-histories` ke MySQL) & Scan QR Publik Tanpa Login (`UserScanPage.jsx` → `UserAssetDetailPage.jsx` dengan tombol *Back* di pojok kiri atas).
6. `06_BPMN_ASSET_HISTORY_REVISI.png` — Audit Trail MySQL 100% tanpa `localStorage` (`asset_histories` *append-only*, `scan_histories`, penggabungan di `DashboardController@index`, serta endpoint `/api/assets/{id}/histories`).
7. `PENJELASAN_BPMN_ALIRAN_DATA_REVISI.md` — Dokumen pemetaan sumber data & penjelasan lengkap 6 diagram di atas.

---

## 2. Prioritas Utama: Pemetaan Sumber Data Komponen Dashboard

Pada arsitektur terbaru, **seluruh perhitungan statistik Dashboard sudah dipusatkan di Backend Laravel & Database MySQL** melalui **`DashboardController@index`** (`GET /api/dashboard`). Frontend React di [`DashboardPage.jsx`](file:///c:/Users/riooe/inventory-aset-ho/frontend/src/pages/admin/DashboardPage.jsx) cukup memanggil **1 endpoint** tersebut dan langsung merender data siap pakai (tidak ada lagi loop `per_page=100`, `useMemo` agregasi, atau `localStorage` `bkl_riwayat_scan`).

### Ringkasan Matriks Komponen Dashboard

| No | Komponen Dashboard | Tabel MySQL Sumber Data | Endpoint & HTTP Method | Middleware & Controller Laravel | Query & Pengolahan Backend | Pemetaan & Tampilan Frontend React |
|---|---|---|---|---|---|---|
| 1 | **Total Aset** | MySQL: `assets` (`deleted_at IS NULL`) | `GET /api/dashboard` | `auth:sanctum`, `EnsureAccountIsActive` → `DashboardController@index` | `Asset::query()->selectRaw('status, COUNT(*) as total')->groupBy('status')`, lalu dijumlahkan (`$totalAssets`) | Kartu statistik ke-1 (`cards.total`) |
| 2 | **Kondisi Baik** | MySQL: `assets.status` | `GET /api/dashboard` | `auth:sanctum`, `EnsureAccountIsActive` → `DashboardController@index` | Menjumlahkan grup `Asset::CONDITION_GROUPS['Baik']` (`'baik'`, `'disimpan'`) | Kartu statistik ke-2 (`cards.baik`) |
| 3 | **Perlu Perawatan** | MySQL: `assets.status` | `GET /api/dashboard` | `auth:sanctum`, `EnsureAccountIsActive` → `DashboardController@index` | Menjumlahkan grup `Asset::CONDITION_GROUPS['Perlu Perawatan']` (`'maintenance'`, `'rusak_ringan'`) | Kartu statistik ke-3 (`cards.perlu_perawatan`) |
| 4 | **Rusak** | MySQL: `assets.status` | `GET /api/dashboard` | `auth:sanctum`, `EnsureAccountIsActive` → `DashboardController@index` | Menjumlahkan grup `Asset::CONDITION_GROUPS['Rusak']` (`'rusak_berat'`) | Kartu statistik ke-4 (`cards.rusak`) |
| 5 | **Grafik Ringkasan Aset per Bulan** | MySQL: `assets.created_at` *(bukan `procurement_date`)* | `GET /api/dashboard` | `auth:sanctum`, `EnsureAccountIsActive` → `DashboardController@index` | `DATE_FORMAT(created_at, '%Y-%m') as month_key, COUNT(*) ... GROUP BY month_key` untuk 6 bulan terakhir | SVG Bar Chart 6 batang (`dashboard.monthly_summary`) |
| 6 | **Grafik Kondisi Fisik Aset** | MySQL: `assets.status` | `GET /api/dashboard` | `auth:sanctum`, `EnsureAccountIsActive` → `DashboardController@index` | Persentase (`pctBaik`, `pctPerawatan`, `pctRusak`) dihitung langsung di PHP dari `$totalAssets` | SVG Donut Chart (`dashboard.donut.total`, `donut.items`) + 3 tombol legenda interaktif |
| 7 | **Daftar Aset: Kondisi Baik** *(dinamis sesuai `selectedCondition`)* | MySQL: `assets`, `locations`, `asset_photos` | `GET /api/dashboard` | `auth:sanctum`, `EnsureAccountIsActive` → `DashboardController@index` | 3x query `LIMIT 5` per kelompok `Asset::CONDITION_GROUPS` (`with('location', 'photos')`) | Tabel maks 5 baris dari `assets_by_condition[selectedCondition]` + link `"Lihat semua →"` ke `/admin/assets?kondisi=...` |
| 8 | **Aktivitas Terbaru & Riwayat Scan** | **100% MySQL:** `asset_histories` **+** `scan_histories` **+** `users` **+** `assets` | `GET /api/dashboard` | `auth:sanctum`, `EnsureAccountIsActive` → `DashboardController@index` | Mengambil 5 `AssetHistory` terbaru + 5 `ScanHistory` terbaru, urut `timestamp DESC`, ambil 5 teratas (`recent_activities`), serta 10 `scan_histories` terbaru | Daftar maks 5 aktivitas terbaru + tombol `"Lihat detail"` (`detail_line`, `asset_name`, `user_name`) |

> [!IMPORTANT]
> **Fakta Kunci Arsitektur Dashboard Terbaru:**  
> Aturan pengelompokan 5 status aset (`baik`, `disimpan`, `maintenance`, `rusak_ringan`, `rusak_berat`) menjadi 3 kondisi UI (`Baik`, `Perlu Perawatan`, `Rusak`) kini memiliki **satu sumber terpusat** di `Asset::CONDITION_GROUPS` pada model [`Asset.php`](file:///c:/Users/riooe/inventory-aset-ho/backend/app/Models/Asset.php#L22-L26) yang dipakai bersama oleh `DashboardController` dan `AssetController`.

---

## 3. Penelusuran Khusus Fungsi `loadDashboardOverview()`

Implementasi `loadDashboardOverview()` di [`DashboardPage.jsx`](file:///c:/Users/riooe/inventory-aset-ho/frontend/src/pages/admin/DashboardPage.jsx) berjalan saat halaman `/admin` dimuat (`useEffect`) atau tombol **"Muat Ulang"** diklik:

1. React menyalakan `isLoading = true` dan `loadError = ''`, lalu memanggil **1x** `assetService.getDashboard()` → `GET /api/dashboard` (header `Authorization: Bearer <token>` otomatis disisipkan oleh interceptor [`api.js`](file:///c:/Users/riooe/inventory-aset-ho/frontend/src/services/api.js)).
2. Backend Laravel menjalankan middleware `auth:sanctum` (cek `personal_access_tokens`) dan `EnsureAccountIsActive` (cek `users.is_active === true`).
3. [`DashboardController@index`](file:///c:/Users/riooe/inventory-aset-ho/backend/app/Http/Controllers/Api/DashboardController.php) menjalankan query MySQL berikut secara berurutan:
   - **Agregasi Status:** `Asset::query()->selectRaw('status, COUNT(*) as total')->groupBy('status')->pluck('total', 'status')`, lalu dipetakan menurut `Asset::CONDITION_GROUPS` menjadi `cards` dan `donut` (beserta persentase bulat).
   - **Agregasi Bulanan 6 Bulan:** `DATE_FORMAT(created_at, '%Y-%m')` (`strftime` pada SQLite) dengan `where('created_at', '>=', $startMonth)->groupBy('month_key')` untuk menyusun array `monthly_summary` 6 bulan terakhir.
   - **Daftar 5 Aset per Kondisi:** Untuk setiap kunci pada `Asset::CONDITION_GROUPS`, mengambil maksimal 5 aset terbaru (`orderByDesc('id')->limit(5)`) lengkap dengan `location_name` dan `primary_photo_url`.
   - **Riwayat Scan & Aktivitas Terbaru:** Mengambil maksimal 10 entri `ScanHistory` terbaru dari tabel `scan_histories`, lalu menggabungkan 5 `AssetHistory` terbaru dengan 5 `ScanHistory` terbaru, diurutkan menurun berdasarkan waktu (`usort` DESC), dan dipotong 5 entri teratas ke `recent_activities`.
4. Backend mengembalikan JSON terstruktur `{ success, message, data: { cards, donut, monthly_summary, assets_by_condition, recent_activities, scan_histories } }` tanpa mengirim seluruh daftar aset.
5. Frontend menyimpan hasil langsung via `setDashboard(...)` dan `setSelectedActivityId(...)`. Klik pada irisan donat atau item legenda hanya mengganti state lokal `selectedCondition` untuk membaca kunci dari `dashboard.assets_by_condition[selectedCondition]` tanpa memanggil API ulang.

---

## 4. Alur Navigasi & Perubahan di Modul Lain

### A. Autentikasi Admin (`01_BPMN_AUTHENTICATION_REVISI.png`)
- **Login (`/login` — [`LoginPage.jsx`](file:///c:/Users/riooe/inventory-aset-ho/frontend/src/pages/LoginPage.jsx)):** Mengirim `POST /api/auth/login` (`throttle:5,1` + `LoginRequest` → `AuthController@login`), menyimpan token 8 jam (`saveStoredToken`), dan memverifikasi sesi via `GET /api/auth/me`. Pada halaman login juga tersedia tombol **"Scan QR Code"** untuk jalur user publik tanpa login (`/scan`).
- **Logout ([`AdminLayout.jsx`](file:///c:/Users/riooe/inventory-aset-ho/frontend/src/layouts/AdminLayout.jsx) & [`LogoutModal.jsx`](file:///c:/Users/riooe/inventory-aset-ho/frontend/src/components/LogoutModal.jsx)):** Ketika admin menekan **"Ya, Keluar"** pada modal konfirmasi, React menandai flag sementara `sessionStorage.setItem('bkl_logged_out', '1')` sebelum `await logout()` agar tidak tertimpa oleh *redirect* [`ProtectedRoute.jsx`](file:///c:/Users/riooe/inventory-aset-ho/frontend/src/components/ProtectedRoute.jsx), mencabut token via `POST /api/auth/logout`, membersihkan token lokal, lalu menampilkan banner hijau `"Kamu berhasil keluar. Sesi login sudah dihapus."` (dengan tombol tutup `X`) di halaman `/login`.

### B. Dashboard → Data Aset (`04_BPMN_ASSET_MANAGEMENT_REVISI.png`)
- **Daftar Aset (`/admin/assets` — [`AssetsPage.jsx`](file:///c:/Users/riooe/inventory-aset-ho/frontend/src/pages/admin/AssetsPage.jsx)):**
  - Menggunakan **1x** panggilan `GET /api/assets` dengan paginasi `per_page=10` (`AssetController@index`), serta dropdown kategori (`GET /api/categories?all=true`).
  - **Filter Kondisi Terpusat:** Saat admin memilih filter `Baik`, `Perlu Perawatan`, atau `Rusak` (atau datang dari link *"Lihat semua →"* `/admin/assets?kondisi=...`), frontend cukup mengirim `?condition=...`. Backend menggunakan `Asset::statusesForCondition()` (`Asset::CONDITION_GROUPS`) untuk memfilter `whereIn('status', ...)` dan menghitung paginasi langsung di MySQL (termasuk saat *Export Excel CSV* maupun *Export PDF* `jsPDF`).
- **Tambah & Edit Aset (`AssetFormPage.jsx`):**
  - Saat mode **Tambah Aset**, frontend memanggil **`GET /api/assets/next-code`** (`AssetController@nextCode`) yang mengecek seluruh kode di tabel `assets` termasuk data *soft delete* (`Asset::withTrashed()`) untuk mengusulkan kode berikutnya (default `AST-00001`, 5 digit), tanpa menarik 100 baris aset lagi.
  - Lokasi (`location_name`) dan Pengguna/PIC (`person_name`) diketik bebas dengan saran `<datalist>` dari `GET /api/locations?all=true` dan `GET /api/persons?all=true`. Jika belum ada, frontend otomatis membuat data masternya via `POST /api/locations` / `POST /api/persons` sebelum menyimpan aset (`POST /api/assets` / `PUT /api/assets/{id}`).
  - Multi-foto diunggah ke `POST /api/assets/{id}/photos` (`AssetPhotoController@store`), sedangkan detail, galeri foto (*set primary*, hapus foto), cetak label QR, dan **download PNG QR** (`downloadQrPngFromSvg`) tersedia di [`AssetDetailPage.jsx`](file:///c:/Users/riooe/inventory-aset-ho/frontend/src/pages/admin/AssetDetailPage.jsx).

### C. Dashboard → Scan QR Admin & Scan QR Publik (`05_BPMN_PUBLIC_QR_SCAN_REVISI.png`)
Terdapat **dua jalur Scan QR yang berbeda**:

1. **Scan QR Admin IT (`/admin/scan` — [`AdminScanPage.jsx`](file:///c:/Users/riooe/inventory-aset-ho/frontend/src/pages/admin/AdminScanPage.jsx)):**
   - Memiliki 2 tab: **Kamera Scan** dan **Kumpulan QR Code Aset** (daftar QR seluruh aset untuk dicetak/diunduh).
   - Kamera (`Html5Qrcode`) membaca QR → `extractQrToken()` mengambil UUID → memanggil `GET /api/public/scan/{qr_token}` → jika ditemukan, lanjut `GET /api/assets?search={asset_code}` → **kemudian memanggil `POST /api/scan-histories` (`ScanHistoryController@store`)** untuk mencatat hasil scan ke tabel **MySQL `scan_histories`** dan memuat ulang tabel **Riwayat Scan Terbaru** dari `GET /api/dashboard` (tidak lagi memakai `localStorage`).
   - Pada panel ditemukan tersedia tombol: `Lihat Detail`, `Edit Aset`, `Cetak QR`, `Download`, dan **`Scan Aset Lainnya`**.
   - Pada panel tidak ditemukan hanya tampil kode terbaca, waktu scan, dan tombol **`Scan Lagi`** (tombol *"Cari Manual"* sudah dihapus dan scan gagal tidak dicatat ke database).
2. **Scan QR Publik Tanpa Login (`/scan` & `/scan/:qrToken` — [`UserScanPage.jsx`](file:///c:/Users/riooe/inventory-aset-ho/frontend/src/pages/UserScanPage.jsx) → [`UserAssetDetailPage.jsx`](file:///c:/Users/riooe/inventory-aset-ho/frontend/src/pages/UserAssetDetailPage.jsx)):**
   - Tidak membutuhkan token login. Baik `/scan` maupun `/scan/:qrToken` kini memiliki **tombol panah kembali (*Back*) di pojok kiri atas** (`/scan` kembali ke `/login`; `/scan/:qrToken` kembali ke `/scan`).
   - Memanggil `GET /api/public/scan/{qr_token}` (`PublicAssetScanController@show`, `throttle:60,1`, validasi UUID v4, menolak data *soft-deleted* dengan `404`).
   - `PublicAssetScanResource` menyaring `public_specifications` dengan **allowlist ketat** (`ALLOWED_SPECIFICATION_KEYS`), menyembunyikan data sensitif (`price`, `procurement_date`, `notes`, `qr_token`, `nip`, `email`, `phone`), dan tidak mencatat ke tabel `scan_histories`.

---

## 5. Penjelasan Hubungan Antarmodul & Status Implementasi

### Hubungan Navigasi Antarmodul
- **01 Authentication** → Login berhasil (`200 OK`) → **02 Dashboard (`/admin`)**; atau tombol *"Scan QR Code"* → **05 Public QR Scan (`/scan`)**.
- **02 Dashboard** → Klik menu *Data Aset* / *"Lihat semua →"* → **04 Asset Management (`/admin/assets`)**.
- **02 Dashboard** → Klik menu *Scan QR* → **05 QR Scan (`/admin/scan`)**.
- **02 Dashboard** → Klik aset pada *Daftar Aset* atau detail aktivitas → **04 Asset Management (`/admin/assets/:id`)**.
- **03 Master Data** ↔ Menyuplai referensi `categories`, `locations`, dan `persons` ke **04 Asset Management** (termasuk *auto-create* lokasi & PIC).
- **04 Asset Management & 05 Admin Scan** → Menulis log ke **06 Asset & Scan History (`asset_histories` & `scan_histories`)**, yang digabung oleh `DashboardController@index` untuk **02 Dashboard**.

### Status Fakta Kode yang Masih Berlaku
- **Endpoint `GET /api/assets/{id}/histories` (`AssetController@histories`):** Sudah tersedia di backend dan di [`assetService.js`](file:///c:/Users/riooe/inventory-aset-ho/frontend/src/services/assetService.js), namun **belum dipanggil** oleh `AssetDetailPage.jsx`.
- **Master Data PIC (`persons`):** Backend `PersonController` memiliki CRUD penuh, sedangkan di UI khusus admin baru ada `CategoriesPage.jsx` dan `LocationsPage.jsx` (`PersonsPage` terpisah belum dibuat karena input PIC langsung dilakukan di `AssetFormPage.jsx` via `personService.getAllOptions()` dan `createPerson()`).
- **Formatting Tampilan & Export di Frontend:** Format Rupiah (`formatRupiah`), format tanggal Indonesia (`formatTanggalIndonesia`), penggabungan teks merek/spesifikasi, pemetaan warna badge (`ConditionBadge.jsx`), serta generator unduhan Excel (CSV) dan PDF (`jsPDF`) di `AssetsPage.jsx` tetap dikerjakan di frontend.

---

## 6. Jawaban Langsung atas 12 Pertanyaan Utama

1. **Total aset di Dashboard didapat dari mana?** Dihitung langsung di MySQL pada tabel `assets` (`deleted_at IS NULL`) menggunakan `SELECT status, COUNT(*) ... GROUP BY status` di [`DashboardController@index`](file:///c:/Users/riooe/inventory-aset-ho/backend/app/Http/Controllers/Api/DashboardController.php), lalu dikirim sebagai `data.cards.total` via `GET /api/dashboard`.
2. **Bagaimana sistem menghitung kondisi baik?** Backend menjumlahkan hasil `COUNT(*)` untuk status dalam `Asset::CONDITION_GROUPS['Baik']` (`'baik'` dan `'disimpan'`).
3. **Bagaimana sistem menghitung aset yang perlu perawatan?** Backend menjumlahkan hasil `COUNT(*)` untuk status dalam `Asset::CONDITION_GROUPS['Perlu Perawatan']` (`'maintenance'` dan `'rusak_ringan'`).
4. **Bagaimana sistem menghitung aset rusak?** Backend menjumlahkan hasil `COUNT(*)` untuk status dalam `Asset::CONDITION_GROUPS['Rusak']` (`'rusak_berat'`).
5. **Grafik bulanan menggunakan tanggal apa?** Menggunakan kolom **`assets.created_at`** (tanggal pendaftaran aset di sistem, **bukan** `procurement_date`), dikelompokkan 6 bulan terakhir di MySQL oleh `DashboardController@index` (`DATE_FORMAT(created_at, '%Y-%m')` + `GROUP BY`).
6. **Tabel database mana yang menjadi sumber data?** Seluruhnya dari MySQL: `assets`, `categories`, `locations`, `persons`, `asset_photos`, `asset_histories`, `scan_histories`, `users`, dan `personal_access_tokens` (**tidak lagi** memakai `localStorage` untuk riwayat scan).
7. **Controller Laravel mana yang mengambil data?** `DashboardController@index` untuk Dashboard; `AssetController` (`@index`, `@nextCode`, `@store`, `@show`, `@update`, `@destroy`, `@histories`) untuk Data Aset; `ScanHistoryController@store` untuk menyimpan riwayat scan QR Admin; `PublicAssetScanController@show` untuk scan QR publik.
8. **Endpoint apa yang dipanggil React?** Di Dashboard: **1x** `GET /api/dashboard`. Di Data Aset: `GET /api/assets?condition=...` & `GET /api/categories?all=true`, serta `GET /api/assets/next-code` saat tambah aset. Di Scan QR Admin: `GET /api/public/scan/{qr_token}`, `GET /api/assets?search={asset_code}`, `POST /api/scan-histories`, dan `GET /api/dashboard`.
9. **Apakah penghitungan dilakukan di Laravel, MySQL, atau React?** Agregasi jumlah per status (`COUNT`/`GROUP BY`), rekap 6 bulan (`GROUP BY`), filter kondisi (`Asset::statusesForCondition`), usulan kode berikutnya (`nextCode`), dan penggabungan aktivitas terbaru seluruhnya dilakukan di **MySQL & Backend Laravel**. React hanya merender hasil jadi dari JSON.
10. **Apa yang terjadi ketika membuka Data Aset?** `AssetsPage.jsx` memanggil `GET /api/categories?all=true` dan `GET /api/assets?page=1&per_page=10` (plus `?condition=` bila filter kondisi aktif) langsung ke `AssetController@index` dengan paginasi dari MySQL.
11. **Apa yang terjadi ketika melakukan Scan QR?** Kamera `Html5Qrcode` membaca QR → `extractQrToken()` mengambil UUID → memanggil `GET /api/public/scan/{qr_token}`. Pada jalur Admin (`/admin/scan`), jika ditemukan React lanjut memanggil `GET /api/assets?search={asset_code}` lalu `POST /api/scan-histories` untuk menyimpan ke tabel MySQL `scan_histories`. Pada jalur Publik (`/scan`), React hanya merender data terbatas sesuai allowlist tanpa menyimpan riwayat.
12. **Bagaimana data dari database akhirnya ditampilkan di halaman aplikasi?** MySQL diquery oleh Eloquent/SQL di Controller Laravel → diformat menjadi JSON terstruktur (`DashboardController`, `AssetResource`, `PublicAssetScanResource`) → diterima Axios (`api.js`) → disimpan di React state → dirender ke kartu, grafik SVG, tabel, dan detail JSX.
