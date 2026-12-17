-- Data awal (seed) barang masuk & keluar untuk BukuToko
-- Dapat dijalankan langsung di Supabase Dashboard -> SQL Editor

INSERT INTO public.transactions (
  tanggal,
  nama_barang,
  jumlah,
  satuan,
  status,
  harga,
  alamat,
  metode_pembayaran,
  bank_transfer,
  pengirim_transfer,
  catatan
) VALUES
  -- Barang MASUK (Stok Toko)
  (CURRENT_DATE - INTERVAL '2 days', 'Lemari Besi 120 Aktif', 60, 'Unit', 'MASUK', NULL, 'Hiloki Aset', NULL, NULL, NULL, NULL),
  (CURRENT_DATE - INTERVAL '2 days', 'Sofa 3.2.1 Turky Coklat', 4, 'Set', 'MASUK', NULL, 'Surya Baru', NULL, NULL, NULL, NULL),
  (CURRENT_DATE - INTERVAL '1 day', 'Meja Kantor 1/2 Biro', 10, 'Unit', 'MASUK', 4500000, 'Jalas Indah', 'TUNAI', NULL, NULL, 'Lunas saat barang tiba'),
  (CURRENT_DATE, 'Rak Arsip Besi 5 Susun', 12, 'Unit', 'MASUK', NULL, 'Surya Baru', NULL, NULL, NULL, NULL),

  -- Barang KELUAR (Terbeli Pelanggan)
  (CURRENT_DATE - INTERVAL '1 day', 'Sofa 3.2.1 Turky Coklat', 1, 'Set', 'KELUAR', 4300000, 'Rujab Sekda', 'TRANSFER', 'BSI', 'a.n. Bapak Ahmad', NULL),
  (CURRENT_DATE - INTERVAL '1 day', 'Kursi Direktur Jaring', 3, 'Unit', 'KELUAR', 2550000, 'Polda', 'TUNAI', NULL, NULL, NULL),
  (CURRENT_DATE, 'Lemari Besi 120 Aktif', 2, 'Unit', 'KELUAR', 3200000, 'SD 1 Mamuju', 'TRANSFER', 'Bank Sulselbar', 'a.n. Bendahara SD 1', 'DP 1 Jt'),
  (CURRENT_DATE, 'Meja Kantor 1/2 Biro', 1, 'Unit', 'KELUAR', 950000, 'Ambil Sendiri', 'TUNAI', NULL, NULL, NULL),
  (CURRENT_DATE, 'Rak Arsip Besi 5 Susun', 2, 'Unit', 'KELUAR', 1900000, 'Pelabuhan Ferry', 'TRANSFER', 'BRI', 'a.n. Ibu Hj. Siti', 'Titip kirim sore');

