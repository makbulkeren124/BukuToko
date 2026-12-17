# Product Requirements Document (PRD): bukuToko

**Versi Dokumen:** 1.0 (MVP)  
**Nama Produk:** bukuToko  
**Jenis Sistem:** Aplikasi Web Pencatatan Log Barang & Transaksi Harian (Desktop & Mobile Responsive)  
**Referensi Operasional:** Digitalisasi Buku Log Harian Barang Masuk & Keluar

---

## 1. Latar Belakang & Tujuan Produk

### 1.1. Masalah Operasional Saat Ini

Saat ini pencatatan aktivitas keluar-masuk barang dan pembayaran di toko dilakukan secara manual pada buku tulis bergaris. Metode manual ini memiliki beberapa kendala operasional:

1. **Risiko Kehilangan & Kerusakan Data:** Buku fisik rentan sobek, terkena cairan, atau hilang.
2. **Kesulitan Pencarian Riwayat:** Mencari transaksi spesifik berdasarkan tanggal, nama pembeli/alamat pengiriman, atau rincian bank transfer membutuhkan waktu lama karena harus membolak-balik halaman buku.
3. **Rekapitulasi Manual:** Menghitung total pemasukan tunai, total transfer per bank, dan jumlah barang keluar-masuk harian harus dijumlahkan secara manual dengan kalkulator.

### 1.2. Tujuan Produk (**bukuToko**)

Membangun aplikasi web **bukuToko** yang sederhana, cepat, dan meniru alur pencatatan buku tulis yang sudah biasa digunakan oleh admin/kasir toko. Aplikasi ini **hanya berfokus pada pencatatan inti** tanpa kerumitan fitur akuntansi atau gudang yang tidak diperlukan.

### 1.3. Analisis Pola Pencatatan Lapangan (Berdasarkan Buku Log)

Agar aplikasi benar-benar terpakai di lapangan dan tidak ditinggalkan kembali ke buku tulis, sistem **bukuToko** wajib mengakomodasi pola nyata berikut:

1. **Satu Tanggal untuk Banyak Transaksi:** Admin sering mencatat beberapa barang sekaligus dalam satu tanggal yang sama (contoh: `7/1/26`, `8/1/26`, `22/1/26`).
2. **Satuan Barang Bervariasi:** Kuantitas tidak selalu angka tunggal (`1`, `2`, `10`), melainkan kadang menggunakan satuan khusus seperti `1 SET` atau dos.
3. **Kolom Harga & Pembayaran Bersifat Kondisional:**
   - Pada barang **KELUAR** (terbeli pelanggan), harga dan metode pembayaran wajib dicatat (termasuk catatan khusus jika terjadi pembayaran bertahap seperti `DP 1 JT`).
   - Pada barang **MASUK** (stok datang ke toko dari supplier seperti _Surya Baru_ atau _Hiloki Aset_), harga beli dan metode pembayaran sering tidak diisi/dicoret karena hanya mencatat fisik barang masuk.
4. **Konteks Alamat Ganda:**
   - Jika status **KELUAR**: Kolom alamat diisi tujuan pengiriman barang (contoh: _Rujab Sekda_, _Polda_, _SD 1 Mamuju_, _Pelabuhan Ferry_) atau keterangan **`Ambil Sendiri`** jika pembeli membawa barang langsung dari toko.
   - Jika status **MASUK**: Kolom alamat diisi nama supplier atau tempat pengambilan barang masuk (contoh: _Surya Baru_, _Hiloki Aset_, _Jalas Indah_).

---

## 2. Ruang Lingkup Produk (Product Scope)

### 2.1. Fitur Utama (In-Scope — Versi 1.0)

1. **Tabel Log Harian Utama (Buku Besar Digital):** Menampilkan kolom persis seperti urutan buku log:
   - Tanggal Barang Masuk/Keluar
   - Nama Barang
   - Jumlah Barang
   - Status Barang (`KELUAR` / `MASUK`)
   - Harga Barang
   - Alamat Tempat Ambil / Tujuan Kirim (`Ambil Sendiri` atau alamat spesifik)
   - Metode Pembayaran (`Tunai` atau `Transfer`)
   - Rincian Bank & Pengirim Transfer (muncul khusus jika memilih `Transfer`)
2. **Form Input Transaksi Cepat (Quick Entry):** Mendukung input satuan maupun input beruntun (_batch_) dalam satu tanggal yang sama.
3. **Logika Kondisional Pembayaran Transfer:** Jika memilih **Transfer**, sistem mewajibkan pengisian **Nama Bank** dan **Transfer Dari Mana (Nama Pengirim / Rekening Asal)**.
4. **Pencarian & Penyaringan Data (Filter):** Filter berdasarkan tanggal, status (`Keluar` / `Masuk`), metode pembayaran (`Tunai` / `Transfer`), serta pencarian kata kunci bebas.
5. **Ringkasan Harian Otomatis (Summary Bar):** Menampilkan total barang keluar, total barang masuk, total uang tunai, dan total uang transfer sesuai filter tanggal yang dipilih.
6. **Ekspor Laporan (CSV/Excel):** Mengunduh catatan transaksi sesuai periode tanggal yang dipilih untuk arsip pemilik toko.

### 2.2. Di Luar Ruang Lingkup (Out-of-Scope — Versi 1.0)

- Perhitungan sisa stok otomatis (_inventory stock card_ / manajemen gudang multi-rak).
- Sistem kasir barcode scanner dan cetak struk thermal.
- Laporan akuntansi laba-rugi, neraca, dan manajemen utang-piutang otomatis.
- Manajemen multi-cabang dan pembagian hak akses bertingkat yang kompleks.

---

## 3. Spesifikasi Fungsional & Aturan Bisnis

### 3.1. Definisi Kolom & Validasi Data

Setiap entri pencatatan pada **bukuToko** memiliki spesifikasi atribut sebagai berikut:

| No  | Nama Field                | Kode Field          | Tipe Data           | Wajib?      | Aturan Bisnis & Perilaku Sistem                                                                                                                                                                                                                              |
| :-- | :------------------------ | :------------------ | :------------------ | :---------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Tanggal**               | `tanggal`           | Date (`DD/MM/YYYY`) | Ya          | Default otomatis tanggal hari ini. Memiliki fitur pengunci tanggal saat input beruntun agar admin tidak perlu memilih tanggal berulang kali.                                                                                                                 |
| 2   | **Nama Barang**           | `nama_barang`       | Text                | Ya          | Nama barang yang dicatat (contoh: _Sofa 3.2.1 Turky Coklat_, _Lemari Besi 120 Aktif_). Dilengkapi fitur saran ketik (_autocomplete_) dari riwayat nama barang yang pernah diinput.                                                                           |
| 3   | **Jumlah**                | `jumlah` + `satuan` | Integer + Text      | Ya          | Angka kuantitas minimal `1` (default `1`) disertai pilihan/ketik satuan singkat (default `Unit`, pilihan cepat: `Unit`, `Set`, `Dos`, `Pcs`, `Lusin`).                                                                                                       |
| 4   | **Status Barang**         | `status`            | Enum                | Ya          | Hanya memiliki dua pilihan:<br>• **`KELUAR`**: Barang terbeli/terjual kepada pelanggan.<br>• **`MASUK`**: Barang baru masuk ke toko (dari supplier atau belanja stok).                                                                                       |
| 5   | **Harga Barang**          | `harga`             | Numeric (IDR)       | Kondisional | • **Wajib diisi** jika Status = `KELUAR`.<br>• **Opsional** jika Status = `MASUK` (jika dikosongkan, sistem menyimpan `NULL` dan menampilkan tanda `-` pada tabel).                                                                                          |
| 6   | **Alamat / Tempat Ambil** | `alamat`            | Text                | Ya          | • Jika Status = `KELUAR`: Berisi alamat pengantaran ke pembeli, atau tombol klik cepat **`Ambil Sendiri`** (artinya pembeli membeli dan mengambil barang sendiri di toko).<br>• Jika Status = `MASUK`: Berisi nama supplier atau tempat asal barang diambil. |
| 7   | **Metode Pembayaran**     | `metode_pembayaran` | Enum                | Kondisional | • **Wajib diisi** (`TUNAI` atau `TRANSFER`) jika Status = `KELUAR`.<br>• **Opsional** jika Status = `MASUK` (default `-` / tidak ada pembayaran langsung saat barang masuk, namun tetap bisa dipilih `TUNAI` atau `TRANSFER` jika dibayar saat itu juga).    |
| 8   | **Nama Bank Transfer**    | `bank_transfer`     | Text / Select       | Kondisional | **Muncul dan wajib diisi HANYA jika Metode Pembayaran = `TRANSFER`.**<br>Menyediakan pilihan cepat bank populer (`BRI`, `BNI`, `Mandiri`, `BCA`, `BSI`, `Bank Sulselbar`) serta opsi ketik manual jika bank lain.                                            |
| 9   | **Transfer Dari Mana**    | `pengirim_transfer` | Text                | Kondisional | **Muncul dan wajib diisi HANYA jika Metode Pembayaran = `TRANSFER`.**<br>Diisi nama pemilik rekening pengirim atau sumber dana transfer (contoh: _a.n. Andi Aso_, _Rekening Perusahaan_, dll).                                                               |
| 10  | **Catatan Singkat**       | `catatan`           | Text                | Opsional    | Kolom tambahan opsional untuk keterangan khusus di lapangan, seperti pembayaran bertahap (`DP 1 Jt`) atau titipan pesan pengiriman.                                                                                                                          |

### 3.2. Logika Kondisional Form (Aturan Otomatis)

1. **Perubahan Status (`KELUAR` vs `MASUK`):**
   - Saat admin memilih **`KELUAR`**, label kolom alamat berubah menjadi _"Alamat Pengiriman / Ambil Sendiri"_ dengan tombol shortcut **`Ambil Sendiri`**. Kolom _Harga_ dan _Metode Pembayaran_ menjadi wajib diisi.
   - Saat admin memilih **`MASUK`**, label kolom alamat berubah menjadi _"Asal Barang / Nama Supplier"_. Kolom _Harga_ dan _Metode Pembayaran_ menjadi opsional (boleh dikosongkan).
2. **Perubahan Metode Pembayaran (`TUNAI` vs `TRANSFER`):**
   - Saat admin memilih **`TUNAI`**, kolom _Nama Bank_ dan _Transfer Dari Mana_ disembunyikan dan nilainya dikosongkan (`NULL`).
   - Saat admin memilih **`TRANSFER`**, kolom _Nama Bank_ dan _Transfer Dari Mana_ langsung muncul di bawahnya dan wajib diisi sebelum data bisa disimpan.

---

## 4. Desain Antarmuka Pengguna (UI/UX)

### 4.1. Prinsip Desain

- **Familiar seperti Buku Tulis:** Urutan kolom tabel dari kiri ke kanan mengikuti urutan buku fisik agar mata admin langsung terbiasa tanpa pelatihan panjang.
- **Kontras Tinggi & Mudah Dibaca:** Menggunakan ukuran huruf yang jelas dengan pemisahan warna label (_badge_) yang tegas antara barang `KELUAR` dan barang `MASUK`.
- **Minim Klik:** Menyediakan tombol cepat untuk input yang paling sering berulang (seperti `Ambil Sendiri`, pilihan bank umum, dan tombol _"Simpan & Tambah Lagi di Tanggal Sama"_).

### 4.2. Struktur Halaman Utama (Single-Page Workspace)

1. **Bagian Atas (Navigation & Control Bar):**
   - Logo & Nama Website: **bukuToko**.
   - Tombol Utama: **`+ Catat Barang`** (warna biru/hijau mencolok).
   - Filter Cepat: Pemilih Tanggal (Hari Ini / Pilih Tanggal / Semua Data), Filter Status (`Semua`, `Keluar`, `Masuk`), Filter Pembayaran (`Semua`, `Tunai`, `Transfer`), dan Kotak Pencarian (_Cari nama barang, alamat, atau nama pengirim..._).
   - Tombol **`Export Excel/CSV`**.
2. **Bagian Ringkasan (Summary Strip):**
   - 4 kartu ringkas di atas tabel yang otomatis menghitung data sesuai filter aktif:
     1. **Barang Keluar (Terbeli):** Total item keluar.
     2. **Barang Masuk Toko:** Total item masuk.
     3. **Total Pembayaran Tunai:** Nominal total `Rp` dari transaksi tunai.
     4. **Total Pembayaran Transfer:** Nominal total `Rp` dari transaksi transfer.
3. **Bagian Utama (Tabel Log bukuToko):**
   - Struktur kolom tabel:
     `| Tanggal | Nama Barang | Jumlah | Status | Harga | Alamat / Asal | Pembayaran | Aksi |`
   - **Format Tampilan Kolom Pembayaran:**
     - Jika Tunai: Menampilkan badge **`Tunai`**.
     - Jika Transfer: Menampilkan badge **`Transfer - [Nama Bank]`** pada baris pertama, dan teks kecil **`Dari: [Nama Pengirim]`** pada baris kedua di bawahnya.
     - Jika Kosong (barang masuk tanpa catatan bayar): Menampilkan tanda **`-`**.
   - **Kolom Aksi:** Tombol **Edit** (ikon pensil) dan **Hapus** (ikon tempat sampah dengan dialog konfirmasi).

### 4.3. Tampilan Mobile (HP)

Jika **bukuToko** dibuka melalui ponsel oleh pemilik toko:

- Tabel otomatis menyesuaikan menjadi tampilan **Kartu Log Vertikal** yang rapi per transaksi, menampilkan Tanggal, Status, Nama Barang + Jumlah, Harga, Alamat, serta Rincian Pembayaran tanpa perlu menggeser layar ke samping.

---

## 5. Spesifikasi Teknis & Arsitektur Sistem

### 5.1. Rekomendasi Stack Teknologi (Ringan & Cepat)

- **Frontend:** React / Next.js atau HTML5 + Tailwind CSS + Alpine.js/Vanilla JS (ringan dimuat bahkan pada koneksi internet seluler yang lambat).
- **Backend & Database:** PostgreSQL (misalnya via Supabase) atau MySQL/SQLite dengan REST API sederhana.
- **Autentikasi:** Halaman login tunggal menggunakan Username & Password untuk melindungi data transaksi toko dari akses publik.

### 5.2. Skema Database (`transactions`)

```sql
CREATE TABLE transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tanggal DATE NOT NULL DEFAULT CURRENT_DATE,
  nama_barang VARCHAR(255) NOT NULL,
  jumlah INTEGER NOT NULL DEFAULT 1 CHECK (jumlah > 0),
  satuan VARCHAR(30) NOT NULL DEFAULT 'Unit',
  status VARCHAR(10) NOT NULL CHECK (status IN ('KELUAR', 'MASUK')),
  harga BIGINT NULL CHECK (harga >= 0),
  alamat TEXT NOT NULL,
  metode_pembayaran VARCHAR(15) NULL CHECK (metode_pembayaran IN ('TUNAI', 'TRANSFER')),
  bank_transfer VARCHAR(50) NULL,
  pengirim_transfer VARCHAR(150) NULL,
  catatan VARCHAR(255) NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- Validasi integritas data pembayaran transfer
  CONSTRAINT chk_transfer_details CHECK (
    (metode_pembayaran = 'TRANSFER' AND bank_transfer IS NOT NULL AND pengirim_transfer IS NOT NULL)
    OR
    (metode_pembayaran IS DISTINCT FROM 'TRANSFER')
  )
);

-- Indeks untuk mempercepat pencarian dan filter harian
CREATE INDEX idx_transactions_tanggal ON transactions(tanggal DESC);
CREATE INDEX idx_transactions_status ON transactions(status);
CREATE INDEX idx_transactions_nama_barang ON transactions(nama_barang);
```

### 5.3. Endpoint API Utama

- `GET /api/transactions` — Mengambil daftar log transaksi dengan parameter query (`tanggal`, `status`, `metode_pembayaran`, `search`).
- `GET /api/transactions/summary` — Mengambil ringkasan total item keluar, item masuk, nominal tunai, dan nominal transfer berdasarkan filter tanggal.
- `POST /api/transactions` — Menyimpan satu baris transaksi baru dengan validasi aturan bisnis.
- `PUT /api/transactions/:id` — Memperbarui data transaksi jika terjadi kesalahan ketik oleh admin.
- `DELETE /api/transactions/:id` — Menghapus baris transaksi yang salah input.
- `GET /api/transactions/export` — Mengunduh data terfilter dalam format `.csv` / `.xlsx`.

---

## 6. Alur Pengguna (User Flow)

### 6.1. Alur Mencatat Barang Keluar (Terbeli Pembeli)

1. Admin menekan tombol **`+ Catat Barang`**.
2. Memastikan **Tanggal** sudah sesuai (default hari ini).
3. Memilih status **`KELUAR`**.
4. Mengisi **Nama Barang**, **Jumlah** (misal: `1` `Unit`), dan **Harga** (misal: `4300000`).
5. Mengisi **Alamat**:
   - Jika barang diantar kurir toko $\rightarrow$ Ketik alamat pembeli (misal: _Rujab Sekda_).
   - Jika pembeli membawa barang sendiri $\rightarrow$ Klik tombol cepat **`Ambil Sendiri`**.
6. Memilih **Metode Pembayaran**:
   - Jika pembeli membayar uang tunai $\rightarrow$ Pilih **`Tunai`**, lalu klik **`Simpan`**.
   - Jika pembeli membayar transfer $\rightarrow$ Pilih **`Transfer`**, lalu pilih/ketik **Nama Bank** (misal: `BSI`) dan ketik **Transfer Dari Mana** (misal: `a.n. Bapak Ahmad`), lalu klik **`Simpan`**.

### 6.2. Alur Mencatat Barang Masuk ke Toko

1. Admin menekan tombol **`+ Catat Barang`**.
2. Memilih status **`MASUK`**.
3. Mengisi **Nama Barang** dan **Jumlah** (misal: `60` `Unit`).
4. Mengisi **Asal Barang / Supplier** pada kolom alamat (misal: _Hiloki Aset_ atau _Surya Baru_).
5. Kolom **Harga** dan **Pembayaran** dapat dibiarkan kosong (kecuali jika toko langsung membayar tunai/transfer saat barang datang).
6. Klik **`Simpan`** (atau **`Simpan & Tambah Barang Lagi`** jika ada banyak item masuk di tanggal yang sama).

---

## 7. Kriteria Penerimaan (Acceptance Criteria / QA Checklist)

1. **Tampilan Kolom Lengkap:** Tabel utama menampilkan seluruh elemen yang diminta: Tanggal, Nama Barang, Jumlah, Status (`Keluar`/`Masuk`), Harga, Alamat (`Ambil Sendiri` / alamat tujuan / asal barang), dan Pembayaran (`Tunai` / `Transfer` + Bank + Pengirim).
2. **Validasi Pembayaran Transfer:** Sistem **wajib menolak** penyimpanan apabila metode pembayaran `Transfer` dipilih tetapi kolom _Nama Bank_ atau _Transfer Dari Mana_ masih kosong.
3. **Pembersihan Data Otomatis:** Apabila admin sempat memilih `Transfer` dan mengisi nama bank, lalu menggantinya menjadi `Tunai` sebelum menyimpan, sistem memastikan data bank dan pengirim tersimpan kosong (`NULL`).
4. **Fleksibilitas Barang Masuk:** Transaksi berstatus `MASUK` dapat disimpan tanpa mengisi harga dan metode pembayaran, serta tampil rapi dengan tanda `-` pada tabel.
5. **Kemudahan Opsi Ambil Sendiri:** Tersedia tombol satu klik `Ambil Sendiri` pada form input sehingga admin tidak perlu mengetik manual setiap kali pembeli mengambil barang langsung di toko.
6. **Pencarian Akurat:** Pencarian kata kunci dapat menemukan data berdasarkan nama barang, alamat pengiriman, maupun nama pengirim/bank transfer.
