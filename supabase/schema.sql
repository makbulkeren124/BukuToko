-- Skema Database siToko (PostgreSQL / Supabase)
-- Jalankan script ini di Supabase Dashboard -> SQL Editor

CREATE TABLE IF NOT EXISTS public.transactions (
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

  -- Validasi integritas data pembayaran transfer (PRD 5.2 & 7.2)
  CONSTRAINT chk_transfer_details CHECK (
    (
      metode_pembayaran = 'TRANSFER'
      AND bank_transfer IS NOT NULL
      AND length(trim(bank_transfer)) > 0
      AND pengirim_transfer IS NOT NULL
      AND length(trim(pengirim_transfer)) > 0
    )
    OR
    (metode_pembayaran IS DISTINCT FROM 'TRANSFER')
  ),

  -- Validasi integritas barang KELUAR wajib memiliki harga & metode pembayaran (PRD 3.1)
  CONSTRAINT chk_keluar_details CHECK (
    (status = 'KELUAR' AND harga IS NOT NULL AND metode_pembayaran IS NOT NULL)
    OR
    (status = 'MASUK')
  )
);

-- Indeks untuk mempercepat pencarian dan filter harian
CREATE INDEX IF NOT EXISTS idx_transactions_tanggal ON public.transactions(tanggal DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_status ON public.transactions(status);
CREATE INDEX IF NOT EXISTS idx_transactions_nama_barang ON public.transactions(nama_barang);

-- Trigger otomatis untuk memperbarui updated_at saat row diubah
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_transactions_updated_at ON public.transactions;
CREATE TRIGGER trg_transactions_updated_at
  BEFORE UPDATE ON public.transactions
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Aktifkan Row Level Security (RLS) sesuai praktik keamanan Supabase
-- Karena seluruh akses database dilakukan lewat API Routes server-side Next.js
-- menggunakan Secret Key (sb_secret_...), akses publik langsung melalui Publishable Key diblokir.
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

-- Pastikan role service_role memiliki izin akses penuh ke schema public dan tabel transactions
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON TABLE public.transactions TO service_role;

