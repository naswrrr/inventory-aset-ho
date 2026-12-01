# BUSINESS PROCESS MODEL AND NOTATION (BPMN)
## ARSITEKTUR PROSES BISNIS SISTEM INVENTARIS ASET HO
**Project:** Inventaris Aset Kantor Operasional (HO)  
**Dokumen Induk:** `docs/diagram/BPMN_PROSES_INVENTARIS_ASET_HO.md`  
**Standar Notasi:** BPMN 2.0 (Business Process Model and Notation)  
**Dokumen Terkait:**
- `BPMN_PENGELOLAAN_ASET_ADMIN_IT.md` (Alur Terproteksi Admin IT)
- `BPMN_PUBLIC_QR_SCAN.md` (Alur Publik Pemindaian QR Code)
- `ERD_INVENTARIS_ASET_HO.md` (Struktur Basis Data Aktual)
**Status Evaluasi:** FINAL & TERVERIFIKASI  
**Tanggal Penyusunan:** 30 November 2026  

---

## 1. Peta Keseluruhan Proses Bisnis (End-to-End Overview)

Sistem Inventaris Aset Kantor Operasional (HO) dirancang untuk memisahkan secara tegas antara dua zona akses bisnis:
1. **Zona Terproteksi (Admin IT):** Pengelolaan terpusat atas seluruh siklus hidup aset, data master penunjang, dokumentasi foto fisik, dan audit trail mutasi aset. Seluruh proses di zona ini mewajibkan otentikasi Sanctum Bearer Token.
2. **Zona Publik (Guest / Karyawan Umum):** Akses cepat berbasis web kamera smartphone untuk memverifikasi keabsahan, lokasi, dan penanggung jawab fisik aset melalui stiker QR Code tanpa kewajiban login.

---

## 2. Diagram BPMN Global: Siklus Hidup Aset Kantor Operasional

Diagram kolaborasi tingkat tinggi (Collaboration Diagram) ini memetakan interaksi menyeluruh dari saat aset didaftarkan pertama kali hingga dipindai di lapangan:

```mermaid
flowchart TD
    %% Events
    startPengadaan((Start Event:<br>Pengadaan Unit Aset Baru))
    startPemeriksaan((Start Event:<br>Pemeriksaan Unit di Ruangan))
    endSiklusAset((End Event:<br>Aset Tercatat & Terlabeli QR))
    endAuditVerified((End Event:<br>Verifikasi Fisik Selesai))

    %% Pool Admin IT
    subgraph POOL_ADMIN_LIFECYCLE ["POOL: PENGELOLAAN INTERNAL & SIKLUS HIDUP ASET (ADMIN IT)"]
        T_LoginAdmin["1. Login Sesi Admin IT (Sanctum Token)"]
        T_SetupMaster["2. Verifikasi/Input Master Data (Kategori, Lokasi, PIC)"]
        T_DaftarAset["3. Registrasi Aset Baru (Input Atribut, Spek JSON)"]
        T_AutoQR["4. Sistem Otomatis Generate UUID v4 (qr_token)"]
        T_UploadFotoAset["5. Unggah Foto Fisik & Set Foto Utama (is_primary)"]
        T_CetakQR["6. Cetak Stiker QR Code & Tempelkan pada Fisik Unit"]
        T_MutasiAsetBaru["7. Mutasi Status / Relokasi Ruangan / Alih PIC"]
        T_AutoAudit["8. Perekaman Otomatis Riwayat Mutasi ke asset_histories"]
    end

    %% Pool Public Guest
    subgraph POOL_PUBLIC_SCAN ["POOL: PEMERIKSAAN & SCANNING LAPANGAN (PENGGUNA UMUM / GUEST)"]
        T_ScanKamera["A. Pindai Stiker QR Fisik via Kamera Smartphone"]
        T_AksesPublicAPI["B. Akses Endpoint /api/public/scan/{qr_token}"]
        T_ThrottleValidate["C. Validasi Throttle IP & Format UUID v4"]
        T_TampilDetailPublik["D. Tampilkan Profil Publik, PIC, Lokasi, & Foto Unit"]
    end

    %% Inter-Pool Collaboration Flows
    startPengadaan --> T_LoginAdmin
    T_LoginAdmin --> T_SetupMaster
    T_SetupMaster --> T_DaftarAset
    T_DaftarAset --> T_AutoQR
    T_AutoQR --> T_UploadFotoAset
    T_UploadFotoAset --> T_CetakQR
    T_CetakQR --> endSiklusAset

    %% Hubungan ke Lapangan
    T_CetakQR -. "Stiker Ditempelkan ke Aset Fisik" .-> T_ScanFisikUnit["Fisik Aset di Ruangan Kantor"]
    startPemeriksaan --> T_ScanKamera
    T_ScanFisikUnit --> T_ScanKamera
    T_ScanKamera --> T_AksesPublicAPI
    T_AksesPublicAPI --> T_ThrottleValidate
    T_ThrottleValidate --> T_TampilDetailPublik
    T_TampilDetailPublik --> endAuditVerified

    %% Mutasi Lanjutan
    endSiklusAset -. "Jika Terjadi Kerusakan / Pindah Meja" .-> T_MutasiAsetBaru
    T_MutasiAsetBaru --> T_AutoAudit
```

---

## 3. Matriks Perbandingan Proses Bisnis: Admin IT vs Publik

| Parameter Proses | Zona Internal (Admin IT) | Zona Publik (Pengguna / Tamu) |
|---|---|---|
| **Aktor Utama** | Administrator IT | Seluruh Karyawan / Auditor Lapangan / Tamu |
| **Kebutuhan Login** | **Wajib** (Email, Password terenkripsi) | **Bebas Login** (Tanpa otentikasi) |
| **Mekanisme Keamanan** | Sanctum Bearer Token + `EnsureAccountIsActive` | IP Rate Limiter `throttle:60,1` + Regex UUID v4 |
| **Tingkat Akses Data** | Baca, Tulis, Ubah, Hapus (CRUD Lengkap) | Baca Terbatas (*Read-Only Sanitized*) |
| **Informasi yang Ditampilkan** | Seluruh atribut aset, harga pengadaan, catatan internal, log kronologis mutasi | Kode aset, nama unit, kategori, nama lokasi, nama PIC, dan galeri foto |
| **Pencatatan Audit Trail** | Otomatis mencatat setiap penambahan & mutasi aset | Tidak mencatat mutasi (hanya menyajikan data terkini) |
| **Penanganan Berkas Foto** | Upload file multipart, kompresi, penetapan *primary photo*, dan hapus foto | Menampilkan URL foto utama dan foto pendukung |
| **Proteksi Integritas Data** | Foreign Key constraint: `RESTRICT` pada Kategori/Lokasi | Filter otomatis aset yang terhapus (*SoftDeletes*) |

---

## 4. Penjelasan Notasi Standar BPMN 2.0 yang Digunakan

Seluruh diagram dalam dokumentasi ini mematuhi standar **BPMN 2.0**:
1. **Start Event (Lingkaran Garis Tipis):** Menandakan pemicu awal dimulainya suatu alur bisnis (misal: Admin membuka halaman login atau pengguna mengarahkan kamera ke QR Code).
2. **End Event (Lingkaran Garis Tebal):** Menandakan titik akhir dari suatu rantai proses (misal: sesi berhasil tersimpan, token terbit, atau tampilan profil aset tersaji).
3. **Activity / Task (Kotak Persegi Panjang Berujung Membulat):**
   - **User Task:** Tindakan yang dieksekusi secara manual oleh pengguna (misal: mengisi formulir, menekan tombol hapus).
   - **Service Task:** Proses komputasi otomatis yang ditangani oleh backend Laravel atau basis data (misal: validasi FormRequest, hash matching, generation UUID, DB transaction).
4. **Exclusive Gateway (Simbol Belah Ketupat / Diamond bertanda X):** Percabangan keputusan eksklusif di mana hanya satu jalur keluar yang dipilih berdasarkan kondisi logika (misal: kredensial valid vs salah, entitas berelasi aset vs tidak berelasi).
5. **Pool & Lanes (Kolam & Jalur Renang):** Pemisahan batas tanggung jawab (*separation of concerns*) antara aktor manusia, sistem API aplikasi, dan penyimpanan data.
6. **Sequence Flow (Garis Panah Solid):** Urutan langkah eksekusi aktivitas di dalam pool yang sama.
7. **Message / Data Association Flow (Garis Panah Putus-Putus):** Alur transfer pesan atau data fisik lintas pool.
