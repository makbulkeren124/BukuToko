import 'server-only';
import type {
  TransactionFilters,
  TransactionRow,
  TransactionSummary,
} from './types';

export function parseTransactionFilters(
  searchParams: URLSearchParams
): TransactionFilters {
  const tanggal = searchParams.get('tanggal')?.trim() || undefined;
  const start_date = searchParams.get('start_date')?.trim() || undefined;
  const end_date = searchParams.get('end_date')?.trim() || undefined;
  const status = searchParams.get('status')?.trim().toUpperCase() || undefined;
  const metode_pembayaran =
    searchParams.get('metode_pembayaran')?.trim().toUpperCase() || undefined;
  const search = searchParams.get('search')?.trim() || undefined;

  return {
    tanggal,
    start_date,
    end_date,
    status,
    metode_pembayaran,
    search,
  };
}

export function computeTransactionSummary(
  rows: Pick<
    TransactionRow,
    'status' | 'jumlah' | 'harga' | 'metode_pembayaran'
  >[]
): TransactionSummary {
  let total_keluar_qty = 0;
  let total_keluar_count = 0;
  let total_masuk_qty = 0;
  let total_masuk_count = 0;
  let total_tunai = 0;
  let total_transfer = 0;

  for (const row of rows) {
    const qty = Number(row.jumlah) || 0;
    const price = typeof row.harga === 'number' ? row.harga : Number(row.harga) || 0;

    if (row.status === 'KELUAR') {
      total_keluar_qty += qty;
      total_keluar_count += 1;
    } else if (row.status === 'MASUK') {
      total_masuk_qty += qty;
      total_masuk_count += 1;
    }

    if (row.metode_pembayaran === 'TUNAI' && row.harga !== null) {
      total_tunai += price;
    } else if (row.metode_pembayaran === 'TRANSFER' && row.harga !== null) {
      total_transfer += price;
    }
  }

  return {
    total_keluar_qty,
    total_keluar_count,
    total_masuk_qty,
    total_masuk_count,
    total_tunai,
    total_transfer,
  };
}

