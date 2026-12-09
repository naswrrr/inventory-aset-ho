# Revisi Penjelasan Teknis BPMN 2.0: Sumber Data & Proses Backend Inventaris Aset HO

**Project:** `inventaris-aset-ho`  
**Arsitektur:** React + Vite (`frontend/`) ↔ Laravel REST API (`backend/`) ↔ MySQL (`assets`, `categories`, `locations`, `persons`, `asset_photos`, `asset_histories`, `users`, `personal_access_tokens`) + Browser `localStorage`  
**Metode Penyusunan:** *Static code inspection* (read-only) terhadap kode sumber aktual tanpa mengubah kode, konfigurasi, atau database.

---

## 1. Daftar Output Revisi (Tanpa Menimpa File Lama)

Seluruh file revisi disimpan di folder `docs/BPMN_ALIRAN_DATA/` dengan akhiran `_REVISI` agar dokumen dan diagram lama tetap terjaga:

1. `01_BPMN_AUTHENTICATION_REVISI.png` — Autentikasi Admin IT (Login, Verifikasi Sesi, Logout).
2. `02_BPMN_DASHBOARD_REVISI.png` — Aliran Data Dashboard (`loadDashboardOverview()`, 8 komponen Dashboard, MySQL → Laravel → React + `localStorage`).
3. `03_BPMN_MASTER_DATA_REVISI.png` — Pengelolaan Master Data (`categories`, `locations`, `persons`).
4. `04_BPMN_ASSET_MANAGEMENT_REVISI.png` — Navigasi Dashboard → Data Aset, CRUD Aset, dan Pengelolaan Foto Aset.
5. `05_BPMN_PUBLIC_QR_SCAN_REVISI.png` — Navigasi Dashboard → Scan QR Admin IT (`AdminScanPage`) & Scan QR Publik Tanpa Login (`UserScanPage` → `UserAssetDetailPage`).
6. `06_BPMN_ASSET_HISTORY_REVISI.png` — Audit Trail `asset_histories` (Pencatatan Mutasi Otomatis, Pengambilan `recent_histories` vs Endpoint `/api/assets/{id}/histories`, dan Riwayat Scan Lokal `localStorage`).
7. `PENJELASAN_BPMN_ALIRAN_DATA_REVISI.md` — Dokumen pemetaan sumber data & penjelasan lengkap 6 diagram.

---

## 2. Prioritas Utama: Pemetaan Sumber Data 8 Komponen Dashboard

Pada aplikasi aktual, **tidak terdapat** `DashboardController` maupun endpoint `/api/dashboard`. Seluruh data Dashboard diambil melalui `loadDashboardOverview()` di [`DashboardPage.jsx`](file:///c:/laragon/www/inventory-aset-ho/frontend/src/pages/admin/DashboardPage.jsx#L127-L200) dengan memanggil endpoint standar aset (`GET /api/assets` dan `GET /api/assets/{id}`) serta membaca `localStorage` browser (`bkl_riwayat_scan`).

### Ringkasan Matriks 8 Komponen Dashboard

| No | Komponen Dashboard | Tabel MySQL / Sumber Lokal | Endpoint & HTTP Method | Middleware & Controller Laravel | Model & Query Eloquent | Lokasi & Rumus Penghitungan Aktual | Tampilan di Frontend React |
|---|---|---|---|---|---|---|---|
| 1 | **Total Aset** | MySQL: `assets` (`deleted_at IS NULL`) | `GET /api/assets?page={p}&per_page=100` | `auth:sanctum`, `EnsureAccountIsActive` → `AssetController@index` | `Asset::query()->with([...])->withCount('photos')->orderBy('id', 'desc')->paginate(100)` | **Frontend React** (`useMemo`): `counts.total = allAssets.length` | Kartu statistik ke-1 (`statCards[0]`) menampilkan angka `counts.total` |
| 2 | **Kondisi Baik** | MySQL: `assets.status` | `GET /api/assets?page={p}&per_page=100` | `auth:sanctum`, `EnsureAccountIsActive` → `AssetController@index` | Idem (mengembalikan field `status` di `AssetResource`) | **Frontend React** (`useMemo`): `mapStatusToUiCondition(asset.status) === 'Baik'` (`status === 'baik'` **atau** `'disimpan'`, plus fallback default `'Baik'`) | Kartu statistik ke-2 (`statCards[1]`) menampilkan angka `counts.baik` |
| 3 | **Perlu Perawatan** | MySQL: `assets.status` | `GET /api/assets?page={p}&per_page=100` | `auth:sanctum`, `EnsureAccountIsActive` → `AssetController@index` | Idem | **Frontend React** (`useMemo`): `mapStatusToUiCondition(asset.status) === 'Perlu Perawatan'` (`status === 'maintenance'` **atau** `'rusak_ringan'`) | Kartu statistik ke-3 (`statCards[2]`) menampilkan angka `counts.perawatan` |
| 4 | **Rusak** | MySQL: `assets.status` | `GET /api/assets?page={p}&per_page=100` | `auth:sanctum`, `EnsureAccountIsActive` → `AssetController@index` | Idem | **Frontend React** (`useMemo`): `mapStatusToUiCondition(asset.status) === 'Rusak'` (hanya `status === 'rusak_berat'`) | Kartu statistik ke-4 (`statCards[3]`) menampilkan angka `counts.rusak` |
| 5 | **Grafik Ringkasan Aset per Bulan** | MySQL: `assets.created_at` *(bukan `procurement_date`)* | `GET /api/assets?page={p}&per_page=100` | `auth:sanctum`, `EnsureAccountIsActive` → `AssetController@index` | Idem (`AssetResource` mengirim `created_at` format ISO-8601) | **Frontend React** (`useMemo`): `buildSixMonthCounts(allAssets)` membuat 6 bucket `YYYY-MM` dari bulan berjalan mundur 5 bulan, lalu `bucket.count += 1` per `asset.created_at` | SVG Bar Chart 6 batang (`monthlyBars`), tinggi proporsional terhadap `maxBarCount` |
| 6 | **Grafik Kondisi Fisik Aset** | MySQL: `assets.status` | `GET /api/assets?page={p}&per_page=100` | `auth:sanctum`, `EnsureAccountIsActive` → `AssetController@index` | Idem | **Frontend React**: `pctBaik = Math.round((counts.baik / safeTotal) * 100)`, `pctPerawatan = Math.round((counts.perawatan / safeTotal) * 100)`, `pctRusak = Math.max(0, 100 - pctBaik - pctPerawatan)` | SVG Donut Chart (`strokeDasharray` proporsional dari keliling `2 * π * 52`) + 3 tombol legenda interaktif |
| 7 | **Daftar Aset: Kondisi Baik** *(dinamis sesuai `selectedCondition`)* | MySQL: `assets`, `categories`, `locations`, `persons`, `asset_photos` | `GET /api/assets?page={p}&per_page=100` | `auth:sanctum`, `EnsureAccountIsActive` → `AssetController@index` | Eager load `category`, `location`, `person`, `photos (is_primary=true)`, `withCount('photos')` | **Frontend React** (`useMemo`): `allAssets.filter(a => mapStatusToUiCondition(a.status) === selectedCondition).slice(0, 5)` | Tabel maks 5 baris (Kode Aset, Thumbnail+Nama link ke `/admin/assets/:id`, Lokasi) + link `"Lihat semua →"` ke `/admin/assets?kondisi=...` |
| 8 | **Aktivitas Terbaru** | **Hibrida:** MySQL (`asset_histories`, `users`, `assets`) **+** Browser `localStorage` (`bkl_riwayat_scan`) | `GET /api/assets/{id}` (maks 5x untuk `topFiveAssets`) **+** `getScanHistory()` lokal | `auth:sanctum`, `EnsureAccountIsActive` → `AssetController@show` | `Asset::with([..., 'histories' => fn($q) => $q->with('user:id,name,email')->latest()->limit(5)])->findOrFail($id)` | **Backend:** ambil 5 riwayat terbaru per aset. **Frontend:** gabung `recent_histories` (maks 5 aset) + `localStorage` (`bkl_riwayat_scan`), urutkan `timestamp DESC`, ambil `.slice(0, 5)` | Daftar maks 5 aktivitas terbaru + tombol `"Lihat detail"` yang menampilkan kotak `Detail perubahan` |

> [!IMPORTANT]
> **Fakta Kunci Arsitektur Dashboard:**  
> Penghitungan angka Total Aset, Kondisi Baik, Perlu Perawatan, Rusak, persentase donat, dan grafik bulanan **TIDAK menggunakan `SELECT COUNT(*)` atau `GROUP BY` di MySQL**. Laravel hanya melakukan query daftar aset terpaginasi (`per_page=100`), sedangkan seluruh agregasi dihitung di **Frontend React** menggunakan `useMemo()` dari state `allAssets`.

---

## 3. Penelusuran Khusus Fungsi `loadDashboardOverview()`

Implementasi [`loadDashboardOverview()`](file:///c:/laragon/www/inventory-aset-ho/frontend/src/pages/admin/DashboardPage.jsx#L127-L200) berjalan otomatis saat komponen `DashboardPage` dimount (`useEffect`) atau saat tombol **"Muat Ulang"** diklik:

### Tahap 1: Pengambilan Seluruh Data Aset (Loop Pagination Berurutan)
1. React mengatur `isStatsLoading = true`, `isActivityLoading = true`, `statsError = ''`.
2. React memanggil `assetService.getAssets({ page: 1, per_page: 100 })` → `GET /api/assets?page=1&per_page=100` (menyertakan header `Authorization: Bearer <token>` dari interceptor [`api.js`](file:///c:/laragon/www/inventory-aset-ho/frontend/src/services/api.js#L47-L67)).
3. Backend Laravel menjalankan middleware `auth:sanctum` (validasi token di `personal_access_tokens`) dan `EnsureAccountIsActive` (cek `users.is_active === true`).
4. [`AssetController@index`](file:///c:/laragon/www/inventory-aset-ho/backend/app/Http/Controllers/Api/AssetController.php#L24-L87) mengeksekusi query Eloquent pada model `Asset` (otomatis memfilter `deleted_at IS NULL` karena `SoftDeletes`):
   - `with(['category:id,code,name', 'location:id,name,building_floor', 'person:id,nip,name,department', 'photos' => fn($q) => $q->where('is_primary', true)])`
   - `withCount('photos')`
   - `orderBy('id', 'desc')`
   - `paginate(min(max((int) $request->input('per_page', 15), 1), 100))` → di sini `per_page = 100`.
5. Backend memformat hasil dengan `AssetResource::collection($paginated->items())` dan mengembalikan JSON `{ success, message, data, meta: { current_page, per_page, total, last_page } }`.
6. React membaca `firstPage?.meta?.last_page || 1`. Jika `lastPage > 1`, React menjalankan loop `for (let p = 2; p <= lastPage; p++)` secara berurutan (`await assetService.getAssets({ page: p, per_page: 100 })`) dan menggabungkan ke array `collected`.
7. React menyimpan hasil akhir ke state via `setAllAssets(collected)` dan mematikan `setIsStatsLoading(false)`.

### Tahap 2: Penghitungan Statistik & Pemetaan Status di React
- Begitu `allAssets` terisi, `useMemo` menghitung `counts`:
  - `total`: `allAssets.length`
  - `baik`: jumlah item dengan `mapStatusToUiCondition(asset.status) === 'Baik'` (`status === 'baik'` atau `'disimpan'`, serta fallback default `'Baik'`)
  - `perawatan`: jumlah item dengan `mapStatusToUiCondition(asset.status) === 'Perlu Perawatan'` (`status === 'maintenance'` atau `'rusak_ringan'`)
  - `rusak`: jumlah item dengan `mapStatusToUiCondition(asset.status) === 'Rusak'` (`status === 'rusak_berat'`)
- Persentase Grafik Donat:
  - `pctBaik = Math.round((counts.baik / safeTotal) * 100)`
  - `pctPerawatan = Math.round((counts.perawatan / safeTotal) * 100)`
  - `pctRusak = Math.max(0, 100 - pctBaik - pctPerawatan)` (sisa pembulatan agar total 100%).

### Tahap 3: Grafik Ringkasan Aset per Bulan
- Fungsi [`buildSixMonthCounts(allAssets)`](file:///c:/laragon/www/inventory-aset-ho/frontend/src/pages/admin/DashboardPage.jsx#L18-L41) membuat 6 bucket bulan (`YYYY-MM`) dari `new Date()` mundur 5 bulan ke belakang (`i = 5 .. 0`).
- Untuk setiap aset, React membaca **`asset.created_at`** (tanggal pencatatan di database, **bukan** `procurement_date`), membentuk key `YYYY-MM`, dan menambah `bucket.count += 1`.

### Tahap 4: Daftar Aset per Kondisi (Default: Kondisi Baik)
- `conditionAssets` (`useMemo`) menyaring `allAssets` berdasarkan `selectedCondition` (default `'Baik'`) dan mengambil maksimal 5 item teratas (`.slice(0, 5)`).
- Mengklik irisan donat atau item legenda memanggil `handleSelectCondition(condition)` untuk mengubah isi tabel ini secara langsung di client tanpa memanggil API lagi.
- Mengklik **"Lihat semua →"** menavigasi ke `/admin/assets?kondisi={selectedCondition}`.

### Tahap 5: Aktivitas Terbaru (MySQL `asset_histories` + `localStorage`)
1. React mengambil maksimal 5 aset teratas: `topFiveAssets = collected.slice(0, 5)`.
2. React melakukan loop berurutan memanggil `assetService.getAsset(item.id)` (`GET /api/assets/{id}`) untuk setiap aset tersebut.
3. [`AssetController@show`](file:///c:/laragon/www/inventory-aset-ho/backend/app/Http/Controllers/Api/AssetController.php#L140-L157) memuat detail aset beserta relasi `'histories' => fn($q) => $q->with('user:id,name,email')->latest()->limit(5)`, lalu mengembalikannya sebagai `recent_histories` melalui [`AssetResource`](file:///c:/laragon/www/inventory-aset-ho/backend/app/Http/Resources/AssetResource.php#L69).
4. React mengekstrak seluruh `recent_histories` ke `historyItems`.
5. React memanggil [`getScanHistory()`](file:///c:/laragon/www/inventory-aset-ho/frontend/src/utils/assetHelpers.js#L199-L208) yang membaca `localStorage.getItem('bkl_riwayat_scan')` (sumber data lokal browser, **bukan tabel MySQL**) dan menambahkan entri `action: 'scanned'` ke `historyItems`.
6. React mengurutkan `historyItems` berdasarkan `timestamp` terbaru (`new Date(b.timestamp) - new Date(a.timestamp)`), memotong maksimal 5 entri (`historyItems.slice(0, 5)`), lalu menyimpannya dengan `setActivities(topActivities)` dan `setSelectedActivityId(topActivities[0]?.id || null)`.

---

## 4. Alur Navigasi dari Dashboard ke Modul Lain

### A. Dashboard → Data Aset (`04_BPMN_ASSET_MANAGEMENT_REVISI.png`)
- **Pemicu Navigasi:** Admin IT mengklik menu **Data Aset** pada [`Sidebar.jsx`](file:///c:/laragon/www/inventory-aset-ho/frontend/src/components/Sidebar.jsx#L15-L18) (`/admin/assets`) atau klik **"Lihat semua →"** pada Dashboard (`/admin/assets?kondisi=...`).
- **Perbedaan dengan Dashboard:** Halaman [`AssetsPage.jsx`](file:///c:/laragon/www/inventory-aset-ho/frontend/src/pages/admin/AssetsPage.jsx#L95-L160) **tidak** memanggil loop `per_page=100` seperti Dashboard. Secara default ia menggunakan `PER_PAGE = 10` (`GET /api/assets?page=1&per_page=10`) dan juga memuat dropdown kategori (`GET /api/categories?all=true`).
  - *Pengecualian filter kondisi gabungan:* Jika filter UI adalah `'Baik'` (`['baik', 'disimpan']`) atau `'Perlu Perawatan'` (`['maintenance', 'rusak_ringan']`), React memanggil `GET /api/assets` dua kali (`per_page=100` per status) lalu menggabungkan dan memaginasi hasilnya di frontend.
- **CRUD & Foto Aset:**
  - **Tambah Aset (`/admin/assets/create`):** `AssetFormPage.jsx` memuat kategori, lokasi, dan PIC (`all=true`), serta menyarankan kode aset berikutnya dari `GET /api/assets?per_page=100`. Jika nama lokasi/PIC baru diketik manual, frontend otomatis memanggil `POST /api/locations` / `POST /api/persons` lebih dulu sebelum `POST /api/assets` (`AssetController@store` dalam `DB::transaction()` → `INSERT assets` + `INSERT asset_histories` `action='created'`, serta generate `qr_token` UUID otomatis via `Asset::booted()`). Jika ada file foto, frontend mengunggah satu per satu ke `POST /api/assets/{id}/photos` (`AssetPhotoController@store`).
  - **Detail Aset (`/admin/assets/:id`):** `AssetDetailPage.jsx` memanggil `GET /api/assets/{id}` (`AssetController@show`), menampilkan galeri foto, QR Code (`buildQrScanUrl(asset.qr_token)`), serta tombol tambah foto (`POST /api/assets/{id}/photos`), set foto utama (`PATCH /api/assets/{id}/photos/{photoId}/primary`), dan hapus foto (`DELETE /api/assets/{id}/photos/{photoId}`).
  - **Edit Aset (`/admin/assets/:id/edit`):** Memanggil `PUT /api/assets/{id}` (`AssetController@update`), otomatis mencatat mutasi spesifik (`relocated`, `assigned`/`unassigned`, `status_changed`, `updated`) ke `asset_histories`.
  - **Hapus Aset:** Memanggil `DELETE /api/assets/{id}` (`AssetController@destroy`), mencatat `action='deleted'` ke `asset_histories` lalu melakukan *soft delete* (`assets.deleted_at`).

### B. Dashboard → Scan QR & Scan QR Publik (`05_BPMN_PUBLIC_QR_SCAN_REVISI.png`)
Terdapat **dua alur Scan QR yang berbeda** dalam aplikasi:

1. **Scan QR Admin IT (`/admin/scan` — [`AdminScanPage.jsx`](file:///c:/laragon/www/inventory-aset-ho/frontend/src/pages/admin/AdminScanPage.jsx)):**
   - Dibuka melalui menu **Scan QR** di `Sidebar.jsx`.
   - Kamera menggunakan library `html5-qrcode` (`Html5Qrcode`), membaca teks QR lalu `extractQrToken()` mengekstrak UUID `qr_token`.
   - React memanggil **endpoint publik** `GET /api/public/scan/{qr_token}` (`PublicAssetScanController@show`, tanpa header `Authorization`, middleware `throttle:60,1`).
   - Jika aset ditemukan, React **melanjutkan** memanggil endpoint terproteksi `GET /api/assets?search={asset_code}&per_page=10` (`AssetController@index`) untuk mendapatkan `id` internal dan `qr_token` lengkap guna tombol **"Lihat Detail Lengkap"** (`/admin/assets/{id}`).
   - Riwayat scan disimpan **hanya di browser** melalui `addScanHistory()` ke `localStorage` (`bkl_riwayat_scan`, maksimal 10 entri), **tidak** disimpan ke tabel MySQL.
2. **Scan QR Publik Tanpa Login (`/scan` & `/scan/:qrToken` — [`UserScanPage.jsx`](file:///c:/laragon/www/inventory-aset-ho/frontend/src/pages/UserScanPage.jsx) & [`UserAssetDetailPage.jsx`](file:///c:/laragon/www/inventory-aset-ho/frontend/src/pages/UserAssetDetailPage.jsx)):**
   - Tidak melewati `auth:sanctum` maupun `EnsureAccountIsActive`.
   - Kamera membaca QR → ekstrak `qr_token` → navigasi ke `/scan/:qrToken` → memanggil `GET /api/public/scan/{qr_token}` (`throttle:60,1`).
   - `PublicAssetScanController@show` memvalidasi format UUID dengan regex, lalu query `Asset::with(['category:id,name', 'location:id,name,building_floor', 'person:id,name,department', 'photos'])->where('qr_token', $qr_token)->first()` (aset *soft-deleted* otomatis dikecualikan).
   - `PublicAssetScanResource` menyaring `specifications` menggunakan **allowlist ketat** (`ALLOWED_SPECIFICATION_KEYS`), menyembunyikan data sensitif (seperti `serial_number`, `price`, `notes`, `qr_token`, `nip`, `email`, `phone`). Tidak ada pencatatan riwayat scan ke database maupun `localStorage`.

---

## 5. Penjelasan 6 Kelompok Diagram BPMN & Hubungan Antarmodul

### Hubungan Navigasi Antarmodul
- **01 Authentication** → Login berhasil (`200 OK`) → **02 Dashboard (`/admin`)**.
- **02 Dashboard** → Klik menu *Data Aset* / *"Lihat semua →"* → **04 Asset Management (`/admin/assets`)**.
- **02 Dashboard** → Klik menu *Scan QR* → **05 Public & Admin QR Scan (`/admin/scan`)**.
- **02 Dashboard** → Klik *"Lihat detail"* pada *Aktivitas Terbaru* atau klik aset di *Daftar Aset* → **04 Asset Management (`/admin/assets/:id`)**.
- **03 Master Data** ↔ Menyuplai referensi `categories`, `locations`, dan `persons` ke **04 Asset Management**.
- **04 Asset Management** → Setiap operasi `store`, `update`, `destroy`, dan `AssetPhotoController` → menulis log *append-only* ke **06 Asset History (`asset_histories`)**, yang kemudian dibaca kembali oleh **02 Dashboard** (`recent_histories`).

### Status Implementasi yang Perlu Dicatat (Fakta Kode)
- **Endpoint `/api/assets/{id}/histories` (`AssetController@histories`):** Sudah tersedia di backend dan di [`assetService.js`](file:///c:/laragon/www/inventory-aset-ho/frontend/src/services/assetService.js#L21-L22), namun **belum dipanggil** oleh `AssetDetailPage.jsx`. Saat ini, data riwayat di UI hanya tampil pada panel *Aktivitas Terbaru* di `DashboardPage.jsx` melalui field `recent_histories` milik `GET /api/assets/{id}`.
- **Master Data PIC (`persons`):** Backend `PersonController` menyediakan CRUD penuh (`index`, `store`, `show`, `update`, `destroy`), namun di Frontend React belum ada halaman khusus `PersonsPage` dan `personService.js` baru menyediakan `getPersons`, `getAllOptions`, dan `createPerson`.

---

## 6. Jawaban Langsung atas 12 Pertanyaan Utama

1. **Total aset di Dashboard didapat dari mana?** Dari tabel MySQL `assets` (`deleted_at IS NULL`) via `GET /api/assets?page={p}&per_page=100` (`AssetController@index`), lalu dihitung di Frontend React (`allAssets.length`).
2. **Bagaimana sistem menghitung kondisi baik?** Di Frontend React (`mapStatusToUiCondition`), menghitung aset dengan `status === 'baik'` **atau** `'disimpan'` (plus fallback default `'Baik'`).
3. **Bagaimana sistem menghitung aset yang perlu perawatan?** Di Frontend React (`mapStatusToUiCondition`), menghitung aset dengan `status === 'maintenance'` **atau** `'rusak_ringan'`.
4. **Bagaimana sistem menghitung aset rusak?** Di Frontend React (`mapStatusToUiCondition`), menghitung aset dengan `status === 'rusak_berat'`.
5. **Grafik bulanan menggunakan tanggal apa?** Menggunakan kolom **`assets.created_at`** (tanggal pencatatan aset di sistem), **bukan** `procurement_date`, dikelompokkan 6 bulan terakhir oleh fungsi `buildSixMonthCounts()` di `DashboardPage.jsx`.
6. **Tabel database mana yang menjadi sumber data?** Tabel MySQL `assets`, `categories`, `locations`, `persons`, `asset_photos`, `asset_histories`, `users`, dan `personal_access_tokens` (ditambah `localStorage` browser key `bkl_riwayat_scan` untuk riwayat scan lokal).
7. **Controller Laravel mana yang mengambil data?** `AssetController` (`@index` untuk daftar aset Dashboard & Data Aset, `@show` untuk detail aset & `recent_histories`).
8. **Endpoint apa yang dipanggil React?** Di Dashboard: `GET /api/assets?page={p}&per_page=100` dan `GET /api/assets/{id}` (maks 5 kali). Di Data Aset: `GET /api/assets` (`per_page=10`) & `GET /api/categories?all=true`. Di Scan QR Admin: `GET /api/public/scan/{qr_token}` lalu `GET /api/assets?search={asset_code}`.
9. **Apakah penghitungan dilakukan di Laravel, MySQL, atau React?** Seluruh penghitungan statistik Dashboard (Total, Kondisi Baik, Perlu Perawatan, Rusak, persentase donat, dan agregasi 6 bulan) dilakukan di **Frontend React** (`useMemo`), bukan query `COUNT`/`GROUP BY` di Laravel/MySQL.
10. **Apa yang terjadi ketika membuka Data Aset?** `AssetsPage.jsx` memanggil `GET /api/categories?all=true` dan `GET /api/assets?page=1&per_page=10` (`AssetController@index`), lalu merender tabel 10 baris per halaman beserta filter, export CSV/PDF, dan akses CRUD.
11. **Apa yang terjadi ketika melakukan Scan QR?** Kamera `Html5Qrcode` membaca QR → `extractQrToken()` mengambil UUID → memanggil `GET /api/public/scan/{qr_token}` (`PublicAssetScanController@show`). Pada Scan Admin, dilanjutkan `GET /api/assets?search={asset_code}` dan penyimpanan riwayat ke `localStorage` (`bkl_riwayat_scan`).
12. **Bagaimana data dari database akhirnya ditampilkan di halaman aplikasi?** MySQL dibaca oleh Model Eloquent di Controller Laravel → diformat menjadi JSON oleh `JsonResource` (`AssetResource`, `AssetHistoryResource`, `PublicAssetScanResource`) → diterima Axios (`api.js`) → disimpan di React state → diolah `useMemo`/helper → dirender ke kartu, grafik SVG, dan tabel JSX.
