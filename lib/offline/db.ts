import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  LocalTransactionRecord,
  SyncQueueItem,
  WorkspaceMetadata,
} from '@/lib/types';

export const OFFLINE_DB_NAME = 'bukutoko-offline';
export const OFFLINE_DB_VERSION = 1;

export interface SuggestionsRecord {
  key: 'itemSuggestions';
  items: string[];
  updatedAt: string;
}

interface BukuTokoDB extends DBSchema {
  transactions: {
    key: string;
    value: LocalTransactionRecord;
    indexes: {
      by_tanggal: string;
      by_status: string;
      by_sync_status: string;
    };
  };
  syncQueue: {
    key: string;
    value: SyncQueueItem;
    indexes: {
      by_transactionId: string;
      by_status: string;
      by_createdAt: string;
    };
  };
  metadata: {
    key: string;
    value: WorkspaceMetadata;
  };
  suggestions: {
    key: string;
    value: SuggestionsRecord;
  };
}

export class OfflineStorageError extends Error {
  constructor(message: string, public readonly causeError?: unknown) {
    super(message);
    this.name = 'OfflineStorageError';
  }
}

let dbPromise: Promise<IDBPDatabase<BukuTokoDB>> | null = null;

export function isIndexedDbAvailable(): boolean {
  return typeof window !== 'undefined' && 'indexedDB' in window;
}

export function formatStorageError(err: unknown): string {
  if (err instanceof OfflineStorageError) return err.message;
  if (err && typeof err === 'object') {
    const e = err as { name?: string; message?: string };
    if (e.name === 'QuotaExceededError') {
      return 'Penyimpanan lokal perangkat penuh. Hapus cache browser atau sinkronkan transaksi terlebih dahulu.';
    }
    if (e.message) return e.message;
  }
  return 'Penyimpanan lokal IndexedDB tidak dapat diakses.';
}

export async function getOfflineDb(): Promise<IDBPDatabase<BukuTokoDB>> {
  if (!isIndexedDbAvailable()) {
    throw new OfflineStorageError(
      'Browser ini tidak mendukung IndexedDB untuk mode offline.'
    );
  }

  if (!dbPromise) {
    dbPromise = openDB<BukuTokoDB>(OFFLINE_DB_NAME, OFFLINE_DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('transactions')) {
          const txStore = db.createObjectStore('transactions', {
            keyPath: 'id',
          });
          txStore.createIndex('by_tanggal', 'tanggal');
          txStore.createIndex('by_status', 'status');
          txStore.createIndex('by_sync_status', 'syncStatus');
        }

        if (!db.objectStoreNames.contains('syncQueue')) {
          const queueStore = db.createObjectStore('syncQueue', {
            keyPath: 'id',
          });
          queueStore.createIndex('by_transactionId', 'transactionId');
          queueStore.createIndex('by_status', 'status');
          queueStore.createIndex('by_createdAt', 'createdAt');
        }

        if (!db.objectStoreNames.contains('metadata')) {
          db.createObjectStore('metadata', { keyPath: 'key' });
        }

        if (!db.objectStoreNames.contains('suggestions')) {
          db.createObjectStore('suggestions', { keyPath: 'key' });
        }
      },
      blocked() {
        console.warn('Upgrade database lokal tertunda oleh tab lain.');
      },
    }).catch((err) => {
      dbPromise = null;
      throw new OfflineStorageError(formatStorageError(err), err);
    });
  }

  return dbPromise;
}

export async function getWorkspaceMetadata(): Promise<WorkspaceMetadata> {
  const db = await getOfflineDb();
  const existing = await db.get('metadata', 'workspaceMeta');
  if (existing) return existing;

  return {
    key: 'workspaceMeta',
    dbVersion: OFFLINE_DB_VERSION,
    lastSyncedAt: null,
    accountId: null,
    accountEmail: null,
    accountName: null,
    initialized: false,
  };
}

export async function saveWorkspaceMetadata(
  patch: Partial<Omit<WorkspaceMetadata, 'key' | 'dbVersion'>>
): Promise<WorkspaceMetadata> {
  const db = await getOfflineDb();
  const current = await getWorkspaceMetadata();
  const next: WorkspaceMetadata = {
    ...current,
    ...patch,
    key: 'workspaceMeta',
    dbVersion: OFFLINE_DB_VERSION,
  };
  await db.put('metadata', next);
  return next;
}

export async function ensureAccountContext(account: {
  id?: string;
  email?: string;
  username: string;
}): Promise<{
  ready: boolean;
  hasPendingFromOtherAccount: boolean;
  previousAccountEmail?: string | null;
}> {
  if (!isIndexedDbAvailable()) {
    return { ready: false, hasPendingFromOtherAccount: false };
  }

  const db = await getOfflineDb();
  const meta = await getWorkspaceMetadata();

  if (!account.id) {
    return { ready: Boolean(meta.initialized), hasPendingFromOtherAccount: false };
  }

  if (meta.accountId && meta.accountId !== account.id) {
    const queueCount = await db.count('syncQueue');
    if (queueCount > 0) {
      return {
        ready: false,
        hasPendingFromOtherAccount: true,
        previousAccountEmail: meta.accountEmail,
      };
    }

    // Tidak ada antrean tertunda dari akun sebelumnya -> bersihkan cache akun lama
    const tx = db.transaction(
      ['transactions', 'suggestions', 'metadata'],
      'readwrite'
    );
    await tx.objectStore('transactions').clear();
    await tx.objectStore('suggestions').clear();
    await tx.objectStore('metadata').put({
      key: 'workspaceMeta',
      dbVersion: OFFLINE_DB_VERSION,
      lastSyncedAt: null,
      accountId: account.id,
      accountEmail: account.email ?? null,
      accountName: account.username,
      initialized: false,
    });
    await tx.done;
    return { ready: true, hasPendingFromOtherAccount: false };
  }

  await saveWorkspaceMetadata({
    accountId: account.id,
    accountEmail: account.email ?? meta.accountEmail,
    accountName: account.username || meta.accountName,
  });

  return { ready: true, hasPendingFromOtherAccount: false };
}

export async function clearAllOfflineData(): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = await getOfflineDb();
  const tx = db.transaction(
    ['transactions', 'syncQueue', 'metadata', 'suggestions'],
    'readwrite'
  );
  await tx.objectStore('transactions').clear();
  await tx.objectStore('syncQueue').clear();
  await tx.objectStore('metadata').clear();
  await tx.objectStore('suggestions').clear();
  await tx.done;
}

