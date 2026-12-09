# Pemetaan Aliran Data (Data Lineage) — Dashboard Admin IT

**Project:** Inventaris Aset Kantor Operasional (HO)  
**Backend:** Laravel REST API (`backend/`, port `8000`)  
**Frontend:** React + Vite (`frontend/`, port `5173`)  
**Database:** MySQL  
**Ruang Lingkup:** Modul Dashboard Admin IT (`frontend/src/pages/admin/DashboardPage.jsx`)

---

## 1. Ringkasan Arsitektur & Temuan Aktual Implementasi

Berdasarkan pemeriksaan langsung terhadap kode sumber `backend/` dan `frontend/`, berikut adalah fakta implementasi aktual pada halaman Dashboard Admin IT:

1. **Tidak Ada Endpoint Khusus Dashboard (`/api/dashboard`):**  
   Pada `backend/routes/api.php`, tidak terdapat route atau controller khusus dashboard (`DashboardController`). Halaman `DashboardPage.jsx` mengambil seluruh daftar aset aktif melalui endpoint `GET /api/assets` secara berurutan per halaman (`per_page=100`, halaman `1` hingga `last_page`), lalu menyimpannya ke state `allAssets`.
2. **Agregasi Statistik Dilakukan di Frontend (Client-Side):**  
   Keempat kartu ringkasan, grafik batang 6 bulan (*Ringkasan Aset*), grafik donat (*Kondisi Fisik Aset*), dan tabel daftar aset (*Daftar Aset: Kondisi ...*) seluruhnya dihitung di sisi React menggunakan `useMemo` dari state `allAssets`.
3. **Pengelompokan Status Backend vs Label Dashboard:**  
   Database (`assets.status`) memiliki 5 nilai `enum`: `'baik'`, `'disimpan'`, `'maintenance'`, `'rusak_ringan'`, dan `'rusak_berat'`. Frontend mengelompokkannya menjadi 3 kategori UI melalui fungsi `mapStatusToUiCondition()` di `frontend/src/utils/assetHelpers.js`:
   - `'baik'` dan `'disimpan'` → **`Baik`**
   - `'maintenance'` dan `'rusak_ringan'` → **`Perlu Perawatan`** *(Catatan: `rusak_ringan` masuk ke kategori Perlu Perawatan, bukan Rusak)*
   - `'rusak_berat'` → **`Rusak`**
4. **Grafik Ringkasan Aset Menggunakan `created_at`, Bukan `procurement_date`:**  
   Fungsi `buildSixMonthCounts(allAssets)` mengelompokkan jumlah aset per bulan berdasarkan kolom `created_at` (tanggal pendaftaran data di sistem) untuk 6 bulan kalender terakhir, bukan `procurement_date`.
5. **Aktivitas Terbaru Bersifat Hibrida (Database + `localStorage`):**  
   Tidak ada endpoint global riwayat aktivitas. `DashboardPage.jsx` memanggil `GET /api/assets/{id}` untuk maksimal **5 aset terbaru** (`collected.slice(0, 5)`) guna mengambil `recent_histories` (tabel `asset_histories` + `users`), lalu menggabungkannya dengan riwayat pemindaian QR lokal dari `localStorage` (`bkl_riwayat_scan`).

---

## 2. Tabel Pemetaan Aliran Data (Data Lineage)

| Komponen Dashboard | File Frontend | Variabel / State | Service / Function | Endpoint API | Controller / Method | Model | Tabel Database | Kolom / Aturan Perhitungan |
|---|---|---|---|---|---|---|---|---|
| **Autentikasi & Penjaga Rute** | `ProtectedRoute.jsx`, `AuthContext.jsx` | `isAuthenticated`, `isLoading`, `user`, `token` | `authService.getProfile()`, `getStoredToken()` (`api.js`) | `GET /api/auth/me` (Header `Authorization: Bearer <token>`) | `AuthController::me` (via middleware `auth:sanctum`, `EnsureAccountIsActive`) | `User` | `users`, `personal_access_tokens` | Memeriksa token Sanctum valid & belum kedaluwarsa, serta `users.is_active = true`. |
| **Kartu 1: Total Aset** | `DashboardPage.jsx` | `allAssets`, `counts.total` (`useMemo`) | `assetService.getAssets({ page, per_page: 100 })` → `loadDashboardOverview()` | `GET /api/assets?page={p}&per_page=100` | `AssetController::index` → `AssetResource::collection` | `Asset` (`SoftDeletes`) | `assets` | `COUNT` jumlah elemen array `allAssets` (`allAssets.length`) dari seluruh halaman `assets` dengan `deleted_at IS NULL`. |
| **Kartu 2: Kondisi Baik** | `DashboardPage.jsx` | `allAssets`, `counts.baik` (`useMemo`) | `assetService.getAssets(...)` → `mapStatusToUiCondition(asset.status)` (`assetHelpers.js`) | `GET /api/assets?page={p}&per_page=100` | `AssetController::index` → `AssetResource::collection` | `Asset` | `assets` | Kolom `assets.status` (`deleted_at IS NULL`). Dihitung +1 jika `status === 'baik'` atau `status === 'disimpan'` (termasuk fallback default). |
| **Kartu 3: Perlu Perawatan** | `DashboardPage.jsx` | `allAssets`, `counts.perawatan` (`useMemo`) | `assetService.getAssets(...)` → `mapStatusToUiCondition(asset.status)` (`assetHelpers.js`) | `GET /api/assets?page={p}&per_page=100` | `AssetController::index` → `AssetResource::collection` | `Asset` | `assets` | Kolom `assets.status` (`deleted_at IS NULL`). Dihitung +1 jika `status === 'maintenance'` atau `status === 'rusak_ringan'`. |
| **Kartu 4: Rusak** | `DashboardPage.jsx` | `allAssets`, `counts.rusak` (`useMemo`) | `assetService.getAssets(...)` → `mapStatusToUiCondition(asset.status)` (`assetHelpers.js`) | `GET /api/assets?page={p}&per_page=100` | `AssetController::index` → `AssetResource::collection` | `Asset` | `assets` | Kolom `assets.status` (`deleted_at IS NULL`). Dihitung +1 jika `status === 'rusak_berat'`. |
| **Grafik Ringkasan Aset** *(Jumlah aset per bulan)* | `DashboardPage.jsx` | `allAssets`, `monthlyBars` (`useMemo`) | `assetService.getAssets(...)` → `buildSixMonthCounts(allAssets)` | `GET /api/assets?page={p}&per_page=100` | `AssetController::index` → `AssetResource::collection` | `Asset` | `assets` | Kolom `assets.created_at` (`deleted_at IS NULL`). Dikelompokkan di frontend per `YYYY-MM` untuk 6 bulan terakhir (`count += 1` per aset). |
| **Grafik Kondisi Fisik Aset** *(Donat + Persentase)* | `DashboardPage.jsx` | `counts`, `pctBaik`, `pctPerawatan`, `pctRusak`, `selectedCondition` | `assetService.getAssets(...)` → `mapStatusToUiCondition(asset.status)` | `GET /api/assets?page={p}&per_page=100` | `AssetController::index` → `AssetResource::collection` | `Asset` | `assets` | Kolom `assets.status`. Persentase: `Math.round((counts.baik / total) * 100)`, `Math.round((counts.perawatan / total) * 100)`, `Math.max(0, 100 - pctBaik - pctPerawatan)`. |
| **Daftar Aset: Kondisi Baik** *(dan drill-down kondisi terpilih)* | `DashboardPage.jsx` | `conditionAssets` (`useMemo`), `selectedCondition` (default `'Baik'`) | `assetService.getAssets(...)` → `mapStatusToUiCondition()` + `resolveAssetPhotoUrl()` | `GET /api/assets?page={p}&per_page=100` | `AssetController::index` → `AssetResource::collection` | `Asset`, `Category`, `Location`, `Person`, `AssetPhoto` | `assets`, `categories`, `locations`, `persons`, `asset_photos` | Filter frontend `mapStatusToUiCondition(asset.status) === selectedCondition`, ambil maks 5 item teratas (terurut `assets.id DESC` dari backend). Menampilkan `asset_code`, `name`, `location.name`, `primary_photo.photo_url`. |
| **Aktivitas Terbaru (Sumber Backend)** | `DashboardPage.jsx` | `activities`, `selectedActivityId` | `assetService.getAsset(item.id)` (`assetService.js`) → `formatActivityTitle()`, `formatActivityDetailLine()` | `GET /api/assets/{id}` (untuk 5 aset pertama di `collected.slice(0, 5)`) | `AssetController::show($id)` → `AssetResource` & `AssetHistoryResource` | `Asset`, `AssetHistory`, `User` | `asset_histories`, `assets`, `users` | `AssetController::show` memuat `histories()->with('user:id,name,email')->latest()->limit(5)`. Kolom: `id`, `action`, `changes`, `notes`, `created_at`, `user.name`, `asset.name`, `asset.asset_code`. |
| **Aktivitas Terbaru (Sumber Lokal QR Scan)** | `DashboardPage.jsx`, `AdminScanPage.jsx` | `activities` (digabung dengan riwayat backend, sort `timestamp DESC`, `.slice(0, 5)`) | `getScanHistory()` (`assetHelpers.js`), disimpan oleh `addScanHistory()` | *Tidak memanggil endpoint API* (baca lokal browser) | *Tidak ada* (tersimpan di `localStorage`) | *Tidak ada* | *Browser `localStorage`* (key `bkl_riwayat_scan`, maks 10 entri) | Mengambil `id`, `asset_name`, `asset_code`, `user_name`, `scanned_at`; digabung dengan `recent_histories` lalu diurutkan menurun berdasarkan waktu. |

---

## 3. Penjelasan Cara Kerja Setiap Kartu Ringkasan

### A. Total Aset
1. Saat `DashboardPage` dimuat, `loadDashboardOverview()` memanggil `assetService.getAssets({ page: 1, per_page: 100 })`.
2. Axios (`api.js`) menyisipkan header `Authorization: Bearer <token>` dan mengirim `GET /api/assets?page=1&per_page=100` ke Laravel melalui proxy Vite (`/api` → `http://127.0.0.1:8000`).
3. Middleware `auth:sanctum` memverifikasi token dan `EnsureAccountIsActive` memastikan `users.is_active = true`.
4. `AssetController::index()` menjalankan query Eloquent pada model `Asset` (otomatis mengecualikan data soft-delete `deleted_at IS NOT NULL`) dengan relasi `category`, `location`, `person`, dan `photos` (`is_primary = true`), diurutkan `id DESC`, dipaginasi 100 baris per halaman.
5. Database MySQL mengembalikan baris tabel `assets` dan total baris; Laravel membungkusnya dengan `AssetResource` dalam format JSON.
6. Jika `meta.last_page > 1`, frontend mengulang permintaan untuk halaman `2..last_page`, menggabungkan seluruh item ke state `allAssets`, lalu `useMemo` menghitung `counts.total = allAssets.length` dan menampilkannya pada kartu **Total Aset**.

### B. Kondisi Baik
1. Menggunakan data `allAssets` yang sama dari `GET /api/assets?page={p}&per_page=100` (tidak ada request API terpisah).
2. Di backend, setiap baris tabel `assets` memiliki kolom `status` (`baik`, `disimpan`, `maintenance`, `rusak_ringan`, `rusak_berat`) yang dikirim sebagai field JSON `status`.
3. Di frontend (`useMemo`), setiap item dilewatkan ke `mapStatusToUiCondition(asset.status)`.
4. Jika `asset.status` bernilai `'baik'` atau `'disimpan'`, fungsi mengembalikan `'Baik'` dan variabel `counts.baik` bertambah `1`.
5. Nilai `counts.baik` ditampilkan pada kartu **Kondisi Baik**.

### C. Perlu Perawatan
1. Menggunakan data `allAssets` yang sama dari `GET /api/assets`.
2. Di frontend (`useMemo`), `mapStatusToUiCondition(asset.status)` memeriksa nilai field JSON `status`.
3. Jika `asset.status` bernilai `'maintenance'` atau `'rusak_ringan'`, fungsi mengembalikan `'Perlu Perawatan'` dan variabel `counts.perawatan` bertambah `1`.
4. Nilai `counts.perawatan` ditampilkan pada kartu **Perlu Perawatan**.

### D. Rusak
1. Menggunakan data `allAssets` yang sama dari `GET /api/assets`.
2. Di frontend (`useMemo`), `mapStatusToUiCondition(asset.status)` memeriksa nilai field JSON `status`.
3. Hanya jika `asset.status` bernilai `'rusak_berat'`, fungsi mengembalikan `'Rusak'` dan variabel `counts.rusak` bertambah `1`.
4. Nilai `counts.rusak` ditampilkan pada kartu **Rusak**.

---

## 4. Contoh Respons JSON Aktual API

### A. Respons `GET /api/assets?page=1&per_page=100` (`AssetController::index`)

```json
{
  "success": true,
  "message": "Daftar aset berhasil diambil.",
  "data": [
    {
      "id": 12,
      "asset_code": "AST-00012",
      "name": "Laptop Dell Latitude 5430",
      "status": "baik",
      "status_label": "Baik",
      "category": {
        "id": 1,
        "code": "LPT",
        "name": "Laptop"
      },
      "location": {
        "id": 3,
        "name": "Ruang IT HO",
        "building_floor": "Lantai 2"
      },
      "person": {
        "id": 5,
        "nip": "199201012020011001",
        "name": "Budi Santoso",
        "department": "IT Infrastructure",
        "email": null,
        "phone": null
      },
      "specifications": {
        "brand": "Dell",
        "ram": "16GB"
      },
      "procurement_date": "2025-08-15",
      "notes": null,
      "qr_token": "550e8400-e29b-41d4-a716-446655440000",
      "primary_photo": {
        "id": 4,
        "photo_url": "http://127.0.0.1:8000/storage/assets/laptop.jpg",
        "caption": "Tampak depan",
        "is_primary": true
      },
      "photos_count": 1,
      "created_at": "2026-11-24T09:15:00+00:00",
      "updated_at": "2026-11-24T09:15:00+00:00"
    }
  ],
  "meta": {
    "current_page": 1,
    "per_page": 100,
    "total": 12,
    "last_page": 1
  }
}
```

### B. Respons `GET /api/assets/{id}` (`AssetController::show` — untuk `recent_histories`)

```json
{
  "success": true,
  "message": "Detail aset berhasil diambil.",
  "data": {
    "id": 12,
    "asset_code": "AST-00012",
    "name": "Laptop Dell Latitude 5430",
    "status": "baik",
    "status_label": "Baik",
    "recent_histories": [
      {
        "id": 25,
        "action": "status_changed",
        "action_label": "Perubahan Status",
        "user": {
          "id": 1,
          "name": "Admin IT",
          "email": "admin@ho.local"
        },
        "changes": {
          "status": {
            "old": "maintenance",
            "new": "baik"
          }
        },
        "notes": "Status kondisi aset diubah dari 'maintenance' menjadi 'baik'.",
        "created_at": "2026-12-01T10:30:00+00:00"
      }
    ],
    "created_at": "2026-11-24T09:15:00+00:00",
    "updated_at": "2026-12-01T10:30:00+00:00"
  }
}
```

---

## 5. Kamus Pemetaan: Variabel Frontend ↔ Field JSON ↔ Kolom Database

| Konsep | Variabel / State Frontend (`DashboardPage.jsx`) | Field JSON API (`AssetResource` / `AssetHistoryResource`) | Kolom & Tabel Database (MySQL) |
|---|---|---|---|
| Daftar seluruh aset aktif | `allAssets` | `data[]` (`GET /api/assets`) | `assets.*` (`WHERE deleted_at IS NULL`) |
| Kode & Nama Aset | `asset.asset_code`, `asset.name` | `asset_code`, `name` | `assets.asset_code`, `assets.name` |
| Kondisi / Status Aset | `counts.baik`, `counts.perawatan`, `counts.rusak`, `selectedCondition` | `status` (`baik`, `disimpan`, `maintenance`, `rusak_ringan`, `rusak_berat`) | `assets.status` (`enum`) |
| Bulan Penambahan Aset | `monthlyBars[].key`, `monthlyBars[].count` | `created_at` (ISO 8601) | `assets.created_at` (`timestamp`) |
| Nama Lokasi Aset | `asset.location?.name` | `location.name` | `locations.name` (via `assets.location_id`) |
| Foto Utama Aset | `asset.primary_photo?.photo_url` | `primary_photo.photo_url` | `asset_photos.photo_path` (`WHERE is_primary = 1`) |
| Riwayat Mutasi Aset | `activities[].action`, `activities[].changes`, `activities[].timestamp` | `recent_histories[].action`, `changes`, `created_at` | `asset_histories.action`, `changes`, `created_at` |
| Aktor Perubahan | `activities[].userName` | `recent_histories[].user.name` | `users.name` (via `asset_histories.user_id`) |
| Riwayat Scan QR Admin | `activities[]` (dari `getScanHistory()`) | *Tidak ada dari API* | *Browser `localStorage` (`bkl_riwayat_scan`)* |
