# Design System & UI Guidelines: bukuToko

**Versi Dokumen:** 1.0  
**Nama Produk:** bukuToko  
**Karakter Visual:** Warm Minimalist, Clean Ledger, Ergonomic & Eye-Friendly  
**Referensi Operasional:** Digitalisasi Buku Log Harian Barang Masuk & Keluar

---

## 1. Filosofi Desain

Aplikasi **bukuToko** digunakan oleh admin/kasir toko dalam durasi kerja yang panjang sepanjang hari. Oleh karena itu, pendekatan desain difokuskan pada **kenyamanan visual (_low eye-strain_)** dan **kejelasan pemindaian data tabular** layaknya membaca buku catatan kertas berkualitas tinggi, menghindari warna putih murni (`#FFFFFF`) yang menyilaukan serta hitam pekat (`#000000`) yang terlalu tajam.

Prinsip utama desain:

1. **Hangat & Tenang (_Warm & Calm_):** Menggunakan nuansa kertas alabaster dan abu-abu hangat sebagai dasar antarmuka.
2. **Hierarki Tanpa Garis Kaku:** Membedakan area kerja, ringkasan, dan formulir menggunakan perbedaan tingkat kehangatan latar belakang dibanding garis batas (_border_) yang tebal.
3. **Kejelasan Status Sekilas:** Perbedaan antara barang **KELUAR (Terbeli)** dan **MASUK (Stok Toko)** serta metode pembayaran **Tunai** vs **Transfer** harus langsung terbaca dalam satu lirikan.

---

## 2. Sistem Warna (Color System)

### 2.1. Palet Warna Utama (Core Palette)

| Peran Warna                        | Nama Token         | Kode HEX  | Penggunaan Utama                                                                                                  |
| :--------------------------------- | :----------------- | :-------- | :---------------------------------------------------------------------------------------------------------------- |
| **Latar Belakang Utama**           | `--bg-primary`     | `#FAF9F6` | Latar belakang utama halaman (_Alabaster / Off-White_), ramah di mata untuk penggunaan seharian.                  |
| **Latar Belakang Kartu / Sidebar** | `--bg-surface`     | `#F3F2EE` | Latar belakang kartu ringkasan (_summary cards_), sidebar navigasi, header tabel, dan panel filter (_Warm Gray_). |
| **Latar Belakang Elevasi / Modal** | `--bg-elevated`    | `#FDFCFA` | Permukaan modal form input dan baris tabel saat disentuh kursor (_hover_).                                        |
| **Teks Utama**                     | `--text-primary`   | `#2D2D2A` | Judul halaman, nama barang, nominal harga, dan isi data utama (_Charcoal_).                                       |
| **Teks Sekunder**                  | `--text-secondary` | `#63625D` | Label kolom, sub-teks pengirim transfer, dan keterangan pendukung.                                                |
| **Teks Non-Aktif / Placeholder**   | `--text-muted`     | `#96948E` | Teks _placeholder_ pada kolom pencarian, tanda `-` pada kolom kosong, dan teks non-aktif.                         |
| **Garis Batas Halus**              | `--border-subtle`  | `#E4E2DC` | Garis pemisah tipis antar baris tabel (_hairline divider_) agar menyerupai garis buku log tanpa terasa berat.     |

### 2.2. Warna Aksen & Interaksi (Accent Colors)

Untuk warna aksen utama, **bukuToko** menggunakan **Sage Green (`#4A6B5D`)** sebagai warna aksi primer yang selaras dengan nuansa hangat _Alabaster_, dan **Muted Blue (`#3B6E8C`)** sebagai aksen sekunder untuk elemen informatif/tautan.

| Peran Aksen                | Nama Token                 | Kode HEX  | Penggunaan                                                                                                     |
| :------------------------- | :------------------------- | :-------- | :------------------------------------------------------------------------------------------------------------- |
| **Aksen Primer (Default)** | `--accent-primary`         | `#4A6B5D` | Tombol utama (`+ Catat Transaksi`, `Simpan Data`), indikator tab aktif, dan _focus ring_ input (_Sage Green_). |
| **Aksen Primer Hover**     | `--accent-primary-hover`   | `#3D594D` | Keadaan tombol utama saat diarahkan kursor (_hover_).                                                          |
| **Aksen Primer Lembut**    | `--accent-primary-soft`    | `#E8EFEA` | Latar belakang _chip_ pilihan cepat seperti tombol **`Ambil Sendiri`**.                                        |
| **Aksen Sekunder**         | `--accent-secondary`       | `#3B6E8C` | Tombol sekunder (`Ekspor Excel/CSV`), tautan edit data, dan sorotan informasi bank (_Muted Blue_).             |
| **Aksen Sekunder Hover**   | `--accent-secondary-hover` | `#305A73` | Keadaan tombol sekunder saat diarahkan kursor (_hover_).                                                       |
| **Aksen Sekunder Lembut**  | `--accent-secondary-soft`  | `#E6EEF2` | Latar belakang lembut untuk sorotan filter aktif.                                                              |

### 2.3. Warna Semantik Status Barang & Pembayaran

Warna status dirancang agar tetap harmonis dengan tema _Warm Gray_ dan _Charcoal_ (tidak mencolok/neon):

| Kategori               | Status               | Latar Badge | Teks Badge | Keterangan Visual                                                                              |
| :--------------------- | :------------------- | :---------- | :--------- | :--------------------------------------------------------------------------------------------- |
| **Status Barang**      | `KELUAR` (Terbeli)   | `#E6EFEA`   | `#365447`  | Menandakan barang terjual/keluar dari toko (nuansa Sage lembut).                               |
| **Status Barang**      | `MASUK` (Masuk Toko) | `#EFECE4`   | `#6E5A38`  | Menandakan barang masuk dari supplier ke toko (nuansa Ochre/Sand hangat).                      |
| **Pembayaran**         | `TUNAI`              | `#ECEBE6`   | `#2D2D2A`  | Badge netral hangat untuk pembayaran tunai langsung.                                           |
| **Pembayaran**         | `TRANSFER`           | `#E4EDF2`   | `#2F5870`  | Badge biru lembut (_Muted Blue tint_) disertai nama Bank & Pengirim di bawahnya.               |
| **Peringatan / Hapus** | `DANGER`             | `#F5E6E4`   | `#8F3D38`  | Tombol hapus baris transaksi dan pesan validasi error (misal: Bank wajib diisi saat Transfer). |

---

## 3. Tipografi (Typography)

### 3.1. Keluarga Font

- **Font Utama (UI & Teks):** `Plus Jakarta Sans` atau `Inter` (Sans-serif modern dengan keterbacaan tinggi pada layar desktop maupun ponsel).
- **Font Angka & Nominal (Tabular Numbers):** Menggunakan fitur CSS `font-variant-numeric: tabular-nums;` pada kolom **Tanggal**, **Jumlah**, dan **Harga** agar deretan angka rata kanan secara presisi seperti kolom akuntansi pada buku log.

### 3.2. Skala Ukuran Huruf

| Elemen                            | Ukuran              | Ketebalan        | Tinggi Baris | Warna                                          |
| :-------------------------------- | :------------------ | :--------------- | :----------- | :--------------------------------------------- |
| **Judul Aplikasi (`bukuToko`)**   | `20px` (`1.25rem`)  | `700` (Bold)     | `1.3`        | `#2D2D2A`                                      |
| **Judul Modal / Section**         | `18px` (`1.125rem`) | `600` (SemiBold) | `1.4`        | `#2D2D2A`                                      |
| **Angka Ringkasan (Summary)**     | `22px` (`1.375rem`) | `700` (Bold)     | `1.2`        | `#2D2D2A`                                      |
| **Header Kolom Tabel**            | `12px` (`0.75rem`)  | `600` (SemiBold) | `1.4`        | `#63625D` (Uppercase, letter-spacing `0.04em`) |
| **Isi Data Tabel**                | `14px` (`0.875rem`) | `400` / `500`    | `1.5`        | `#2D2D2A`                                      |
| **Sub-teks (Nama Pengirim Bank)** | `12px` (`0.75rem`)  | `400` (Regular)  | `1.4`        | `#63625D`                                      |

---

## 4. Tata Letak & Komponen Utama

### 4.1. Struktur Halaman (Workspace Layout)

1. **Top Navigation Bar:**
   - Latar belakang `#F3F2EE` (_Warm Gray_) dengan garis bawah halus `1px solid #E4E2DC`.
   - Kiri: Logo teks **bukuToko** dengan aksen titik `#4A6B5D`.
   - Kanan: Tombol ekspor data (`#3B6E8C`) dan tombol utama **`+ Catat Transaksi`** (`#4A6B5D` dengan teks `#FAF9F6`).
2. **Summary Cards (Kartu Ringkasan Harian):**
   - 4 kartu sejajar di atas tabel dengan latar `#F3F2EE`, sudut membulat `10px`, tanpa bayangan berat (_flat elevation_).
   - Menampilkan: _Barang Keluar_, _Barang Masuk_, _Total Tunai (Rp)_, dan _Total Transfer (Rp)_.
3. **Filter & Search Bar:**
   - Input pencarian dan dropdown filter menggunakan latar `#FDFCFA` dengan border `1px solid #E4E2DC`. Saat aktif (_focus_), border berubah menjadi `#4A6B5D`.
4. **Tabel Log Harian (Buku Besar Digital):**
   - Header tabel menggunakan latar `#F3F2EE` dengan teks `#63625D`.
   - Baris tabel menggunakan latar `#FAF9F6` dengan pemisah baris `1px solid #E4E2DC` (menyerupai garis buku catatan).
   - Saat kursor diarahkan ke baris (_hover_), latar berubah lembut ke `#F3F2EE`.
   - Kolom **Harga** dan **Jumlah** rata kanan; kolom lainnya rata kiri.

### 4.2. Desain Modal Input (`+ Catat Transaksi`)

- **Latar Modal:** `#FAF9F6` dengan _backdrop_ gelap transparan lembut (`rgba(45, 45, 42, 0.35)`).
- **Toggle Status (`KELUAR` vs `MASUK`):**
  - Menggunakan _segmented control_ dengan latar wadah `#F3F2EE`.
  - Tab aktif **`KELUAR (Terbeli)`** disorot dengan latar `#4A6B5D` dan teks `#FAF9F6`.
  - Tab aktif **`MASUK (Masuk Toko)`** disorot dengan latar `#3B6E8C` dan teks `#FAF9F6`.
- **Tombol Cepat `Ambil Sendiri`:**
  - Ditempatkan tepat di dalam/samping kolom **Alamat**. Berbentuk _pill button_ dengan latar `#E8EFEA` dan teks `#4A6B5D`. Sekali klik langsung mengisi teks `Ambil Sendiri`.
- **Panel Kondisional Transfer:**
  - Saat radio/tombol **`Transfer`** dipilih, muncul kotak berlatar `#F3F2EE` dengan garis kiri aksen `3px solid #3B6E8C` yang berisi dropdown **Nama Bank** dan input **Transfer Dari Mana (Nama Pengirim)**.

---

## 5. Token CSS Siap Pakai (CSS Variables)

```css
:root {
  /* Backgrounds */
  --bg-primary: #faf9f6; /* Off-White / Alabaster */
  --bg-surface: #f3f2ee; /* Warm Gray (Cards / Sidebar / Table Header) */
  --bg-elevated: #fdfcfa; /* Input fields & Modal surface */

  /* Typography */
  --text-primary: #2d2d2a; /* Charcoal */
  --text-secondary: #63625d; /* Muted Charcoal */
  --text-muted: #96948e; /* Placeholder / Empty dash */

  /* Borders */
  --border-subtle: #e4e2dc; /* Warm hairline border */
  --border-focus: #4a6b5d; /* Sage Green focus ring */

  /* Accents */
  --accent-sage: #4a6b5d; /* Primary Button & Active State */
  --accent-sage-hover: #3d594d;
  --accent-sage-soft: #e8efea;

  --accent-blue: #3b6e8c; /* Secondary Action & Transfer Highlight */
  --accent-blue-hover: #305a73;
  --accent-blue-soft: #e6eef2;

  /* Semantic Badges */
  --badge-keluar-bg: #e6efea;
  --badge-keluar-text: #365447;
  --badge-masuk-bg: #efece4;
  --badge-masuk-text: #6e5a38;
  --danger-bg: #f5e6e4;
  --danger-text: #8f3d38;
}
```

---

## 6. Responsivitas & Aksesibilitas

1. **Kontras Warna (WCAG AA Compliant):**
   - Teks `#2D2D2A` di atas latar `#FAF9F6` memiliki rasio kontras **13.4:1** (sangat mudah dibaca tanpa silau).
   - Teks putih `#FAF9F6` di atas tombol `#4A6B5D` memiliki rasio kontras **5.8:1**, dan di atas `#3B6E8C` memiliki rasio kontras **5.4:1** (keduanya memenuhi standar aksesibilitas AA).
2. **Tampilan Mobile (< 768px):**
   - Tabel log otomatis bertransformasi menjadi susunan kartu vertikal berlatar `#F3F2EE` dengan jarak antar kartu `12px` di atas latar `#FAF9F6`.
   - Tombol **`+ Catat Transaksi`** berubah menjadi _floating action button_ di pojok kanan bawah dengan warna `#4A6B5D` agar mudah dijangkau ibu jari.
