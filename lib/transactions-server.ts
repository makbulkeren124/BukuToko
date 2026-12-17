import 'server-only';
import { computeTransactionSummary } from './summary';
import type { TransactionFilters } from './types';

export { computeTransactionSummary };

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
