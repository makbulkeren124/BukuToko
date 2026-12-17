-- Migrasi Tambahan: Dukungan Sinkronisasi Offline Idempoten untuk BukuToko
-- Aman dijalankan berulang kali; tidak mengubah atau menghapus data transaksi yang sudah ada.
-- Jalankan di Supabase Dashboard -> SQL Editor

CREATE TABLE IF NOT EXISTS public.sync_operations (
  operation_id UUID PRIMARY KEY,
  user_id UUID NOT NULL,
  operation_type VARCHAR(10) NOT NULL CHECK (operation_type IN ('CREATE', 'UPDATE', 'DELETE')),
  transaction_id UUID NOT NULL,
  result_transaction JSONB NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sync_operations_transaction_id
  ON public.sync_operations(transaction_id);

CREATE INDEX IF NOT EXISTS idx_sync_operations_created_at
  ON public.sync_operations(created_at DESC);

-- Aktifkan RLS dan pastikan hanya service_role backend yang memiliki akses
ALTER TABLE public.sync_operations ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON TABLE public.sync_operations TO service_role;

