export type TransactionStatus = 'KELUAR' | 'MASUK';
export type PaymentMethod = 'TUNAI' | 'TRANSFER';

export interface TransactionRow {
  id: string;
  tanggal: string; // YYYY-MM-DD
  nama_barang: string;
  jumlah: number;
  satuan: string;
  status: TransactionStatus;
  harga: number | null;
  alamat: string;
  metode_pembayaran: PaymentMethod | null;
  bank_transfer: string | null;
  pengirim_transfer: string | null;
  catatan: string | null;
  created_at: string;
  updated_at: string;
}

export interface TransactionPayload {
  tanggal: string;
  nama_barang: string;
  jumlah: number;
  satuan: string;
  status: TransactionStatus;
  harga: number | null;
  alamat: string;
  metode_pembayaran: PaymentMethod | null;
  bank_transfer: string | null;
  pengirim_transfer: string | null;
  catatan: string | null;
}

export interface TransactionSummary {
  total_keluar_qty: number;
  total_keluar_count: number;
  total_masuk_qty: number;
  total_masuk_count: number;
  total_tunai: number;
  total_transfer: number;
}

export interface TransactionFilters {
  tanggal?: string;
  start_date?: string;
  end_date?: string;
  status?: string;
  metode_pembayaran?: string;
  search?: string;
}

export const SATUAN_PRESETS = ['Unit', 'Set', 'Dos', 'Pcs', 'Lusin'] as const;

export const BANK_PRESETS = [
  'BRI',
  'BNI',
  'Mandiri',
  'BCA',
  'BSI',
  'Bank Sulselbar',
] as const;

