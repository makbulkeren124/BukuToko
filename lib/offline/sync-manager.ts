import type { SyncOperationOutcome } from '@/app/api/transactions/sync/route';
import type { SyncQueueItem } from '@/lib/types';
import {
  getOfflineDb,
  isIndexedDbAvailable,
  saveWorkspaceMetadata,
} from './db';
import {
  getSyncQueueItems,
  recoverStaleProcessingItems,
} from './sync-queue';

const MAX_AUTO_RETRIES = 5;
const BATCH_SIZE = 20;

export interface SyncRunResult {
  ran: boolean;
  syncedCount: number;
  failedCount: number;
  conflictCount: number;
  sessionExpired: boolean;
  offline: boolean;
}

let activeSyncPromise: Promise<SyncRunResult> | null = null;

function computeBackoffMs(attempts: number): number {
  const base = 2000 * 2 ** Math.min(attempts, 6);
  return Math.min(300_000, base);
}

function isItemEligibleForSync(item: SyncQueueItem, nowMs: number): boolean {
  if (item.status === 'PENDING') return true;
  if (item.status === 'FAILED') {
    if (item.attempts >= MAX_AUTO_RETRIES) return false;
    if (item.nextRetryAt && item.nextRetryAt > nowMs) return false;
    return true;
  }
  return false;
}

async function executeSyncBatch(
  items: SyncQueueItem[]
): Promise<SyncRunResult> {
  const db = await getOfflineDb();

  // Tandai item sebagai PROCESSING dan transaksi lokal sebagai SYNCING
  {
    const tx = db.transaction(['syncQueue', 'transactions'], 'readwrite');
    const queueStore = tx.objectStore('syncQueue');
    const txStore = tx.objectStore('transactions');

    for (const item of items) {
      await queueStore.put({ ...item, status: 'PROCESSING' });
      const localTx = await txStore.get(item.transactionId);
      if (localTx) {
        await txStore.put({ ...localTx, syncStatus: 'SYNCING' });
      }
    }
    await tx.done;
  }

  let response: Response;
  try {
    response = await fetch('/api/transactions/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        operations: items.map((item) => ({
          operationId: item.operationId,
          type: item.type,
          transactionId: item.transactionId,
          payload: item.payload,
          baseUpdatedAt: item.baseUpdatedAt,
        })),
      }),
    });
  } catch {
    // Koneksi putus di tengah permintaan -> kembalikan ke FAILED dengan backoff
    const now = Date.now();
    const tx = db.transaction(['syncQueue', 'transactions'], 'readwrite');
    const queueStore = tx.objectStore('syncQueue');
    const txStore = tx.objectStore('transactions');

    for (const item of items) {
      const nextAttempts = item.attempts + 1;
      const errMsg = 'Koneksi internet terputus saat sinkronisasi.';
      await queueStore.put({
        ...item,
        status: 'FAILED',
        attempts: nextAttempts,
        nextRetryAt: now + computeBackoffMs(nextAttempts),
        lastError: errMsg,
      });

      const localTx = await txStore.get(item.transactionId);
      if (localTx) {
        await txStore.put({
          ...localTx,
          syncStatus: 'FAILED',
          syncError: errMsg,
        });
      }
    }
    await tx.done;

    return {
      ran: true,
      syncedCount: 0,
      failedCount: items.length,
      conflictCount: 0,
      sessionExpired: false,
      offline: true,
    };
  }

  if (response.status === 401) {
    // Session kedaluwarsa -> pertahankan antrean sebagai PENDING
    const tx = db.transaction(['syncQueue', 'transactions'], 'readwrite');
    const queueStore = tx.objectStore('syncQueue');
    const txStore = tx.objectStore('transactions');

    for (const item of items) {
      await queueStore.put({
        ...item,
        status: 'PENDING',
        lastError: 'Sesi login berakhir. Silakan login kembali.',
      });
      const localTx = await txStore.get(item.transactionId);
      if (localTx) {
        await txStore.put({
          ...localTx,
          syncStatus: 'PENDING',
          syncError: 'Menunggu login ulang.',
        });
      }
    }
    await tx.done;

    return {
      ran: true,
      syncedCount: 0,
      failedCount: 0,
      conflictCount: 0,
      sessionExpired: true,
      offline: false,
    };
  }

  if (!response.ok) {
    const now = Date.now();
    let serverErr = `Server error (${response.status})`;
    try {
      const errJson = (await response.json()) as { error?: string };
      if (errJson.error) serverErr = errJson.error;
    } catch {
      // Abaikan kegagalan parse JSON error
    }

    const tx = db.transaction(['syncQueue', 'transactions'], 'readwrite');
    const queueStore = tx.objectStore('syncQueue');
    const txStore = tx.objectStore('transactions');

    for (const item of items) {
      const nextAttempts = item.attempts + 1;
      await queueStore.put({
        ...item,
        status: 'FAILED',
        attempts: nextAttempts,
        nextRetryAt: now + computeBackoffMs(nextAttempts),
        lastError: serverErr,
      });
      const localTx = await txStore.get(item.transactionId);
      if (localTx) {
        await txStore.put({
          ...localTx,
          syncStatus: 'FAILED',
          syncError: serverErr,
        });
      }
    }
    await tx.done;

    return {
      ran: true,
      syncedCount: 0,
      failedCount: items.length,
      conflictCount: 0,
      sessionExpired: false,
      offline: false,
    };
  }

  const json = (await response.json()) as { results?: SyncOperationOutcome[] };
  const results = json.results ?? [];
  const outcomeByOpId = new Map(results.map((r) => [r.operationId, r]));

  let syncedCount = 0;
  let failedCount = 0;
  let conflictCount = 0;
  const now = Date.now();

  const tx = db.transaction(['syncQueue', 'transactions'], 'readwrite');
  const queueStore = tx.objectStore('syncQueue');
  const txStore = tx.objectStore('transactions');

  for (const item of items) {
    const outcome = outcomeByOpId.get(item.operationId);

    if (!outcome) {
      const nextAttempts = item.attempts + 1;
      await queueStore.put({
        ...item,
        status: 'FAILED',
        attempts: nextAttempts,
        nextRetryAt: now + computeBackoffMs(nextAttempts),
        lastError: 'Respons server tidak lengkap untuk operasi ini.',
      });
      failedCount += 1;
      continue;
    }

    if (outcome.status === 'SYNCED') {
      await queueStore.delete(item.id);
      if (item.type === 'DELETE') {
        await txStore.delete(item.transactionId);
      } else if (outcome.transaction) {
        await txStore.put({
          ...outcome.transaction,
          syncStatus: 'SYNCED',
          localDeleted: false,
          pendingOperation: undefined,
          syncError: undefined,
        });
      }
      syncedCount += 1;
    } else if (outcome.status === 'CONFLICT') {
      await queueStore.put({
        ...item,
        status: 'CONFLICT',
        conflictReason: outcome.reason,
        serverTransaction: outcome.serverTransaction ?? null,
        lastError: outcome.error || 'Terjadi konflik versi dengan data server.',
      });
      const localTx = await txStore.get(item.transactionId);
      if (localTx) {
        await txStore.put({
          ...localTx,
          syncStatus: 'CONFLICT',
          syncError: outcome.error,
        });
      }
      conflictCount += 1;
    } else if (outcome.status === 'VALIDATION_ERROR') {
      // Jangan auto-retry kesalahan validasi terus menerus tanpa perubahan payload
      await queueStore.put({
        ...item,
        status: 'FAILED',
        attempts: MAX_AUTO_RETRIES,
        lastError: outcome.error || 'Validasi server gagal.',
      });
      const localTx = await txStore.get(item.transactionId);
      if (localTx) {
        await txStore.put({
          ...localTx,
          syncStatus: 'FAILED',
          syncError: outcome.error,
        });
      }
      failedCount += 1;
    } else {
      const nextAttempts = item.attempts + 1;
      const errMsg = outcome.error || 'Gagal menyinkronkan ke server.';
      await queueStore.put({
        ...item,
        status: 'FAILED',
        attempts: nextAttempts,
        nextRetryAt: now + computeBackoffMs(nextAttempts),
        lastError: errMsg,
      });
      const localTx = await txStore.get(item.transactionId);
      if (localTx) {
        await txStore.put({
          ...localTx,
          syncStatus: 'FAILED',
          syncError: errMsg,
        });
      }
      failedCount += 1;
    }
  }

  await tx.done;

  if (syncedCount > 0) {
    await saveWorkspaceMetadata({
      lastSyncedAt: new Date().toISOString(),
    });
  }

  return {
    ran: true,
    syncedCount,
    failedCount,
    conflictCount,
    sessionExpired: false,
    offline: false,
  };
}

export async function runForegroundSync(options?: {
  forceRetryFailed?: boolean;
}): Promise<SyncRunResult> {
  if (!isIndexedDbAvailable()) {
    return {
      ran: false,
      syncedCount: 0,
      failedCount: 0,
      conflictCount: 0,
      sessionExpired: false,
      offline: false,
    };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      ran: false,
      syncedCount: 0,
      failedCount: 0,
      conflictCount: 0,
      sessionExpired: false,
      offline: true,
    };
  }

  if (activeSyncPromise) {
    return activeSyncPromise;
  }

  activeSyncPromise = (async (): Promise<SyncRunResult> => {
    try {
      await recoverStaleProcessingItems();
      const allItems = await getSyncQueueItems();
      const nowMs = Date.now();

      const eligible = allItems.filter((item) => {
        if (options?.forceRetryFailed && item.status === 'FAILED') {
          return true;
        }
        return isItemEligibleForSync(item, nowMs);
      });

      if (eligible.length === 0) {
        return {
          ran: false,
          syncedCount: 0,
          failedCount: 0,
          conflictCount: 0,
          sessionExpired: false,
          offline: false,
        };
      }

      let totalSynced = 0;
      let totalFailed = 0;
      let totalConflicts = 0;

      for (let i = 0; i < eligible.length; i += BATCH_SIZE) {
        const batch = eligible.slice(i, i + BATCH_SIZE);
        const res = await executeSyncBatch(batch);
        totalSynced += res.syncedCount;
        totalFailed += res.failedCount;
        totalConflicts += res.conflictCount;

        if (res.sessionExpired || res.offline) {
          return {
            ran: true,
            syncedCount: totalSynced,
            failedCount: totalFailed,
            conflictCount: totalConflicts,
            sessionExpired: res.sessionExpired,
            offline: res.offline,
          };
        }
      }

      return {
        ran: true,
        syncedCount: totalSynced,
        failedCount: totalFailed,
        conflictCount: totalConflicts,
        sessionExpired: false,
        offline: false,
      };
    } finally {
      activeSyncPromise = null;
    }
  })();

  return activeSyncPromise;
}

export async function requestBackgroundSync(): Promise<void> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }
  try {
    const registration = await navigator.serviceWorker.ready;
    const syncManager = (
      registration as ServiceWorkerRegistration & {
        sync?: { register: (tag: string) => Promise<void> };
      }
    ).sync;
    if (syncManager) {
      await syncManager.register('bukutoko-sync-transactions');
    }
  } catch {
    // Background Sync tidak didukung semua browser (misal iOS Safari / Firefox);
    // sinkronisasi foreground tetap menjadi mekanisme utama.
  }
}

