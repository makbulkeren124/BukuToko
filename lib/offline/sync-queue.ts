import type {
  LocalTransactionRecord,
  SyncQueueItem,
  SyncStats,
  TransactionPayload,
  TransactionRow,
} from '@/lib/types';
import {
  getOfflineDb,
  getWorkspaceMetadata,
  isIndexedDbAvailable,
  OfflineStorageError,
} from './db';
import { validateAndNormalizeTransaction } from './offline-validation';
import { addSuggestionLocally } from './transactions';

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export async function enqueueCreateOffline(
  rawPayload: TransactionPayload,
  presetIds?: { transactionId?: string; operationId?: string }
): Promise<LocalTransactionRecord> {
  const validated = validateAndNormalizeTransaction(rawPayload);
  if (!validated.ok || !validated.data) {
    throw new OfflineStorageError(
      validated.error || 'Data transaksi tidak valid.'
    );
  }

  const now = new Date().toISOString();
  const transactionId = presetIds?.transactionId || generateUuid();
  const operationId = presetIds?.operationId || generateUuid();
  const queueId = generateUuid();

  const localRecord: LocalTransactionRecord = {
    id: transactionId,
    ...validated.data,
    created_at: now,
    updated_at: now,
    syncStatus: 'PENDING',
    pendingOperation: 'CREATE',
  };

  const queueItem: SyncQueueItem = {
    id: queueId,
    operationId,
    type: 'CREATE',
    transactionId,
    payload: validated.data,
    status: 'PENDING',
    createdAt: now,
    attempts: 0,
  };

  const db = await getOfflineDb();
  const tx = db.transaction(['transactions', 'syncQueue'], 'readwrite');
  await tx.objectStore('transactions').put(localRecord);
  await tx.objectStore('syncQueue').put(queueItem);
  await tx.done;

  await addSuggestionLocally(validated.data.nama_barang);

  return localRecord;
}

export async function enqueueUpdateOffline(
  transactionId: string,
  rawPayload: TransactionPayload,
  presetOperationId?: string
): Promise<LocalTransactionRecord> {
  const validated = validateAndNormalizeTransaction(rawPayload);
  if (!validated.ok || !validated.data) {
    throw new OfflineStorageError(
      validated.error || 'Data transaksi tidak valid.'
    );
  }

  const db = await getOfflineDb();
  const tx = db.transaction(['transactions', 'syncQueue'], 'readwrite');
  const txStore = tx.objectStore('transactions');
  const queueStore = tx.objectStore('syncQueue');

  const existingTx = await txStore.get(transactionId);
  if (!existingTx) {
    await tx.done;
    throw new OfflineStorageError(
      'Transaksi tidak ditemukan di penyimpanan lokal.'
    );
  }

  const now = new Date().toISOString();
  const existingQueueItems = await queueStore
    .index('by_transactionId')
    .getAll(transactionId);

  const pendingCreate = existingQueueItems.find(
    (item) => item.type === 'CREATE' && item.status !== 'PROCESSING'
  );
  const pendingUpdate = existingQueueItems.find(
    (item) => item.type === 'UPDATE' && item.status !== 'PROCESSING'
  );

  if (pendingCreate) {
    // Gabungkan UPDATE ke CREATE yang masih pending
    await queueStore.put({
      ...pendingCreate,
      operationId: generateUuid(),
      payload: validated.data,
      status: 'PENDING',
      attempts: 0,
      nextRetryAt: undefined,
      lastError: undefined,
    });
  } else if (pendingUpdate) {
    // Gabungkan beberapa UPDATE menjadi satu perubahan terbaru dengan baseUpdatedAt awal
    await queueStore.put({
      ...pendingUpdate,
      operationId: generateUuid(),
      payload: validated.data,
      status: 'PENDING',
      attempts: 0,
      nextRetryAt: undefined,
      lastError: undefined,
      conflictReason: undefined,
      serverTransaction: undefined,
    });
  } else {
    const newQueueItem: SyncQueueItem = {
      id: generateUuid(),
      operationId: presetOperationId || generateUuid(),
      type: 'UPDATE',
      transactionId,
      payload: validated.data,
      status: 'PENDING',
      createdAt: now,
      attempts: 0,
      baseUpdatedAt: existingTx.updated_at,
    };
    await queueStore.put(newQueueItem);
  }

  const updatedLocalRecord: LocalTransactionRecord = {
    ...existingTx,
    ...validated.data,
    updated_at: now,
    syncStatus: 'PENDING',
    pendingOperation: pendingCreate ? 'CREATE' : 'UPDATE',
    syncError: undefined,
  };

  await txStore.put(updatedLocalRecord);
  await tx.done;

  await addSuggestionLocally(validated.data.nama_barang);

  return updatedLocalRecord;
}

export async function enqueueDeleteOffline(
  transactionId: string
): Promise<{ cancelledLocally: boolean }> {
  const db = await getOfflineDb();
  const tx = db.transaction(['transactions', 'syncQueue'], 'readwrite');
  const txStore = tx.objectStore('transactions');
  const queueStore = tx.objectStore('syncQueue');

  const existingTx = await txStore.get(transactionId);
  const existingQueueItems = await queueStore
    .index('by_transactionId')
    .getAll(transactionId);

  const pendingCreate = existingQueueItems.find(
    (item) => item.type === 'CREATE' && item.status !== 'PROCESSING'
  );

  // Optimasi: CREATE yang belum disinkronkan lalu dihapus dibatalkan langsung tanpa request DELETE ke server
  if (pendingCreate) {
    for (const q of existingQueueItems) {
      if (q.status !== 'PROCESSING') {
        await queueStore.delete(q.id);
      }
    }
    await txStore.delete(transactionId);
    await tx.done;
    return { cancelledLocally: true };
  }

  let preservedBaseUpdatedAt = existingTx?.updated_at;
  for (const q of existingQueueItems) {
    if (q.status !== 'PROCESSING') {
      if (q.type === 'UPDATE' && q.baseUpdatedAt) {
        preservedBaseUpdatedAt = q.baseUpdatedAt;
      }
      await queueStore.delete(q.id);
    }
  }

  const now = new Date().toISOString();
  await queueStore.put({
    id: generateUuid(),
    operationId: generateUuid(),
    type: 'DELETE',
    transactionId,
    status: 'PENDING',
    createdAt: now,
    attempts: 0,
    baseUpdatedAt: preservedBaseUpdatedAt,
  });

  if (existingTx) {
    await txStore.put({
      ...existingTx,
      localDeleted: true,
      syncStatus: 'PENDING',
      pendingOperation: 'DELETE',
      syncError: undefined,
    });
  }

  await tx.done;
  return { cancelledLocally: false };
}

export async function getSyncQueueItems(): Promise<SyncQueueItem[]> {
  if (!isIndexedDbAvailable()) return [];
  const db = await getOfflineDb();
  const items = await db.getAllFromIndex('syncQueue', 'by_createdAt');
  return items;
}

export async function getSyncStats(): Promise<SyncStats> {
  if (!isIndexedDbAvailable()) {
    return {
      totalQueued: 0,
      pendingCount: 0,
      processingCount: 0,
      failedCount: 0,
      conflictCount: 0,
      lastSyncedAt: null,
    };
  }

  const [items, meta] = await Promise.all([
    getSyncQueueItems(),
    getWorkspaceMetadata(),
  ]);

  let pendingCount = 0;
  let processingCount = 0;
  let failedCount = 0;
  let conflictCount = 0;

  for (const item of items) {
    if (item.status === 'PENDING') pendingCount += 1;
    else if (item.status === 'PROCESSING') processingCount += 1;
    else if (item.status === 'FAILED') failedCount += 1;
    else if (item.status === 'CONFLICT') conflictCount += 1;
  }

  return {
    totalQueued: items.length,
    pendingCount,
    processingCount,
    failedCount,
    conflictCount,
    lastSyncedAt: meta.lastSyncedAt,
  };
}

export async function recoverStaleProcessingItems(): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = await getOfflineDb();
  const tx = db.transaction(['syncQueue', 'transactions'], 'readwrite');
  const queueStore = tx.objectStore('syncQueue');
  const txStore = tx.objectStore('transactions');

  const items = await queueStore.getAll();
  for (const item of items) {
    if (item.status === 'PROCESSING') {
      await queueStore.put({ ...item, status: 'PENDING' });
      const localTx = await txStore.get(item.transactionId);
      if (localTx) {
        await txStore.put({ ...localTx, syncStatus: 'PENDING' });
      }
    }
  }
  await tx.done;
}

export async function retrySyncQueueItem(queueId: string): Promise<void> {
  const db = await getOfflineDb();
  const tx = db.transaction(['syncQueue', 'transactions'], 'readwrite');
  const queueStore = tx.objectStore('syncQueue');
  const txStore = tx.objectStore('transactions');

  const item = await queueStore.get(queueId);
  if (!item) {
    await tx.done;
    return;
  }

  await queueStore.put({
    ...item,
    status: 'PENDING',
    attempts: 0,
    nextRetryAt: undefined,
    lastError: undefined,
  });

  const localTx = await txStore.get(item.transactionId);
  if (localTx) {
    await txStore.put({
      ...localTx,
      syncStatus: 'PENDING',
      syncError: undefined,
    });
  }

  await tx.done;
}

/**
 * Resolusi konflik: Gunakan versi terbaru dari server dan batalkan perubahan lokal yang konflik.
 */
export async function resolveConflictUseServer(queueId: string): Promise<void> {
  const db = await getOfflineDb();
  const tx = db.transaction(['syncQueue', 'transactions'], 'readwrite');
  const queueStore = tx.objectStore('syncQueue');
  const txStore = tx.objectStore('transactions');

  const item = await queueStore.get(queueId);
  if (!item) {
    await tx.done;
    return;
  }

  await queueStore.delete(queueId);

  if (item.serverTransaction) {
    const serverRow: TransactionRow = item.serverTransaction;
    await txStore.put({
      ...serverRow,
      syncStatus: 'SYNCED',
      localDeleted: false,
      pendingOperation: undefined,
      syncError: undefined,
    });
  } else {
    // Jika konflik karena sudah dihapus di server (NOT_FOUND), hapus juga di lokal
    await txStore.delete(item.transactionId);
  }

  await tx.done;
}

/**
 * Resolusi konflik: Paksa kirim ulang perubahan lokal menggunakan versi terbaru server sebagai baseUpdatedAt.
 */
export async function resolveConflictForceLocal(queueId: string): Promise<void> {
  const db = await getOfflineDb();
  const tx = db.transaction(['syncQueue', 'transactions'], 'readwrite');
  const queueStore = tx.objectStore('syncQueue');
  const txStore = tx.objectStore('transactions');

  const item = await queueStore.get(queueId);
  if (!item) {
    await tx.done;
    return;
  }

  const nextBaseUpdatedAt =
    item.serverTransaction?.updated_at ?? item.baseUpdatedAt;

  await queueStore.put({
    ...item,
    operationId: generateUuid(),
    status: 'PENDING',
    attempts: 0,
    nextRetryAt: undefined,
    lastError: undefined,
    conflictReason: undefined,
    baseUpdatedAt: nextBaseUpdatedAt,
  });

  const localTx = await txStore.get(item.transactionId);
  if (localTx) {
    await txStore.put({
      ...localTx,
      syncStatus: 'PENDING',
      syncError: undefined,
    });
  }

  await tx.done;
}

export async function recordOnlineUpdateConflict(params: {
  transactionId: string;
  operationId: string;
  payload: TransactionPayload;
  baseUpdatedAt?: string;
  serverTransaction?: TransactionRow | null;
  reason?: 'NOT_FOUND' | 'STALE_VERSION';
  error?: string;
}): Promise<void> {
  const db = await getOfflineDb();
  const tx = db.transaction(['transactions', 'syncQueue'], 'readwrite');
  const txStore = tx.objectStore('transactions');
  const queueStore = tx.objectStore('syncQueue');

  const existing = await txStore.get(params.transactionId);
  const now = new Date().toISOString();

  await queueStore.put({
    id: generateUuid(),
    operationId: params.operationId,
    type: 'UPDATE',
    transactionId: params.transactionId,
    payload: params.payload,
    status: 'CONFLICT',
    createdAt: now,
    attempts: 1,
    baseUpdatedAt: params.baseUpdatedAt,
    conflictReason: params.reason,
    serverTransaction: params.serverTransaction ?? null,
    lastError: params.error || 'Terjadi konflik versi dengan server.',
  });

  if (existing) {
    await txStore.put({
      ...existing,
      ...params.payload,
      syncStatus: 'CONFLICT',
      pendingOperation: 'UPDATE',
      syncError: params.error,
    });
  }

  await tx.done;
}
