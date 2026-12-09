# Penjelasan Teknis Diagram BPMN 2.0 & Aliran Data Sistem Inventaris Aset HO

**Project:** `inventaris-aset-ho`  
**Arsitektur:** React + Vite (`frontend/`, port `5173`) ↔ Laravel REST API (`backend/`, port `8000`) ↔ MySQL  
**Mode Penyusunan:** *Read-Only* berdasarkan pemeriksaan kode sumber aktual  

---

## 1. Pendahuluan

Sistem Informasi Inventaris Aset Kantor Operasional (HO) dirancang untuk mengelola siklus hidup aset operasional perusahaan, mulai dari autentikasi Admin IT, pemantauan ringkasan Dashboard, pengelolaan master data referensi, manajemen aset beserta galeri foto, pencatatan riwayat mutasi (*audit trail*), hingga pemindaian QR Code oleh Admin IT maupun pengguna publik.

Dokumen ini mendampingi **6 diagram BPMN 2.0** pada direktori `docs/BPMN_ALIRAN_DATA/` yang memodelkan proses bisnis serta **asal data hingga tampil di antarmuka React**, dengan menempatkan **Backend Laravel** dan **Database MySQL** sebagai pusat pemrosesan utama.

---

## 2. Tujuan Pembuatan BPMN

1. Menjelaskan secara nyata dari mana setiap angka dan daftar pada halaman aplikasi berasal (tabel MySQL atau penyimpanan lokal browser), bagaimana Backend Laravel memprosesnya, dan bagaimana Frontend React mengolah serta menampilkannya.
2. Mendokumentasikan alur internal Backend Laravel (routing, middleware, validasi `FormRequest`, controller, `DB::transaction()`, model Eloquent, dan `JsonResource`) serta operasi baca/tulis Database MySQL.
3. Menjadi acuan teknis formal laporan Kerja Praktik (KP) dengan membedakan secara jujur antara pemrosesan di Backend/MySQL, pemrosesan di Frontend React, penyimpanan `localStorage`, serta fitur yang belum tersedia atau belum terhubung.

---

## 3. Metode Pemeriksaan Implementasi Aktual

Seluruh diagram dan penjelasan disusun melalui penelusuran langsung (*static code inspection*) terhadap kode sumber aktual tanpa memodifikasi kode, konfigurasi, maupun database:

- **Backend Routes & Middleware:** `backend/routes/api.php` (baris 1–85), `backend/app/Http/Middleware/EnsureAccountIsActive.php` (baris 1–28).
- **Backend Controllers:** `AuthController.php`, `CategoryController.php`, `LocationController.php`, `PersonController.php`, `AssetController.php`, `AssetPhotoController.php`, `PublicAssetScanController.php`.
- **Backend Form Requests & Resources:** `LoginRequest.php`, `StoreCategoryRequest.php`, `StoreLocationRequest.php`, `StorePersonRequest.php`, `StoreAssetRequest.php`, `UploadAssetPhotoRequest.php`, `AssetResource.php`, `AssetHistoryResource.php`, `PublicAssetScanResource.php`.
- **Backend Models & Migrations:** `Asset.php`, `AssetHistory.php`, `AssetPhoto.php`, `Category.php`, `Location.php`, `Person.php`, serta migrasi `0001_01_01_000000_create_users_table.php` hingga `2026_11_23_000006_create_asset_histories_table.php`.
- **Frontend React:** `frontend/vite.config.js`, `App.jsx`, `components/Sidebar.jsx`, `components/ProtectedRoute.jsx`, `contexts/AuthContext.jsx`, `services/api.js`, `services/authService.js`, `services/assetService.js`, `services/categoryService.js`, `services/locationService.js`, `services/personService.js`, `pages/admin/DashboardPage.jsx`, `pages/admin/AssetsPage.jsx`, `pages/admin/AssetDetailPage.jsx`, `pages/admin/AdminScanPage.jsx`, `pages/UserAssetDetailPage.jsx`, dan `utils/assetHelpers.js`.

---

## 4. Penjelasan BPMN Authentication (`01_BPMN_AUTHENTICATION.png`)

- **Tujuan Proses:** Mengautentikasi Admin IT menggunakan token Bearer Laravel Sanctum, memverifikasi sesi aktif, dan mencabut token saat logout.
- **Aktor / Pemicu:** Admin IT membuka `/login` atau mengakses rute terproteksi `/admin`.
- **Alur Permintaan dari React:** `AuthContext.login()` (`AuthContext.jsx` baris 54–65) memanggil `authService.login()` (`POST /api/auth/login`). Saat halaman dimuat ulang, `AuthContext.checkAuth()` (baris 14–38) memanggil `authService.getProfile()` (`GET /api/auth/me`). Saat logout, `AuthContext.logout()` (baris 68–78) memanggil `authService.logout()` (`POST /api/auth/logout`).
- **Pemrosesan di Backend Laravel:** `POST /api/auth/login` dilindungi `throttle:5,1` (`routes/api.php` baris 25–26). `GET /api/auth/me` dan `POST /api/auth/logout` dilindungi `auth:sanctum` dan `EnsureAccountIsActive` (`routes/api.php` baris 36–39).
- **Validasi & Logika Bisnis:** `LoginRequest` memvalidasi `email` dan `password`. `AuthController::login()` (`AuthController.php` baris 18–54) memverifikasi `Hash::check()`, mengecek `$user->is_active`, dan menerbitkan token Sanctum `admin-it-token` berdurasi **8 jam** (`now()->addHours(8)`). `AuthController::logout()` (baris 78–85) menghapus hanya token aktif (`currentAccessToken()->delete()`).
- **Interaksi Database MySQL:** `READ` tabel `users`, `INSERT` & `DELETE` pada tabel `personal_access_tokens`.
- **Respons & Cabang:** `200 OK` (berhasil → navigasi ke Dashboard `/admin`), `422` (validasi gagal), `401` (kredensial salah / token invalid), `403` (akun nonaktif), `429` (melebihi 5 percobaan/menit).

---

## 5. Penjelasan BPMN Dashboard (`02_BPMN_DASHBOARD.png`)

- **Tujuan Proses:** Mengambil seluruh data aset aktif dan riwayat mutasi terbaru untuk menampilkan 8 komponen ringkasan Dashboard Admin IT.
- **Aktor / Pemicu:** Admin IT mengakses `/admin` (setelah login atau melalui Sidebar menu *Dashboard*).
- **Alur `loadDashboardOverview()` (`DashboardPage.jsx` baris 127–200):**
  1. React mengaktifkan `isStatsLoading = true` dan `isActivityLoading = true`, lalu memanggil `assetService.getAssets({ page: 1, per_page: 100 })` (`GET /api/assets?page=1&per_page=100`).
  2. Jika `firstPage?.meta?.last_page > 1`, React melakukan loop berurutan `for (let p = 2; p <= lastPage; p++)` memanggil `GET /api/assets?page={p}&per_page=100`, menggabungkan semua hasil ke `collected`, lalu menyimpannya ke state `setAllAssets(collected)`.
  3. Untuk *Aktivitas Terbaru*, React mengambil maksimal 5 aset teratas (`topFiveAssets = collected.slice(0, 5)`), lalu memanggil `assetService.getAsset(item.id)` (`GET /api/assets/{id}`) satu per satu.
- **Pemrosesan di Backend Laravel:** Tidak ada `DashboardController` maupun endpoint `/api/dashboard`. Permintaan ditangani `AssetController::index()` (`AssetController.php` baris 24–87) dan `AssetController::show()` (baris 140–157) di balik middleware `auth:sanctum` dan `EnsureAccountIsActive`.
- **Sumber Data & Rumus Penghitungan 8 Komponen Dashboard (Seluruh agregasi dilakukan di Frontend React `useMemo`, BUKAN SQL `COUNT`/`GROUP BY` di MySQL):**

| No | Komponen Dashboard | Sumber Tabel MySQL / Lokal | Endpoint & Controller | Lokasi & Rumus Penghitungan Aktual |
|---|---|---|---|---|
| 1 | **Total Aset** | `assets` (`deleted_at IS NULL`) | `GET /api/assets` → `AssetController::index` | **Frontend React:** `counts.total = allAssets.length` (`DashboardPage.jsx` baris 220). |
| 2 | **Kondisi Baik** | `assets.status` | `GET /api/assets` → `AssetController::index` | **Frontend React:** `mapStatusToUiCondition(asset.status)` (`assetHelpers.js` baris 25–30) menghitung +1 jika `status === 'baik'` **atau** `'disimpan'` (plus fallback default). |
| 3 | **Perlu Perawatan** | `assets.status` | `GET /api/assets` → `AssetController::index` | **Frontend React:** menghitung +1 jika `status === 'maintenance'` **atau** `'rusak_ringan'`. *(Catatan: `rusak_ringan` masuk Perlu Perawatan, bukan Rusak)*. |
| 4 | **Rusak** | `assets.status` | `GET /api/assets` → `AssetController::index` | **Frontend React:** menghitung +1 hanya jika `status === 'rusak_berat'`. |
| 5 | **Grafik Ringkasan Aset per Bulan** | `assets.created_at` *(bukan `procurement_date`)* | `GET /api/assets` → `AssetController::index` | **Frontend React:** `buildSixMonthCounts(allAssets)` (`DashboardPage.jsx` baris 18–41) membuat 6 bucket `YYYY-MM` terakhir dari `new Date()` dan menambah `count += 1` berdasarkan `asset.created_at`. |
| 6 | **Grafik Kondisi Fisik Aset** | `assets.status` | `GET /api/assets` → `AssetController::index` | **Frontend React:** `pctBaik = Math.round((counts.baik / safeTotal) * 100)`, `pctPerawatan = Math.round((counts.perawatan / safeTotal) * 100)`, `pctRusak = Math.max(0, 100 - pctBaik - pctPerawatan)` (baris 245–247). |
| 7 | **Daftar Aset: Kondisi Baik** | `assets`, `categories`, `locations`, `persons`, `asset_photos` | `GET /api/assets` → `AssetController::index` | **Frontend React:** `conditionAssets` (`DashboardPage.jsx` baris 230–234) menyaring `allAssets` dengan `selectedCondition` (default `'Baik'`) lalu `.slice(0, 5)`. Tautan *"Lihat semua →"* mengarah ke `/admin/assets?kondisi=...`. |
| 8 | **Aktivitas Terbaru** | **Hibrida:** MySQL (`asset_histories`, `users`, `assets`) + Browser `localStorage` (`bkl_riwayat_scan`) | `GET /api/assets/{id}` (5x) → `AssetController::show` + `getScanHistory()` lokal | **Backend:** `histories()->with('user:id,name,email')->latest()->limit(5)`. **Frontend:** menggabungkan `recent_histories` dari 5 aset teratas dengan `getScanHistory()` (`localStorage`), mengurutkan `timestamp DESC`, dan mengambil `.slice(0, 5)` (baris 148–193). |

- **Cabang Berhasil & Gagal:** Error API ditangani di `catch` dengan `setStatsError()` + tombol *"Muat Ulang"*; data kosong menampilkan pesan *"Belum ada data aset"* / *"Belum ada aktivitas tercatat"*.

---

## 6. Penjelasan BPMN Master Data (`03_BPMN_MASTER_DATA.png`)

- **Tujuan Proses:** Mengelola data referensi **Categories**, **Locations**, dan **Persons/PIC**.
- **Aktor / Pemicu:** Admin IT melalui `CategoriesPage`, `LocationsPage`, atau modal tambah PIC cepat di `AssetFormPage`.
- **Alur Permintaan dari React:** `categoryService.js` dan `locationService.js` menggunakan seluruh operasi CRUD (`GET`, `POST`, `PUT`, `DELETE`). Sebaliknya, `personService.js` (baris 4–8) **hanya** menyediakan `getPersons`, `getAllOptions`, dan `createPerson` (belum ada halaman `PersonsPage` maupun aksi update/delete di frontend).
- **Pemrosesan di Backend Laravel:** `CategoryController`, `LocationController`, dan `PersonController` (`index`, `store`, `show`, `update`, `destroy`) dilindungi `auth:sanctum` + `EnsureAccountIsActive`.
- **Validasi & Logika Bisnis:** `StoreCategoryRequest` menormalisasi `code` ke huruf kapital dan mengecek keunikan; `StoreLocationRequest` memvalidasi `name` & `building_floor`; `StorePersonRequest` memvalidasi `name` & `nip` unik. Pada `destroy($id)` di ketiga controller, backend memeriksa `$model->assets()->exists()` (serta menangkap `QueryException` MySQL error `1451` pada Category & Location) dan menolak penghapusan dengan **HTTP `409 Conflict`** jika masih berelasi dengan tabel `assets`.
- **Interaksi Database MySQL:** `READ`, `INSERT`, `UPDATE`, `DELETE` pada `categories`, `locations`, `persons`, serta `EXISTS`/`COUNT` ke `assets`.

---

## 7. Penjelasan BPMN Asset Management (`04_BPMN_ASSET_MANAGEMENT.png`)

- **Tujuan Proses:** Mengelola navigasi dari Dashboard ke halaman **Data Aset** (`/admin/assets`), operasi CRUD aset, spesifikasi JSON, soft delete, dan galeri foto fisik.
- **Navigasi dari Dashboard → Data Aset (`Sidebar.jsx` & `AssetsPage.jsx`):**
  - Saat Admin IT menekan menu *Data Aset* di `Sidebar.jsx` (baris 14–19) atau tautan *"Lihat semua →"* di `DashboardPage.jsx` (baris 527–532), React membuka `AssetsPage.jsx` (`/admin/assets`).
  - **Perbedaan pemanggilan API dengan Dashboard:** `AssetsPage.jsx` menetapkan `PER_PAGE = 10` (baris 33). Pertama, React memuat dropdown kategori via `categoryService.getAllOptions()` (`GET /api/categories?all=true`). Kedua, `fetchAssets()` (baris 95–160) memeriksa filter kondisi: jika tanpa kondisi atau 1 status (`Rusak` → `rusak_berat`), React memanggil `GET /api/assets?page={currentPage}&per_page=10` (paginasi backend langsung); jika 2 status (`Baik` → `['baik','disimpan']` atau `Perlu Perawatan` → `['maintenance','rusak_ringan']`), React menjalankan `Promise.all` ke `GET /api/assets?status=...&per_page=100`, menggabungkan & mengurutkan `b.id - a.id`, lalu memaginasi 10 baris di frontend.
- **Pemrosesan di Backend Laravel:** `AssetController` (`index`, `store`, `show`, `update`, `destroy`) dan `AssetPhotoController` (`index`, `store`, `destroy`, `setPrimary`) di balik `auth:sanctum` + `EnsureAccountIsActive`.
- **Validasi & Logika Bisnis:** `StoreAssetRequest` memvalidasi `asset_code` unik, `exists:categories,id`, `exists:locations,id`, `nullable|exists:persons,id`, `status` (5 enum), `specifications` (`array`), dan `procurement_date` (`Y-m-d`). `AssetController::store()` dan `update()` membungkus mutasi & pencatatan `AssetHistory` dalam `DB::transaction()`; `Asset::booted()` otomatis mengisi `qr_token` (UUID v4). `destroy()` melakukan **soft delete** (`$asset->delete()`).
- **Pemisahan File Storage vs Metadata DB (`AssetPhotoController.php`):** `UploadAssetPhotoRequest` memvalidasi gambar (`jpeg,jpg,png,webp`, maks `5120 KB`). Berkas fisik disimpan ke `Storage::disk('public')` (`storage/app/public/asset-photos`), lalu metadata disimpan ke tabel `asset_photos` dalam `DB::transaction()` + `Asset::lockForUpdate()`. Jika transaksi DB gagal, berkas fisik dihapus kembali (*defensive cleanup*). Saat hapus foto, berkas fisik baru dihapus **setelah** transaksi DB berhasil di-commit.

---

## 8. Penjelasan BPMN Public QR Scan (`05_BPMN_PUBLIC_QR_SCAN.png`)

- **Tujuan Proses:** Memisahkan dengan tegas alur **Scan QR Publik** (tanpa login) dan **Scan QR Admin IT** (navigasi dari Dashboard ke `/admin/scan`).
- **Jalur 1 — Scan QR Publik (`UserAssetDetailPage.jsx`, Tanpa Login):**
  - Pengguna publik memindai stiker QR dengan kamera HP sehingga membuka `/scan/{qr_token}`.
  - React mengekstrak UUID (`extractQrToken`) lalu memanggil `GET /api/public/scan/{qr_token}` **tanpa** header `Authorization` (`api.js` baris 49–58).
  - Backend menerapkan `throttle:60,1`, `PublicAssetScanController::show()` memvalidasi regex UUID v4, mencari di `assets` (`qr_token`, soft-deleted tereksklusi), dan menyaring output lewat allowlist 14 kunci di `PublicAssetScanResource::ALLOWED_SPECIFICATION_KEYS` (memblokir `serial_number`, `price`, `id`, `qr_token`, `asset_histories`).
- **Jalur 2 — Navigasi Dashboard → Scan QR Admin (`AdminScanPage.jsx`):**
  - Admin IT memilih menu *Scan QR* di `Sidebar.jsx` (`/admin/scan`). Kamera `Html5Qrcode` (`facingMode: 'environment'`, `fps: 10`, `qrbox: 200x200`) memindai QR, lalu `processScannedCode()` (`AdminScanPage.jsx` baris 77–152) mengekstrak token dan memanggil **`GET /api/public/scan/{qr_token}`** terlebih dahulu.
  - Setelah data publik diterima, `AdminScanPage` memanggil **`GET /api/assets?search={publicAsset.asset_code}&per_page=10`** (endpoint terproteksi dengan Bearer token) untuk memperoleh `id` internal dan `qr_token` aset guna tautan ke `/admin/assets/{id}`.
  - Riwayat scan Admin disimpan oleh `addScanHistory()` ke **Browser `localStorage` (`bkl_riwayat_scan`, maks 10 entri)** — **bukan** ke tabel MySQL!

---

## 9. Penjelasan BPMN Asset History (`06_BPMN_ASSET_HISTORY.png`)

- **Tujuan Proses:** Mencatat setiap mutasi aset dan foto ke audit log *append-only* (`asset_histories`) dan menampilkannya pada Detail Aset (`/admin/assets/{id}`) serta Dashboard.
- **Pemicu & Pemrosesan Backend:** `AssetController::store()` (`created`), `update()` (`relocated`, `assigned`, `unassigned`, `status_changed`, `updated`), `destroy()` (`deleted`), dan `AssetPhotoController` (`photo_added`, `photo_deleted`, `photo_primary_changed`).
- **Proteksi Append-Only (`AssetHistory.php` baris 24, 57–66):** `UPDATED_AT = null` dan `booted()` melempar `\LogicException` jika ada upaya `updating` atau `deleting` melalui Eloquent.
- **Pengambilan Riwayat:** `AssetController::show($id)` memuat 5 riwayat terbaru (`recent_histories`), sedangkan `AssetController::histories($id)` (`GET /api/assets/{id}/histories`) menyediakan daftar terpaginasi.
- **Aktivitas Belum Tercatat:** Tidak ada endpoint global `GET /api/histories`; aktivitas scan QR tidak ditulis ke `asset_histories`; dan aksi `restored` belum memiliki endpoint restore.

---

## 10. Hubungan Frontend React, Backend Laravel, dan Database MySQL

1. **Isolasi Akses Data:** Frontend React (`localhost:5173`) tidak pernah membaca MySQL secara langsung. Seluruh request `/api/*` dan `/storage/*` diteruskan via proxy Vite (`vite.config.js`) ke Laravel (`127.0.0.1:8000`).
2. **Alur Navigasi Antarmodul:** Login (`/login`) → Dashboard (`/admin`) → Data Aset (`/admin/assets`) → Detail Aset (`/admin/assets/{id}`) → Riwayat Aset; serta Dashboard (`/admin`) → Scan QR (`/admin/scan`) → Detail Aset (`/admin/assets/{id}`).
3. **Ringkasan Jawaban 12 Pertanyaan Kunci:**

| Pertanyaan | Jawaban Berdasarkan Kode Aktual |
|---|---|
| 1. Total Aset di Dashboard didapat dari mana? | Dari `allAssets.length` di React (`DashboardPage.jsx`), hasil penggabungan seluruh halaman `GET /api/assets?page=1..N&per_page=100` dari tabel `assets` (`deleted_at IS NULL`). |
| 2. Bagaimana menghitung Kondisi Baik? | Di React (`mapStatusToUiCondition`): menghitung aset dengan `status === 'baik'` atau `'disimpan'`. |
| 3. Bagaimana menghitung Perlu Perawatan? | Di React (`mapStatusToUiCondition`): menghitung aset dengan `status === 'maintenance'` atau `'rusak_ringan'`. |
| 4. Bagaimana menghitung Rusak? | Di React (`mapStatusToUiCondition`): menghitung aset dengan `status === 'rusak_berat'`. |
| 5. Grafik bulanan menggunakan tanggal apa? | Menggunakan kolom `created_at` (`buildSixMonthCounts`, 6 bulan terakhir), **bukan** `procurement_date`. |
| 6. Tabel database sumber data Dashboard? | `assets`, `categories`, `locations`, `persons`, `asset_photos`, `asset_histories`, `users` (ditambah `localStorage` `bkl_riwayat_scan` untuk riwayat scan). |
| 7. Controller Laravel pengambil data? | `AssetController::index()` dan `AssetController::show()` (tidak ada `DashboardController`). |
| 8. Endpoint apa yang dipanggil React? | `GET /api/assets?page=1..N&per_page=100` dan `GET /api/assets/{id}` (5x). |
| 9. Penghitungan dilakukan di mana? | Seluruh agregasi statistik, persentase donat, dan grafik 6 bulan dilakukan di **Frontend React** (`useMemo`), bukan SQL `COUNT`/`GROUP BY`. |
| 10. Apa yang terjadi saat membuka Data Aset? | `AssetsPage.jsx` memuat `GET /api/categories?all=true` dan `GET /api/assets` dengan `PER_PAGE = 10` (atau `Promise.all` 2 status jika filter kondisi `Baik` / `Perlu Perawatan`). |
| 11. Apa yang terjadi saat Scan QR? | `AdminScanPage` memindai via `Html5Qrcode`, memanggil `GET /api/public/scan/{qr_token}`, lalu `GET /api/assets?search={asset_code}`, dan menyimpan riwayat ke `localStorage` (`bkl_riwayat_scan`). |
| 12. Bagaimana data DB tampil di layar? | MySQL → Eloquent ORM → `AssetResource` JSON → Axios (`assetService`) → State/Memo React → JSX/SVG UI. |

---

## 11. Temuan Fitur yang Belum Tersedia atau Belum Terhubung

| No | Fitur / Komponen | Status Aktual di Kode | Lokasi Acuan |
|---|---|---|---|
| 1 | Endpoint agregasi Dashboard (`/api/dashboard`) | **Belum tersedia.** Dashboard melakukan loop `GET /api/assets?page=1..N` dan menghitung statistik di React. | `routes/api.php`, `DashboardPage.jsx` baris 133–145 |
| 2 | Halaman & aksi Update/Delete Master PIC (`Persons`) di Frontend | **Belum terhubung.** Backend `PersonController` lengkap, tetapi `personService.js` hanya memiliki `getPersons`, `getAllOptions`, `createPerson`. | `personService.js` baris 4–8 |
| 3 | Endpoint global riwayat aktivitas (`/api/histories`) | **Belum tersedia.** Dashboard memanggil `GET /api/assets/{id}` untuk 5 aset terbaru saja. | `DashboardPage.jsx` baris 149–172 |
| 4 | Pencatatan riwayat pemindaian QR ke Database | **Belum tersedia.** Riwayat scan admin hanya disimpan di `localStorage` (`bkl_riwayat_scan`). | `assetHelpers.js` baris 3, 199–233 |
| 5 | Endpoint pemulihan aset soft-delete (`restore`) | **Belum tersedia.** Label `restored` sudah ada di `AssetHistoryResource`, tetapi route/method `restore` belum ada. | `AssetHistoryResource.php` baris 48, `AssetController.php` |

---

## 12. Kesimpulan Teknis

Backend Laravel (`backend/`) telah menyediakan REST API terstruktur dengan proteksi `auth:sanctum`, `EnsureAccountIsActive`, validasi `FormRequest`, transaksi `DB::transaction()` (serta `lockForUpdate()` pada pengelolaan foto), `SoftDeletes` pada `Asset`, *append-only* pada `AssetHistory`, dan penyaringan allowlist pada `PublicAssetScanResource`. Namun demikian, pada implementasi aktual saat ini, halaman Dashboard (`DashboardPage.jsx`) belum menggunakan endpoint agregasi backend sehingga seluruh metrik ringkasan, persentase kondisi fisik, dan grafik 6 bulan dihitung di Frontend React dari daftar aset terpaginasi (`GET /api/assets`), sementara riwayat pemindaian QR Admin disimpan secara lokal di `localStorage` browser (`bkl_riwayat_scan`) dan modul `Persons` baru terhubung sebagian di frontend.

---

## 13. Rekomendasi Perbaikan Berdasarkan Hasil Pemeriksaan

### A. Modul Dashboard
1. **Kondisi aktual yang ditemukan:** `DashboardPage.jsx` melakukan loop `GET /api/assets?page=1..N` (`per_page=100`) dan `GET /api/assets/{id}` sebanyak 5 kali untuk menghitung statistik dan merangkai aktivitas terbaru di sisi klien.
2. **Dampak atau risiko:** Semakin banyak jumlah aset, waktu muat Dashboard akan meningkat linier dengan jumlah halaman API dan konsumsi memori browser; aktivitas mutasi pada aset di luar 5 aset terbaru juga tidak terlihat.
3. **Saran perbaikan:** Buat endpoint khusus `GET /api/dashboard/summary` pada Laravel untuk menjalankan query agregasi SQL (`COUNT`, `GROUP BY status`, `GROUP BY DATE_FORMAT(created_at, '%Y-%m')`) serta mengambil 5 aktivitas terbaru langsung dari tabel `asset_histories`.

### B. Modul Master Data (`Persons`)
1. **Kondisi aktual yang ditemukan:** `PersonController` di backend telah mendukung penuh `index`, `store`, `show`, `update`, dan `destroy` (dengan proteksi `409 Conflict`), tetapi `personService.js` di frontend hanya menyediakan `getPersons`, `getAllOptions`, dan `createPerson`.
2. **Dampak atau risiko:** Admin IT tidak dapat memperbarui data PIC atau menonaktifkan PIC (`is_active = false`) melalui antarmuka web.
3. **Saran perbaikan:** Tambahkan `updatePerson` dan `deletePerson` pada `personService.js` serta buat halaman `PersonsPage.jsx` di menu Admin.

### C. Modul Scan QR & Asset History
1. **Kondisi aktual yang ditemukan:** Riwayat pemindaian QR di `AdminScanPage.jsx` hanya disimpan ke `localStorage` (`bkl_riwayat_scan`), dan label `restored` pada `AssetHistoryResource` belum memiliki endpoint `restore`.
2. **Dampak atau risiko:** Riwayat pemindaian QR hilang apabila browser berganti perangkat atau *storage* dibersihkan, dan aset yang di-soft-delete belum dapat dipulihkan dari UI/API.
3. **Saran perbaikan:** Pertimbangkan pencatatan log scan QR ke tabel database jika dibutuhkan audit lintas perangkat, serta tambahkan endpoint `POST /api/assets/{id}/restore` yang mencatat action `restored` ke `asset_histories`.
