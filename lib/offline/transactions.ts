import { buildTransactionCsvContent } from '@/lib/export';
import { computeTransactionSummary } from '@/lib/summary';
import type {
  LocalTransactionRecord,
  TransactionFilters,
  TransactionRow,
  TransactionSummary,
} from '@/lib/types';
import {
  getOfflineDb,
  isIndexedDbAvailable,
  saveWorkspaceMetadata,
} from './db';

function toSyncedRecord(row: TransactionRow): LocalTransactionRecord {
  return {
    ...row,
    syncStatus: 'SYNCED',
  };
}

function mergeDistinctSuggestions(
  primary: string[],
  secondary: string[]
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of [...primary, ...secondary]) {
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }

  return result.slice(0, 150);
}

/**
 * Menyimpan snapshot transaksi penuh dari server ke IndexedDB tanpa menimpa
 * transaksi yang masih memiliki operasi antrean lokal (PENDING/PROCESSING/FAILED/CONFLICT).
 */
export async function cacheServerSnapshot(
  serverRows: TransactionRow[],
  serverSuggestions: string[]
): Promise<void> {
  if (!isIndexedDbAvailable()) return;

  const db = await getOfflineDb();
  const tx = db.transaction(
    ['transactions', 'syncQueue', 'suggestions'],
    'readwrite'
  );

  const txStore = tx.objectStore('transactions');
  const queueStore = tx.objectStore('syncQueue');
  const suggestionsStore = tx.objectStore('suggestions');

  const queuedItems = await queueStore.getAll();
  const queuedTxIds = new Set(queuedItems.map((item) => item.transactionId));

  const existingLocalRows = await txStore.getAll();
  const serverIds = new Set(serverRows.map((row) => row.id));

  // Hapus salinan lokal lama yang sudah dihapus di server dan tidak sedang diantrekan
  for (const localRow of existingLocalRows) {
    if (!serverIds.has(localRow.id) && !queuedTxIds.has(localRow.id)) {
      await txStore.delete(localRow.id);
    }
  }

  // Perbarui atau tambah baris server untuk transaksi yang tidak punya antrean aktif
  for (const row of serverRows) {
    if (!queuedTxIds.has(row.id)) {
      await txStore.put(toSyncedRecord(row));
    }
  }

  const localNames = existingLocalRows
    .filter((r) => !r.localDeleted)
    .map((r) => r.nama_barang);
  const mergedSuggestions = mergeDistinctSuggestions(
    serverSuggestions,
    localNames
  );

  await suggestionsStore.put({
    key: 'itemSuggestions',
    items: mergedSuggestions,
    updatedAt: new Date().toISOString(),
  });

  await tx.done;

  await saveWorkspaceMetadata({
    initialized: true,
    lastSyncedAt: new Date().toISOString(),
  });
}

export async function addSuggestionLocally(namaBarang: string): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const trimmed = namaBarang.trim();
  if (!trimmed) return;

  const db = await getOfflineDb();
  const current = await db.get('suggestions', 'itemSuggestions');
  const merged = mergeDistinctSuggestions([trimmed], current?.items ?? []);
  await db.put('suggestions', {
    key: 'itemSuggestions',
    items: merged,
    updatedAt: new Date().toISOString(),
  });
}

export async function getLocalSuggestions(): Promise<string[]> {
  if (!isIndexedDbAvailable()) return [];
  const db = await getOfflineDb();
  const record = await db.get('suggestions', 'itemSuggestions');
  const rows = await db.getAll('transactions');
  const rowNames = rows
    .filter((r) => !r.localDeleted)
    .map((r) => r.nama_barang);

  return mergeDistinctSuggestions(record?.items ?? [], rowNames);
}

export function filterLocalTransactions(
  rows: LocalTransactionRecord[],
  filters: TransactionFilters
): LocalTransactionRecord[] {
  const searchLower = filters.search?.trim().toLowerCase() || '';

  return rows
    .filter((row) => {
      if (row.localDeleted) return false;

      if (filters.tanggal && filters.tanggal !== 'ALL') {
        if (row.tanggal !== filters.tanggal) return false;
      } else {
        if (filters.start_date && row.tanggal < filters.start_date) {
          return false;
        }
        if (filters.end_date && row.tanggal > filters.end_date) {
          return false;
        }
      }

      if (filters.status === 'KELUAR' || filters.status === 'MASUK') {
        if (row.status !== filters.status) return false;
      }

      if (
        filters.metode_pembayaran === 'TUNAI' ||
        filters.metode_pembayaran === 'TRANSFER'
      ) {
        if (row.metode_pembayaran !== filters.metode_pembayaran) return false;
      }

      if (searchLower) {
        const haystacks = [
          row.nama_barang,
          row.alamat,
          row.pengirim_transfer ?? '',
          row.bank_transfer ?? '',
          row.catatan ?? '',
        ];
        const matched = haystacks.some((val) =>
          val.toLowerCase().includes(searchLower)
        );
        if (!matched) return false;
      }

      return true;
    })
    .sort((a, b) => {
      if (a.tanggal !== b.tanggal) {
        return b.tanggal.localeCompare(a.tanggal);
      }
      return b.created_at.localeCompare(a.created_at);
    });
}

export async function queryLocalTransactions(
  filters: TransactionFilters
): Promise<LocalTransactionRecord[]> {
  if (!isIndexedDbAvailable()) return [];
  const db = await getOfflineDb();
  const allRows = await db.getAll('transactions');
  return filterLocalTransactions(allRows, filters);
}

export async function computeLocalSummary(
  filters: TransactionFilters
): Promise<TransactionSummary> {
  const filtered = await queryLocalTransactions({
    tanggal: filters.tanggal,
    start_date: filters.start_date,
    end_date: filters.end_date,
    search: filters.search,
  });
  return computeTransactionSummary(filtered);
}

export function buildLocalCsvContent(rows: LocalTransactionRecord[]): string {
  return buildTransactionCsvContent(rows);
}

