# BUSINESS PROCESS MODEL AND NOTATION (BPMN)
## PEMINDAIAN QR CODE DAN AKSES INFORMASI PUBLIK ASET
**Project:** Inventaris Aset Kantor Operasional (HO)  
**Dokumen:** `docs/diagram/BPMN_PUBLIC_QR_SCAN.md`  
**Standar Notasi:** BPMN 2.0 (Business Process Model and Notation)  
**Aktor / Pool:** Pengguna Umum (Tamu) & Layanan Publik QR Scan  
**Metode Analisis:** 100% Berdasarkan Implementasi Aktual `PublicAssetScanController`, `PublicAssetScanResource`, dan `routes/api.php`  
**Status Evaluasi:** FINAL & TERVERIFIKASI  
**Tanggal Penyusunan:** 30 November 2026  

---

## 1. Ruang Lingkup dan Deskripsi Proses

Diagram BPMN ini memodelkan proses bisnis pemindaian stiker fisik QR Code aset yang ditempelkan pada perangkat kantor (laptop, printer, proyektor, meja kerja, kendaraan dinas) oleh **Pengguna Umum / Karyawan (Guest)** tanpa memerlukan autentikasi atau akun Admin IT:

### Karakteristik Utama Alur Publik:
1. **Bebas Login (Unauthenticated Access):** Pengguna tidak perlu memasukkan email atau kata sandi; informasi dapat diakses secara instan dari kamera ponsel pintar atau aplikasi pemindai QR.
2. **Perlindungan Laju Akses (Rate Limiting):** Dilindungi middleware `throttle:60,1` untuk mencegah penyerangan *brute-force* atau *denial of service* (maksimal 60 request per menit per alamat IP).
3. **Validasi Sintaksis UUID v4 Mandiri:** Sistem memeriksa pola token 36 karakter menggunakan ekspresi reguler (regex) sebelum mengeksekusi kueri ke basis data untuk menghemat *resource* server.
4. **Penyaringan Integritas Data (Soft-Deleted Shield):** Aset yang telah dihapus secara logis (*soft-deleted*) secara otomatis tidak ditampilkan dan mengembalikan respons HTTP 404 seragam.
5. **Sanitasi Informasi Sensitif (`PublicAssetScanResource`):** Menampilkan nama aset, kode aset, kategori, penempatan ruangan saat ini, PIC penanggung jawab, dan galeri foto. Data sensitif seperti harga pengadaan, catatan internal IT, serta log audit mutasi lengkap disembunyikan dari publik.

---

## 2. Diagram BPMN: Pemindaian QR Code oleh Pengguna Umum

Diagram berikut dimodelkan menggunakan swimlanes (Pool & Lanes) formal:
- **Lane 1: Pengguna Umum / Smartphone Scanner** (Kamera, Web Browser Seluler)
- **Lane 2: Public API Gateway & Controller** (`PublicAssetScanController` & Middleware)
- **Lane 3: Database MySQL & Media Storage** (Kueri Aset, Relasi, dan File Foto)

```mermaid
flowchart TD
    %% Events
    startScan((Start Event<br>Pengguna Memindai QR Code Fisik))
    endSuccessPublic((End Event<br>Informasi Aset Ditampilkan di HP))
    endRateLimit((End Event<br>Akses Terblokir Sementara / 429))
    endNotFound((End Event<br>Aset Tidak Ditemukan / 404))

    %% Pool & Lanes
    subgraph POOL_PUBLIC ["POOL: LAYANAN SCAN QR PUBLIK ASET INVENTARIS HO"]

        subgraph LANE_GUEST ["LANE: Pengguna Umum / Smartphone (Mobile Browser)"]
            T_ScanFisik["Task: Pindai Label QR Code pada Fisik Aset"]
            T_BukaURL["Task: Browser Mengakses URL /scan/{qrToken}"]
            T_TampilData["Task: Menampilkan Profil Publik Aset & Galeri Foto"]
            T_Tampil404["Task: Menampilkan Pesan Aset Tidak Ditemukan / QR Rusak"]
            T_Tampil429["Task: Menampilkan Pesan Terlalu Banyak Permintaan"]
        end

        subgraph LANE_API_PUBLIC ["LANE: Backend Public API (PublicAssetScanController)"]
            T_CheckPublicThrottle["Service Task: Periksa Throttle IP (Maks 60 req/menit)"]
            GW_PublicThrottle{"Exclusive Gateway:<br>Limit Terpenuhi?"}
            T_ValidateUUID["Service Task: Validasi Format UUID v4 (Regex 36 Karakter)"]
            GW_ValidUUID{"Exclusive Gateway:<br>Format Valid?"}
            T_QueryPublicAsset["Service Task: Kueri Aset Aktif (WHERE qr_token = ?)"]
            GW_AssetFound{"Exclusive Gateway:<br>Aset Ditemukan & Tidak Soft-Deleted?"}
            T_TransformResource["Service Task: Sanitasi Atribut via PublicAssetScanResource"]
            T_SendResponse["Service Task: Kirim JSON Respons HTTP 200 OK"]
        end

        subgraph LANE_DB_PUBLIC ["LANE: Database MySQL & Storage"]
            DB_AssetQuery[("Kueri: assets WHERE deleted_at IS NULL")]
            DB_EagerLoad[("Eager Load: category, location, person, photos")]
            FS_ServePhoto[("Disk Public: Serve Foto Utama & Dokumentasi")]
        end

    end

    %% Sequence Flows
    startScan --> T_ScanFisik
    T_ScanFisik --> T_BukaURL
    T_BukaURL --> T_CheckPublicThrottle
    
    T_CheckPublicThrottle --> GW_PublicThrottle
    GW_PublicThrottle -- "Ya: Melebihi Batas (429)" --> T_Tampil429
    T_Tampil429 --> endRateLimit
    
    GW_PublicThrottle -- "Tidak: Dalam Batas (Lolos)" --> T_ValidateUUID
    T_ValidateUUID --> GW_ValidUUID
    
    GW_ValidUUID -- "Tidak Valid (Bukan UUID)" --> T_Tampil404
    GW_ValidUUID -- "Valid (Pola UUID v4)" --> T_QueryPublicAsset
    
    T_QueryPublicAsset --> DB_AssetQuery
    DB_AssetQuery --> GW_AssetFound
    
    GW_AssetFound -- "Tidak Ditemukan / Soft-Deleted" --> T_Tampil404
    T_Tampil404 --> endNotFound
    
    GW_AssetFound -- "Ditemukan" --> DB_EagerLoad
    DB_EagerLoad --> FS_ServePhoto
    FS_ServePhoto --> T_TransformResource
    T_TransformResource --> T_SendResponse
    T_SendResponse --> T_TampilData
    T_TampilData --> endSuccessPublic
```

---

## 3. Rincian Teknis Alur Pemindaian Publik

### 3.1. Deteksi Fisik dan Redirection URL
1. **Label Fisik:** Setiap unit aset ditempelkan stiker berisikan QR Code yang merepresentasikan URL unik:
   `https://inventaris.office.local/scan/{qr_token}`
2. **Dekode Token:** Kamera smartphone memindai QR Code dan membuka URL tersebut melalui peramban seluler (Mobile Web Browser).
3. **Pemisahan Jalur:** Permintaan diteruskan ke endpoint API publik backend:
   `GET /api/public/scan/{qr_token}`

### 3.2. Lapisan Pengamanan & Validasi Cepat (Fast-Failing)
1. **Rate Limiting (`throttle:60,1`):**  
   Mencegah bot atau script yang melakukan scraping otomatis data aset. Jika IP memanggil lebih dari 60 kali per menit, sistem merespons HTTP `429 Too Many Requests`.
2. **Validasi Format UUID v4 (`/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i`):**  
   Jika token yang dikirim bukan format UUID v4 standar (misal: teks acak, SQL injection string, atau ID numerik), sistem langsung mengembalikan status HTTP `404 Not Found` seketika tanpa melakukan query pencarian ke tabel database.

### 3.3. Pengambilan Data & Eager Loading
1. **Filter Status Aktif:** Kueri dilakukan dengan menyertakan klausa bawaan `SoftDeletes`. Aset yang telah dihapus logis (`deleted_at IS NOT NULL`) secara otomatis diabaikan.
2. **Eager Loading Terpilih:**
   ```php
   Asset::query()
       ->with([
           'category:id,name',
           'location:id,name,building_floor',
           'person:id,name,department',
           'photos' => fn ($q) => $q->orderBy('is_primary', 'desc')->orderBy('id', 'asc'),
       ])
       ->where('qr_token', $qr_token)
       ->first();
   ```
   Hanya kolom-kolom publik esensial yang diambil dari tabel relasi guna mengoptimalkan penggunaan memori dan kecepatan respons API.

### 3.4. Transformasi Data Publik (`PublicAssetScanResource`)
Struktur data JSON yang disajikan kepada publik diformat secara ketat:
```json
{
  "success": true,
  "message": "Informasi publik aset berhasil diambil.",
  "data": {
    "asset_code": "AST-KOMP-2026-001",
    "name": "Laptop Dell Latitude 5430",
    "status": "baik",
    "category": {
      "id": 1,
      "name": "Komputer & Laptop"
    },
    "location": {
      "id": 2,
      "name": "Ruang IT Support",
      "building_floor": "Lantai 2"
    },
    "person": {
      "id": 4,
      "name": "Ahmad Fauzi",
      "department": "Divisi TI"
    },
    "photos": [
      {
        "id": 12,
        "photo_url": "http://inventaris.local/storage/asset-photos/dell-front.jpg",
        "caption": "Tampak Depan",
        "is_primary": true
      }
    ]
  }
}
```
**Atribut yang Dieliminasi Demi Keamanan:**
- Nilai harga pengadaan (*procurement cost*).
- Riwayat audit mutasi detail (*audit logs*).
- Informasi user Admin IT pencatat data.
- Kolom catatan internal IT (*internal notes*).
