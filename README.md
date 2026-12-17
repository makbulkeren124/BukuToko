# BukuToko — Buku Log Harian Barang Masuk & Keluar

**BukuToko** adalah aplikasi web pencatatan log harian barang masuk, barang keluar, dan rekap pembayaran toko (Tunai & Transfer) yang dirancang untuk menggantikan buku tulis log manual. Antarmukanya dibuat ringan, responsif di desktop maupun ponsel, dan nyaman dipakai seharian dengan palet warna hangat (*Warm Minimalist*).

---

## 1. Masalah yang Diselesaikan

Pencatatan transaksi toko secara manual di buku tulis bergaris memiliki beberapa kendala operasional di lapangan:

1. **Risiko Kehilangan & Kerusakan Data:** Buku fisik rentan sobek, terkena cairan, atau hilang sehingga arsip transaksi sulit diselamatkan.
2. **Pencarian Riwayat Lambat:** Mencari transaksi berdasarkan tanggal, nama barang, tujuan pengiriman, atau nama pengirim transfer membutuhkan waktu lama karena harus membolak-balik halaman buku.
3. **Rekapitulasi Manual:** Menghitung total barang keluar, barang masuk, total uang tunai, dan total transfer per periode harus dijumlahkan ulang secara manual dengan kalkulator.
4. **Pola Pencatatan Lapangan yang Spesifik:**
   - Satu tanggal sering memuat banyak transaksi beruntun.
   - Satuan barang bervariasi (`Unit`, `Set`, `Dos`, `Pcs`, `Lusin`, atau satuan custom).
   - Pada barang **KELUAR** (terbeli pelanggan), harga dan metode pembayaran wajib dicatat (termasuk catatan khusus seperti `DP 1 Jt`), sedangkan pada barang **MASUK** (dari supplier) harga dan pembayaran sering kosong.
   - Kolom alamat memiliki konteks ganda: tujuan pengantaran / `Ambil Sendiri` untuk barang **KELUAR**, dan nama supplier / asal barang untuk barang **MASUK**.

---

## 2. Solusi & Fitur Utama

### Buku Besar Digital & Tampilan Responsif
- **Tabel Log Desktop:** Menampilkan urutan kolom sesuai alur buku tulis: `Tanggal | Nama Barang | Jumlah | Status | Harga | Alamat / Asal | Pembayaran | Aksi`.
- **Kartu Log Mobile (`< 768px`):** Tabel otomatis berubah menjadi kartu vertikal yang rapi tanpa perlu *horizontal scroll*, dilengkapi tombol *floating* **`+ Catat Barang`**.
- **Auto-Hide Header:** Navbar atas otomatis tersembunyi ke atas saat halaman di-scroll ke bawah dan muncul kembali saat di-scroll ke atas untuk memberi ruang baca lebih luas.
- **Skeleton Screen Loader:** Saat data dimuat atau filter diganti, halaman menampilkan kerangka (*skeleton*) yang meniru struktur asli kartu ringkasan dan tabel/kartu log untuk mencegah pergeseran tata letak (*layout shift*).

### Form Pencatatan Cepat (`Catat Barang`)
- **Segmented Control Status:** Toggle jelas antara **`Keluar (Terbeli)`** dan **`Masuk (Stok Toko)`**.
- **Pengunci Tanggal (`Terkunci` / `Kunci`):** Mempertahankan tanggal yang dipilih saat melakukan input beruntun (*batch entry*) dengan tombol **`Simpan & Tambah Lagi`**.
- **Autocomplete Nama Barang:** Memberikan saran ketik dari riwayat `nama_barang` yang sudah pernah dicatat.
- **Preset Satuan & Bank:** Pilihan cepat satuan (`Unit`, `Set`, `Dos`, `Pcs`, `Lusin`) serta bank transfer (`BRI`, `BNI`, `Mandiri`, `BCA`, `BSI`, `Bank Sulselbar`) yang tetap bisa diketik manual.
- **Shortcut `Ambil Sendiri`:** Pengisian alamat satu klik ketika pembeli mengambil barang langsung di toko.
- **Logika Kondisional & Pembersihan Otomatis:** Kolom *Bank Transfer* dan *Transfer Dari Mana* hanya muncul dan wajib diisi saat memilih **Transfer**; jika berpindah ke **Tunai** atau **Tidak Ada**, nilainya otomatis dibersihkan menjadi `NULL`.
- **Notifikasi Toast Otomatis:** Setelah simpan, edit, atau hapus data, muncul kartu notifikasi melayang (*floating toast*) singkat dengan indikator progres yang otomatis menghilang tanpa mengganggu alur kerja.

### Ringkasan, Filter & Ekspor
- **4 Kartu Ringkasan Interaktif (`SummaryStrip`):** Menampilkan *Barang Keluar (Terbeli)*, *Barang Masuk Toko*, *Total Pembayaran Tunai*, dan *Total Pembayaran Transfer*. Mengklik salah satu kartu langsung memfilter tabel di bawahnya dan melakukan *smooth scroll* ke daftar data.
- **Filter & Pencarian Cepat:** Filter tanggal (`Hari Ini`, `Pilih Tanggal`, `Semua Data`), filter status (`Semua`, `Keluar`, `Masuk`), filter metode pembayaran (`Semua`, `Tunai`, `Transfer`), serta pencarian kata kunci pada nama barang, alamat, bank, pengirim transfer, dan catatan.
- **Ekspor Laporan (`.xlsx` & `.csv`):** Mengunduh data terfilter dalam format Excel (`.xlsx` via generator OOXML internal) maupun `.csv` (UTF-8 BOM agar karakter terbaca rapi di Microsoft Excel).

### Autentikasi & OpenGraph
- **Supabase Authentication:** Login menggunakan **Email & Password** yang dikelola melalui Supabase Auth (`auth.users`), disimpan di HTTP-only cookies dengan *auto-refresh token* di `proxy.ts`.
- **OpenGraph & Web Manifest:** Dilengkapi metadata `og:*`, `twitter:*`, ikon aplikasi (`/icon.png`), dan `manifest.webmanifest`, serta mengizinkan crawler pratinjau tautan (seperti WhatsApp) membaca metadata secara langsung tanpa terhalang redirect login.

---

## 3. Tech Stack

| Lapisan | Teknologi |
| :--- | :--- |
| **Framework** | [Next.js](https://nextjs.org) `16.5.1` (App Router, Turbopack, Cache Components, Partial Prefetching) |
| **UI Library** | React `19.3.1` & TypeScript `^5` |
| **Styling & Font** | Tailwind CSS `4.3.3` (`@tailwindcss/turbopack`), `@fontsource/plus-jakarta-sans` `^5.3.1` (self-hosted) |
| **Ikon** | `lucide-react` `^1.92.0` |
| **Backend & Database** | Supabase PostgreSQL & Supabase Auth (`@supabase/supabase-js` `^2.120.1`) |
| **Ekspor Excel/CSV** | Generator OOXML `.xlsx` native berbasis Node.js `node:zlib` (`lib/xlsx.ts`) & CSV UTF-8 BOM |
| **Package Manager** | `pnpm@11.8.0` |
| **Linting & Type Check** | ESLint `^10` (`eslint-config-next` `16.5.1`) & `tsc --noEmit` |

---

## 4. Struktur Proyek

```text
├── app/
│   ├── api/
│   │   ├── auth/
│   │   │   ├── login/route.ts          # POST login ke Supabase Auth + set HTTP-only cookies
│   │   │   └── logout/route.ts         # POST logout + revoke token + hapus cookies
│   │   ├── health/route.ts             # GET cek koneksi Supabase & tabel transactions
│   │   └── transactions/
│   │       ├── route.ts                # GET daftar transaksi + suggestions, POST transaksi baru
│   │       ├── [id]/route.ts           # PUT ubah transaksi, DELETE hapus transaksi
│   │       ├── summary/route.ts        # GET ringkasan qty & nominal tunai/transfer
│   │       └── export/route.ts         # GET unduh laporan .xlsx / .csv sesuai filter
│   ├── login/page.tsx                  # Halaman login split-layout responsif + background.webp
│   ├── globals.css                     # Token warna Warm Minimalist, shimmer & animasi toast
│   ├── layout.tsx                      # RootLayout, font Plus Jakarta Sans, metadata dasar
│   ├── manifest.ts                     # Web App Manifest (/manifest.webmanifest)
│   └── page.tsx                        # Entry workspace + generateMetadata OpenGraph dinamis
├── components/
│   ├── DeleteConfirmModal.tsx          # Dialog konfirmasi hapus transaksi
│   ├── SiTokoWorkspace.tsx             # Workspace utama (header, filter, toast, modal, tabel)
│   ├── SummaryStrip.tsx                # 4 kartu ringkasan interaktif
│   ├── ToastNotification.tsx           # Floating toast card dengan auto-dismiss
│   ├── TransactionModal.tsx            # Modal tambah/edit transaksi kondisional
│   ├── TransactionTable.tsx            # Tabel desktop & kartu log mobile
│   └── WorkspaceSkeleton.tsx           # Skeleton screen untuk summary, tabel, dan halaman
├── lib/
│   ├── auth.ts                         # Helper Supabase Auth, verifikasi & refresh session cookies
│   ├── format.ts                       # Formatter Rupiah, tanggal DD/MM/YYYY, tanggal lokal/WITA
│   ├── metadata.ts                     # Helper OpenGraph, Twitter Card & deteksi bot WhatsApp
│   ├── supabase.ts                     # Client Supabase server/auth, filter query & pemetaan error
│   ├── transactions-server.ts          # Parser filter URL & kalkulasi summary server-side
│   ├── types.ts                        # TypeScript types & preset satuan/bank
│   ├── validation.ts                   # Validasi bisnis & pembersihan otomatis data transfer
│   └── xlsx.ts                         # Generator file Excel (.xlsx) zero-dependency
├── public/
│   ├── background.webp                 # Latar belakang ilustrasi halaman login
│   ├── icon.png                        # Logo utama, favicon & gambar OpenGraph (1536x1024)
│   └── icon.webp                       # Aset logo format WebP
├── scripts/
│   └── seed-transactions.mjs           # Script Node.js pengisi data awal barang masuk/keluar
├── supabase/
│   ├── schema.sql                      # DDL tabel transactions, constraint, indeks, trigger, RLS & GRANT
│   └── seed.sql                        # SQL pengisi data awal untuk Supabase SQL Editor
├── proxy.ts                            # Proteksi route Next.js 16, refresh token & bypass crawler OG
├── next.config.ts                      # Konfigurasi Next.js (cacheComponents & partialPrefetching)
└── .env.example                        # Contoh variabel environment yang dibutuhkan
```

---

## 5. Skema Database (`supabase/schema.sql`)

Seluruh log dicatat pada tabel `public.transactions` dengan aturan integritas langsung di level database:

- **`status`:** Hanya `'KELUAR'` atau `'MASUK'`.
- **`jumlah`:** Bilangan bulat `> 0` disertai `satuan` (default `'Unit'`).
- **`chk_keluar_details`:** Saat `status = 'KELUAR'`, kolom `harga` dan `metode_pembayaran` wajib terisi (`NOT NULL`).
- **`chk_transfer_details`:** Saat `metode_pembayaran = 'TRANSFER'`, kolom `bank_transfer` dan `pengirim_transfer` wajib terisi dan tidak boleh kosong.
- **Keamanan (RLS + `service_role`):** Row Level Security diaktifkan pada `public.transactions` tanpa *policy* publik untuk `anon`, sehingga akses database hanya berjalan melalui API Routes server-side Next.js menggunakan `SUPABASE_SECRET_KEY` (dengan `GRANT USAGE ON SCHEMA public TO service_role` dan `GRANT ALL PRIVILEGES ON TABLE public.transactions TO service_role`).

---

## 6. Dokumentasi API Routes

Semua endpoint `/api/transactions*` dan `/api/health` dilindungi oleh sesi Supabase Auth (`401 Unauthorized` jika belum login).

| Method & Endpoint | Deskripsi | Query / Body Utama |
| :--- | :--- | :--- |
| `POST /api/auth/login` | Login ke Supabase Auth dan menyimpan token di HTTP-only cookies | `{ email, password }` |
| `POST /api/auth/logout` | Mencabut sesi Supabase Auth dan menghapus cookies | — |
| `GET /api/health` | Mengecek kesiapan konfigurasi dan keterhubungan tabel `transactions` | — |
| `GET /api/transactions` | Mengambil daftar transaksi terurut (`tanggal DESC, created_at DESC`) | `tanggal`, `start_date`, `end_date`, `status`, `metode_pembayaran`, `search`, `include_suggestions=1` |
| `POST /api/transactions` | Menyimpan transaksi baru dengan validasi aturan bisnis | Payload transaksi (`TransactionPayload`) |
| `PUT /api/transactions/:id` | Memperbarui data transaksi berdasarkan UUID | Payload transaksi (`TransactionPayload`) |
| `DELETE /api/transactions/:id` | Menghapus transaksi berdasarkan UUID | — |
| `GET /api/transactions/summary` | Mengambil total qty keluar, qty masuk, nominal tunai, dan transfer | `tanggal`, `start_date`, `end_date`, `search` |
| `GET /api/transactions/export` | Mengunduh file laporan terfilter | `format=xlsx\|csv` + parameter filter |

---

## 7. Panduan Setup & Menjalankan Lokal

### 1. Prasyarat
- **Node.js** v20+ (disarankan v22+)
- **pnpm** v11+
- Proyek **Supabase** aktif

### 2. Instalasi Dependensi
```bash
pnpm install
```

### 3. Konfigurasi Environment (`.env.local`)
Salin `.env.example` menjadi `.env.local`, lalu isi nilainya dari **Supabase Dashboard → Project Settings → Data API / API Keys**:

```env
# URL publik aplikasi untuk OpenGraph (isi saat deploy agar preview WhatsApp memakai domain publik)
NEXT_PUBLIC_SITE_URL=https://bukutoko.domainanda.com

# Supabase Configuration (Auth & Database)
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
SUPABASE_SECRET_KEY=sb_secret_...
```

### 4. Setup Database & Akun Login di Supabase
1. Buka **Supabase Dashboard → SQL Editor**, jalankan seluruh isi file [`supabase/schema.sql`](./supabase/schema.sql) untuk membuat tabel `public.transactions`, indeks, trigger `updated_at`, RLS, serta izin `GRANT` untuk `service_role`.
2. Buka **Supabase Dashboard → Authentication → Users**, klik **Add user → Create new user**, masukkan **Email** dan **Password** admin/kasir toko, lalu pastikan **Auto Confirm User** dicentang.
   *(Opsional: tambahkan `{"full_name": "Nama Admin"}` pada User Metadata agar nama tampil di navbar).*

### 5. Mengisi Data Awal (Opsional)
Anda dapat mengisi 9 data contoh barang masuk & keluar menggunakan salah satu cara berikut:
- **Via CLI (Node.js):**
  ```bash
  pnpm seed
  ```
  Atau untuk menghapus data lama lalu mengisi ulang data awal:
  ```bash
  pnpm seed -- --reset
  ```
- **Via SQL Editor:** Jalankan isi file [`supabase/seed.sql`](./supabase/seed.sql).

### 6. Menjalankan Aplikasi & Pemeriksaan Kode
```bash
# Menjalankan server development
pnpm dev

# Memeriksa TypeScript & ESLint
pnpm exec tsc --noEmit
pnpm lint

# Membangun & menjalankan mode production
pnpm build
pnpm start
```

Buka [http://localhost:3000](http://localhost:3000) di browser — Anda akan diarahkan ke `/login` untuk masuk dengan akun Supabase Auth yang sudah dibuat.

---

## 8. Design System Ringkas

Aplikasi menerapkan tema *Warm Minimalist / Clean Ledger* ([`design_system_ui_guidelines_sitoko.md`](./design_system_ui_guidelines_sitoko.md)) untuk menghindari kelelahan mata:

| Peran | HEX | Kegunaan |
| :--- | :--- | :--- |
| Latar Utama | `#FAF9F6` | Latar halaman (*Alabaster*) |
| Permukaan Kartu & Header | `#F3F2EE` | Kartu ringkasan, filter bar, navbar, kartu mobile (*Warm Gray*) |
| Permukaan Input & Modal | `#FDFCFA` | Kolom input, dropdown, toast card |
| Teks Utama | `#2D2D2A` | Judul, nama barang, nominal (*Charcoal*) |
| Aksen Primer (*Sage Green*) | `#4A6B5D` | Tombol utama (`+ Catat Barang`, `Simpan`), tab aktif `KELUAR`, chip `Ambil Sendiri` |
| Aksen Sekunder (*Muted Blue*) | `#3B6E8C` | Tombol `Export Excel/CSV`, aksi edit, tab aktif `MASUK`, sorotan `Transfer` |
| Tipografi Angka | `tabular-nums` | Menjaga kolom tanggal, jumlah, dan harga sejajar rapi |
