'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Calendar,
  ChevronDown,
  Download,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { SyncOperationOutcome } from '@/app/api/transactions/sync/route';
import {
  buildExportFilename,
  buildTransactionCsvContent,
  buildTransactionPdfBytes,
  buildTransactionXlsxBytes,
} from '@/lib/export';
import { getTodayLocalISO } from '@/lib/format';
import {
  clearAllOfflineData,
  ensureAccountContext,
  formatStorageError,
  getOfflineDb,
  getWorkspaceMetadata,
  isIndexedDbAvailable,
} from '@/lib/offline/db';
import {
  requestBackgroundSync,
  runForegroundSync,
} from '@/lib/offline/sync-manager';
import {
  enqueueCreateOffline,
  enqueueDeleteOffline,
  enqueueUpdateOffline,
  getSyncQueueItems,
  getSyncStats,
  recordOnlineUpdateConflict,
  resolveConflictForceLocal,
  resolveConflictUseServer,
  retrySyncQueueItem,
} from '@/lib/offline/sync-queue';
import {
  addSuggestionLocally,
  cacheServerSnapshot,
  computeLocalSummary,
  getLocalSuggestions,
  queryLocalTransactions,
} from '@/lib/offline/transactions';
import { useOnlineStatus } from '@/lib/pwa/connection-status';
import {
  activateWaitingServiceWorker,
  registerBukuTokoServiceWorker,
} from '@/lib/pwa/register-service-worker';
import type {
  LocalTransactionRecord,
  SyncQueueItem,
  SyncStats,
  TransactionFilters,
  TransactionPayload,
  TransactionRow,
  TransactionSummary,
} from '@/lib/types';
import DeleteConfirmModal from './DeleteConfirmModal';
import ExportModal from './ExportModal';
import LogoutConfirmModal from './LogoutConfirmModal';
import OnlineStatusIndicator from './OnlineStatusIndicator';
import PWAInstallPrompt from './PWAInstallPrompt';
import SummaryStrip, { type SummaryCardFilter } from './SummaryStrip';
import SyncCenter from './SyncCenter';
import ToastNotification, { type ToastItem } from './ToastNotification';
import TransactionModal, {
  type SaveTransactionOutcome,
} from './TransactionModal';
import TransactionTable from './TransactionTable';

type DateMode = 'ALL' | 'TODAY' | 'SINGLE' | 'RANGE';
type StatusFilter = 'ALL' | 'KELUAR' | 'MASUK';
type PaymentFilter = 'ALL' | 'TUNAI' | 'TRANSFER';

interface WorkspaceAccount {
  id?: string;
  email?: string;
  username: string;
}

interface SiTokoWorkspaceProps {
  username?: string;
  account?: WorkspaceAccount;
  initialSupabaseConfigured: boolean;
  initialSupabaseMessage?: string;
  isOfflineRoute?: boolean;
}

const EMPTY_SUMMARY: TransactionSummary = {
  total_keluar_qty: 0,
  total_keluar_count: 0,
  total_masuk_qty: 0,
  total_masuk_count: 0,
  total_tunai: 0,
  total_transfer: 0,
};

const EMPTY_SYNC_STATS: SyncStats = {
  totalQueued: 0,
  pendingCount: 0,
  processingCount: 0,
  failedCount: 0,
  conflictCount: 0,
  lastSyncedAt: null,
};

function generateClientUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export default function SiTokoWorkspace({
  username,
  account,
  initialSupabaseConfigured,
  initialSupabaseMessage,
  isOfflineRoute = false,
}: SiTokoWorkspaceProps) {
  const router = useRouter();
  const isOnline = useOnlineStatus();

  const [displayUser, setDisplayUser] = useState<string>(
    account?.username || username || 'Admin'
  );
  const [dateMode, setDateMode] = useState<DateMode>('ALL');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>('ALL');
  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');

  const [transactions, setTransactions] = useState<LocalTransactionRecord[]>(
    []
  );
  const [summary, setSummary] = useState<TransactionSummary>(EMPTY_SUMMARY);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [summaryLoading, setSummaryLoading] = useState<boolean>(true);
  const [apiError, setApiError] = useState<{
    code?: string;
    message: string;
  } | null>(
    initialSupabaseConfigured || isOfflineRoute
      ? null
      : {
          code: 'SUPABASE_NOT_CONFIGURED',
          message:
            initialSupabaseMessage ||
            'Konfigurasi Supabase belum lengkap. Isi NEXT_PUBLIC_SUPABASE_URL di .env.local.',
        }
  );

  const [syncStats, setSyncStats] = useState<SyncStats>(EMPTY_SYNC_STATS);
  const [queueItems, setQueueItems] = useState<SyncQueueItem[]>([]);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [sessionExpired, setSessionExpired] = useState<boolean>(false);
  const [justSyncedMsg, setJustSyncedMsg] = useState<string | null>(null);
  const [syncCenterOpen, setSyncCenterOpen] = useState<boolean>(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState<boolean>(false);

  const [waitingSwReg, setWaitingSwReg] =
    useState<ServiceWorkerRegistration | null>(null);

  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [editingTx, setEditingTx] = useState<LocalTransactionRecord | null>(
    null
  );
  const [deletingTx, setDeletingTx] = useState<LocalTransactionRecord | null>(
    null
  );
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [exportMenuOpen, setExportMenuOpen] = useState<boolean>(false);
  const [exportModalOpen, setExportModalOpen] = useState<boolean>(false);
  const [headerVisible, setHeaderVisible] = useState<boolean>(true);

  const exportMenuRef = useRef<HTMLDivElement>(null);
  const lastScrollYRef = useRef<number>(0);
  const tableSectionRef = useRef<HTMLDivElement>(null);
  const prevSummaryQueryRef = useRef<string | null>(null);
  const wasOnlineRef = useRef<boolean>(isOnline);
  const accountContextCheckedRef = useRef<boolean>(false);

  const pushToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Auto-hide header saat scroll ke bawah, muncul kembali saat scroll ke atas
  useEffect(() => {
    lastScrollYRef.current = window.scrollY;
    let ticking = false;

    function handleScroll() {
      if (ticking) return;
      ticking = true;

      window.requestAnimationFrame(() => {
        const currentY = Math.max(0, window.scrollY);
        const prevY = lastScrollYRef.current;

        if (currentY <= 16) {
          setHeaderVisible(true);
          lastScrollYRef.current = currentY;
        } else if (currentY > prevY + 8 && currentY > 72) {
          setHeaderVisible(false);
          setExportMenuOpen(false);
          lastScrollYRef.current = currentY;
        } else if (currentY < prevY - 8) {
          setHeaderVisible(true);
          lastScrollYRef.current = currentY;
        }

        ticking = false;
      });
    }

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Close export dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(e.target as Node)
      ) {
        setExportMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const activeFilters = useMemo<TransactionFilters>(() => {
    const f: TransactionFilters = {};
    if (dateMode === 'TODAY') {
      f.tanggal = getTodayLocalISO();
    } else if (dateMode === 'SINGLE' && selectedDate) {
      f.tanggal = selectedDate;
    } else if (dateMode === 'RANGE') {
      if (startDate) f.start_date = startDate;
      if (endDate) f.end_date = endDate;
    }
    if (statusFilter !== 'ALL') {
      f.status = statusFilter;
    }
    if (paymentFilter !== 'ALL') {
      f.metode_pembayaran = paymentFilter;
    }
    if (debouncedSearch) {
      f.search = debouncedSearch;
    }
    return f;
  }, [
    dateMode,
    selectedDate,
    startDate,
    endDate,
    statusFilter,
    paymentFilter,
    debouncedSearch,
  ]);

  const summaryQueryString = useMemo(() => {
    const params = new URLSearchParams();
    if (activeFilters.tanggal) params.set('tanggal', activeFilters.tanggal);
    if (activeFilters.start_date) {
      params.set('start_date', activeFilters.start_date);
    }
    if (activeFilters.end_date) params.set('end_date', activeFilters.end_date);
    if (activeFilters.search) params.set('search', activeFilters.search);
    return params.toString();
  }, [
    activeFilters.tanggal,
    activeFilters.start_date,
    activeFilters.end_date,
    activeFilters.search,
  ]);

  const queryString = useMemo(() => {
    const params = new URLSearchParams(summaryQueryString);
    if (activeFilters.status) params.set('status', activeFilters.status);
    if (activeFilters.metode_pembayaran) {
      params.set('metode_pembayaran', activeFilters.metode_pembayaran);
    }
    return params.toString();
  }, [summaryQueryString, activeFilters.status, activeFilters.metode_pembayaran]);

  const loadLocalView = useCallback(async () => {
    if (!isIndexedDbAvailable()) return;

    try {
      const [localRows, localSummary, localSuggestions, stats, items, meta] =
        await Promise.all([
          queryLocalTransactions(activeFilters),
          computeLocalSummary(activeFilters),
          getLocalSuggestions(),
          getSyncStats(),
          getSyncQueueItems(),
          getWorkspaceMetadata(),
        ]);

      setTransactions(localRows);
      setSummary(localSummary);
      setSuggestions(localSuggestions);
      setSyncStats(stats);
      setQueueItems(items);

      if (isOfflineRoute && meta.accountName) {
        setDisplayUser(meta.accountName);
      }
    } catch (err) {
      setApiError({
        message: formatStorageError(err),
      });
    } finally {
      setLoading(false);
      setSummaryLoading(false);
    }
  }, [activeFilters, isOfflineRoute]);

  const refreshFromServer = useCallback(async () => {
    if (!isOnline) {
      await loadLocalView();
      return;
    }

    try {
      if (!accountContextCheckedRef.current && account?.id) {
        const ctx = await ensureAccountContext(account);
        accountContextCheckedRef.current = true;
        if (ctx.hasPendingFromOtherAccount) {
          setApiError({
            message: `Terdapat antrean lokal yang belum tersinkron dari akun sebelumnya (${
              ctx.previousAccountEmail || 'akun lain'
            }). Selesaikan atau keluar bersih terlebih dahulu agar data antar akun tidak tercampur.`,
          });
          await loadLocalView();
          return;
        }
      }

      const res = await fetch('/api/transactions?include_suggestions=1', {
        cache: 'no-store',
      });

      if (res.status === 401) {
        setSessionExpired(true);
        await loadLocalView();
        return;
      }

      const json = (await res.json()) as {
        transactions?: TransactionRow[];
        suggestions?: string[];
        error?: string;
        code?: string;
      };

      if (!res.ok) {
        setApiError({
          code: json.code,
          message: json.error || 'Gagal memuat daftar transaksi dari server.',
        });
        await loadLocalView();
        return;
      }

      setSessionExpired(false);
      setApiError(null);
      await cacheServerSnapshot(json.transactions ?? [], json.suggestions ?? []);
      await loadLocalView();
    } catch {
      // Koneksi terganggu -> tampilkan snapshot lokal IndexedDB tanpa menghapus data
      await loadLocalView();
    }
  }, [isOnline, account, loadLocalView]);

  const performSync = useCallback(
    async (options?: { forceRetryFailed?: boolean; silent?: boolean }) => {
      if (!isOnline) {
        if (!options?.silent) {
          pushToast({
            title: 'Perangkat Sedang Offline',
            description:
              'Perubahan tersimpan di perangkat dan akan otomatis disinkronkan saat koneksi kembali.',
            variant: 'neutral',
          });
        }
        return null;
      }

      setIsSyncing(true);
      try {
        const result = await runForegroundSync({
          forceRetryFailed: options?.forceRetryFailed,
        });

        if (result.sessionExpired) {
          setSessionExpired(true);
          if (!options?.silent) {
            pushToast({
              title: 'Sesi Perlu Login Ulang',
              description:
                'Antrean lokal aman tersimpan. Silakan login kembali untuk menyinkronkan.',
              variant: 'neutral',
            });
          }
        } else if (result.syncedCount > 0) {
          setSessionExpired(false);
          const msg = `Semua perubahan berhasil disinkronkan (${result.syncedCount})`;
          setJustSyncedMsg(msg);
          setTimeout(() => setJustSyncedMsg(null), 4000);
          if (!options?.silent) {
            pushToast({
              title: 'Sinkronisasi Berhasil',
              description: `${result.syncedCount} transaksi berhasil disinkronkan ke server.`,
              variant: 'success',
            });
          }
        }

        if (result.conflictCount > 0) {
          pushToast({
            title: 'Terjadi Konflik Data',
            description: `${result.conflictCount} transaksi perlu ditinjau di Pusat Sinkronisasi.`,
            variant: 'neutral',
          });
        } else if (result.failedCount > 0 && !options?.silent) {
          pushToast({
            title: 'Sebagian Sinkronisasi Tertunda',
            description: `${result.failedCount} transaksi gagal disinkronkan. Cek detail di Pusat Sinkronisasi.`,
            variant: 'neutral',
          });
        }

        await refreshFromServer();
        return result;
      } finally {
        setIsSyncing(false);
      }
    },
    [isOnline, pushToast, refreshFromServer]
  );

  // Registrasi Service Worker & deteksi update / Background Sync
  useEffect(() => {
    const cleanup = registerBukuTokoServiceWorker({
      onUpdateAvailable: (registration) => {
        setWaitingSwReg(registration);
      },
      onBackgroundSyncTrigger: () => {
        void performSync({ silent: true });
      },
    });
    return cleanup;
  }, [performSync]);

  // Memuat tampilan lokal saat filter berubah & menyegarkan dari server saat online
  useEffect(() => {
    const summaryChanged = prevSummaryQueryRef.current !== summaryQueryString;
    prevSummaryQueryRef.current = summaryQueryString;

    const timer = setTimeout(() => {
      setLoading(true);
      if (summaryChanged) {
        setSummaryLoading(true);
      }
      if (isOnline && !isOfflineRoute) {
        void refreshFromServer();
      } else {
        void loadLocalView();
      }
    }, 0);

    return () => clearTimeout(timer);
  }, [
    queryString,
    summaryQueryString,
    isOnline,
    isOfflineRoute,
    refreshFromServer,
    loadLocalView,
  ]);

  // Auto sync saat startup online, transisi offline -> online, dan visibilitychange
  useEffect(() => {
    const wentOnline = !wasOnlineRef.current && isOnline;
    wasOnlineRef.current = isOnline;

    if (wentOnline) {
      const timer = setTimeout(() => {
        void performSync();
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [isOnline, performSync]);

  useEffect(() => {
    if (!isOnline) return;
    const timer = setTimeout(() => {
      void performSync({ silent: true });
    }, 300);
    return () => clearTimeout(timer);
  }, [isOnline, performSync]);

  useEffect(() => {
    function handleVisibilityChange() {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        void performSync({ silent: true });
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () =>
      document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [performSync]);

  const activeSummaryFilter: SummaryCardFilter | null =
    statusFilter === 'KELUAR' && paymentFilter === 'ALL'
      ? 'KELUAR'
      : statusFilter === 'MASUK' && paymentFilter === 'ALL'
        ? 'MASUK'
        : paymentFilter === 'TUNAI' && statusFilter === 'ALL'
          ? 'TUNAI'
          : paymentFilter === 'TRANSFER' && statusFilter === 'ALL'
            ? 'TRANSFER'
            : null;

  function handleSelectSummaryFilter(filter: SummaryCardFilter) {
    if (filter === 'KELUAR' || filter === 'MASUK') {
      setStatusFilter(filter);
      setPaymentFilter('ALL');
    } else {
      setStatusFilter('ALL');
      setPaymentFilter(filter);
    }

    requestAnimationFrame(() => {
      tableSectionRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    });
  }

  function handleOpenCreate() {
    setEditingTx(null);
    setModalOpen(true);
  }

  function handleOpenEdit(tx: LocalTransactionRecord) {
    setEditingTx(tx);
    setModalOpen(true);
  }

  async function handleSubmitTransaction(
    payload: TransactionPayload,
    editingId?: string
  ): Promise<SaveTransactionOutcome> {
    // Jika offline, langsung simpan ke IndexedDB & antrean sinkronisasi
    if (!isOnline) {
      try {
        const record = editingId
          ? await enqueueUpdateOffline(editingId, payload)
          : await enqueueCreateOffline(payload);
        await requestBackgroundSync();
        await loadLocalView();
        return { ok: true, transaction: record, savedOffline: true };
      } catch (err) {
        return { ok: false, error: formatStorageError(err) };
      }
    }

    // Jika online, cek apakah transaksi ini masih punya antrean pending lokal
    if (editingId) {
      const existingQueue = await getSyncQueueItems();
      const hasQueuedOp = existingQueue.some(
        (q) => q.transactionId === editingId
      );
      if (hasQueuedOp) {
        try {
          const updated = await enqueueUpdateOffline(editingId, payload);
          await loadLocalView();
          void performSync({ silent: true });
          return { ok: true, transaction: updated, savedOffline: true };
        } catch (err) {
          return { ok: false, error: formatStorageError(err) };
        }
      }
    }

    const operationId = generateClientUuid();
    const transactionId = editingId || generateClientUuid();
    const opType = editingId ? 'UPDATE' : 'CREATE';

    let baseUpdatedAt: string | undefined;
    if (editingId && isIndexedDbAvailable()) {
      const db = await getOfflineDb();
      const localTx = await db.get('transactions', editingId);
      baseUpdatedAt = localTx?.updated_at;
    }

    try {
      const res = await fetch('/api/transactions/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          operations: [
            {
              operationId,
              type: opType,
              transactionId,
              payload,
              baseUpdatedAt,
            },
          ],
        }),
      });

      if (res.status === 401) {
        setSessionExpired(true);
        const record = editingId
          ? await enqueueUpdateOffline(editingId, payload, operationId)
          : await enqueueCreateOffline(payload, { transactionId, operationId });
        await loadLocalView();
        return { ok: true, transaction: record, savedOffline: true };
      }

      const json = (await res.json()) as {
        results?: SyncOperationOutcome[];
        error?: string;
      };
      const outcome = json.results?.[0];

      if (!res.ok || !outcome) {
        return {
          ok: false,
          error: json.error || 'Gagal menyimpan transaksi ke server.',
        };
      }

      if (outcome.status === 'VALIDATION_ERROR') {
        return {
          ok: false,
          error: outcome.error || 'Data transaksi tidak valid.',
        };
      }

      if (outcome.status === 'CONFLICT') {
        await recordOnlineUpdateConflict({
          transactionId,
          operationId,
          payload,
          baseUpdatedAt,
          serverTransaction: outcome.serverTransaction,
          reason: outcome.reason,
          error: outcome.error,
        });
        await loadLocalView();
        pushToast({
          title: 'Konflik Data Terdeteksi',
          description:
            'Data di server berubah lebih baru. Silakan selesaikan di Pusat Sinkronisasi.',
          variant: 'neutral',
        });
        return {
          ok: true,
          transaction: {
            id: transactionId,
            ...payload,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            syncStatus: 'CONFLICT',
          },
          savedOffline: true,
        };
      }

      if (outcome.status === 'ERROR') {
        // Server error sementara -> antrekan secara lokal dengan operationId sama
        const record = editingId
          ? await enqueueUpdateOffline(editingId, payload, operationId)
          : await enqueueCreateOffline(payload, { transactionId, operationId });
        await requestBackgroundSync();
        await loadLocalView();
        return { ok: true, transaction: record, savedOffline: true };
      }

      if (outcome.transaction) {
        const syncedRecord: LocalTransactionRecord = {
          ...outcome.transaction,
          syncStatus: 'SYNCED',
        };
        if (isIndexedDbAvailable()) {
          const db = await getOfflineDb();
          await db.put('transactions', syncedRecord);
          await addSuggestionLocally(syncedRecord.nama_barang);
        }
        await loadLocalView();
        return { ok: true, transaction: syncedRecord, savedOffline: false };
      }

      return { ok: false, error: 'Respons server tidak lengkap.' };
    } catch {
      // Koneksi putus di tengah request -> simpan ke antrean dengan operationId & transactionId identik (idempoten)
      try {
        const record = editingId
          ? await enqueueUpdateOffline(editingId, payload, operationId)
          : await enqueueCreateOffline(payload, { transactionId, operationId });
        await requestBackgroundSync();
        await loadLocalView();
        return { ok: true, transaction: record, savedOffline: true };
      } catch (err) {
        return { ok: false, error: formatStorageError(err) };
      }
    }
  }

  function handleSaved(
    saved: LocalTransactionRecord,
    keepOpen: boolean,
    savedOffline: boolean
  ) {
    const isEditing = Boolean(editingTx);
    if (!keepOpen) {
      setModalOpen(false);
      setEditingTx(null);
    }

    if (savedOffline) {
      pushToast({
        title: `Tersimpan di Perangkat (${saved.nama_barang})`,
        description: keepOpen
          ? `${saved.jumlah} ${saved.satuan} · Menunggu koneksi internet. Silakan catat berikutnya.`
          : `${saved.jumlah} ${saved.satuan} · Menunggu sinkronisasi ke server.`,
        variant: 'neutral',
      });
    } else {
      pushToast({
        title: isEditing
          ? `Diperbarui (${saved.nama_barang})`
          : `Tersimpan (${saved.nama_barang})`,
        description: keepOpen
          ? `${saved.jumlah} ${saved.satuan} · ${saved.status} — Silakan catat berikutnya.`
          : `${saved.jumlah} ${saved.satuan} · ${saved.status}`,
        variant: 'success',
      });
    }
  }

  async function handleConfirmDelete(id: string) {
    const targetName = deletingTx?.nama_barang;

    if (!isOnline) {
      try {
        const { cancelledLocally } = await enqueueDeleteOffline(id);
        setDeletingTx(null);
        if (!cancelledLocally) {
          await requestBackgroundSync();
        }
        await loadLocalView();
        pushToast({
          title: cancelledLocally
            ? 'Catatan Dibatalkan'
            : 'Penghapusan Diantrekan',
          description: cancelledLocally
            ? 'Transaksi lokal yang belum disinkronkan dibatalkan.'
            : `${targetName || 'Catatan'} menunggu penghapusan saat online.`,
          variant: 'neutral',
        });
      } catch (err) {
        setApiError({ message: formatStorageError(err) });
      }
      return;
    }

    // Jika masih ada antrean pending untuk transaksi ini, proses melalui antrean lokal
    const existingQueue = await getSyncQueueItems();
    const hasPending = existingQueue.some((q) => q.transactionId === id);
    if (hasPending) {
      const { cancelledLocally } = await enqueueDeleteOffline(id);
      setDeletingTx(null);
      await loadLocalView();
      if (cancelledLocally) {
        pushToast({
          title: 'Catatan Dibatalkan',
          description: 'Transaksi lokal yang belum disinkronkan dibatalkan.',
          variant: 'neutral',
        });
      } else {
        void performSync({ silent: true });
      }
      return;
    }

    try {
      const res = await fetch(`/api/transactions/${id}`, {
        method: 'DELETE',
      });

      if (res.status === 401) {
        setSessionExpired(true);
        await enqueueDeleteOffline(id);
        setDeletingTx(null);
        await loadLocalView();
        pushToast({
          title: 'Sesi Berakhir — Penghapusan Diantrekan',
          description: 'Silakan login kembali untuk menyelesaikan sinkronisasi.',
          variant: 'neutral',
        });
        return;
      }

      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        setApiError({ message: err.error || 'Gagal menghapus catatan.' });
      } else {
        if (isIndexedDbAvailable()) {
          const db = await getOfflineDb();
          await db.delete('transactions', id);
        }
        setDeletingTx(null);
        pushToast({
          title: 'Catatan Dihapus',
          description: targetName
            ? `${targetName} telah dihapus dari buku log.`
            : 'Catatan telah dihapus dari buku log.',
          variant: 'neutral',
        });
        await loadLocalView();
      }
    } catch {
      // Jaringan putus saat menghapus -> masukkan ke antrean hapus offline
      await enqueueDeleteOffline(id);
      await requestBackgroundSync();
      setDeletingTx(null);
      await loadLocalView();
      pushToast({
        title: 'Penghapusan Disimpan Offline',
        description: `${targetName || 'Catatan'} akan dihapus di server saat koneksi kembali.`,
        variant: 'neutral',
      });
    }
  }

  function triggerBrowserDownload(url: string, filename?: string) {
    const a = document.createElement('a');
    a.href = url;
    if (filename) a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function filtersToExportQuery(
    filters: TransactionFilters,
    format: 'xlsx' | 'csv' | 'pdf'
  ): string {
    const params = new URLSearchParams();
    params.set('format', format);
    if (filters.tanggal) params.set('tanggal', filters.tanggal);
    if (filters.start_date) params.set('start_date', filters.start_date);
    if (filters.end_date) params.set('end_date', filters.end_date);
    if (filters.status) params.set('status', filters.status);
    if (filters.metode_pembayaran) {
      params.set('metode_pembayaran', filters.metode_pembayaran);
    }
    if (filters.search) params.set('search', filters.search);
    return params.toString();
  }

  async function executeExport(
    filters: TransactionFilters,
    format: 'xlsx' | 'csv' | 'pdf'
  ) {
    setExportMenuOpen(false);

    if (isOnline && !isOfflineRoute) {
      const currentStats = await getSyncStats();
      if (currentStats.totalQueued > 0) {
        await performSync({ silent: true });
      }

      const afterStats = await getSyncStats();
      if (afterStats.totalQueued === 0 && !sessionExpired) {
        const qs = filtersToExportQuery(filters, format);
        triggerBrowserDownload(`/api/transactions/export?${qs}`);
        pushToast({
          title: `Mengunduh ${format.toUpperCase()}`,
          description:
            'Data sudah disinkronkan dengan server dan difilter sesuai pilihan.',
          variant: 'success',
        });
        return;
      }
    }

    // Mode offline atau masih ada antrean lokal -> buat file langsung dari data gabungan lokal
    const localRows = await queryLocalTransactions(filters);
    const filename = buildExportFilename(filters, format);

    if (format === 'csv') {
      const csv = buildTransactionCsvContent(localRows);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      triggerBrowserDownload(url, filename);
      URL.revokeObjectURL(url);
    } else if (format === 'pdf') {
      const bytes = buildTransactionPdfBytes(localRows, filters, {
        sourceLabel: isOnline
          ? 'Data Lokal (Termasuk Perubahan Belum Tersinkron)'
          : 'Data Lokal Perangkat (Mode Offline)',
      });
      const safeBuffer = new Uint8Array(bytes).buffer;
      const blob = new Blob([safeBuffer], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      triggerBrowserDownload(url, filename);
      URL.revokeObjectURL(url);
    } else {
      const bytes = buildTransactionXlsxBytes(localRows, filters, {
        sourceLabel: isOnline
          ? 'Data Lokal (Termasuk Perubahan Belum Tersinkron)'
          : 'Data Lokal Perangkat (Mode Offline)',
      });
      const safeBuffer = new Uint8Array(bytes).buffer;
      const blob = new Blob([safeBuffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = URL.createObjectURL(blob);
      triggerBrowserDownload(url, filename);
      URL.revokeObjectURL(url);
    }

    pushToast({
      title: `Ekspor ${format.toUpperCase()} Lokal Selesai`,
      description: `${localRows.length} transaksi diekspor dari perangkat (termasuk catatan lokal).`,
      variant: 'neutral',
    });
  }

  async function finalizeLogout() {
    await clearAllOfflineData();
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Tetap arahkan ke halaman login
    }
    router.push('/login');
    router.refresh();
  }

  async function handleLogoutClick() {
    const stats = await getSyncStats();
    if (stats.totalQueued > 0) {
      setLogoutConfirmOpen(true);
      return;
    }
    await finalizeLogout();
  }

  const defaultModalDate =
    dateMode === 'SINGLE' && selectedDate ? selectedDate : undefined;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#2D2D2A] pb-24 md:pb-10">
      {/* Top Navigation Bar */}
      <header
        className={`sticky top-0 z-30 bg-[#F3F2EE] border-b border-[#E4E2DC] transition-transform duration-300 ease-out will-change-transform ${
          headerVisible ? 'translate-y-0' : '-translate-y-full'
        }`}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-3 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <Image
              src="/icon.png"
              alt="Logo BukuToko"
              width={54}
              height={36}
              priority
              className="h-8 sm:h-9 w-auto object-contain shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[19px] sm:text-[20px] font-bold leading-[1.3] text-[#2D2D2A] whitespace-nowrap">
                  BukuToko<span className="text-[#4A6B5D]">.</span>
                </span>
                <span className="hidden sm:inline-block rounded-full bg-[#E8EFEA] px-2 py-0.5 text-[11px] font-semibold text-[#365447]">
                  Buku Log Digital
                </span>
              </div>
              <p className="text-[12px] text-[#63625D] truncate">
                Admin: {displayUser}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Export Dropdown */}
            <div className="relative" ref={exportMenuRef}>
              <button
                type="button"
                onClick={() => setExportMenuOpen((prev) => !prev)}
                aria-label="Export Excel atau CSV"
                title="Export Excel/CSV"
                className="inline-flex items-center justify-center gap-1.5 rounded-[8px] bg-[#3B6E8C] hover:bg-[#305A73] px-2.5 sm:px-3.5 py-2 text-[13px] sm:text-[14px] font-semibold text-[#FAF9F6] transition-colors cursor-pointer"
              >
                <Download className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">Export</span>
                <ChevronDown className="hidden sm:block h-3.5 w-3.5 shrink-0" />
              </button>

              {exportMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-56 rounded-[8px] bg-[#FDFCFA] border border-[#E4E2DC] py-1 shadow-sm z-40">
                  <button
                    type="button"
                    onClick={() => void executeExport(activeFilters, 'xlsx')}
                    className="w-full text-left px-3.5 py-2 text-[13px] font-medium text-[#2D2D2A] hover:bg-[#F3F2EE] cursor-pointer"
                  >
                    Unduh Excel (.xlsx)
                  </button>
                  <button
                    type="button"
                    onClick={() => void executeExport(activeFilters, 'pdf')}
                    className="w-full text-left px-3.5 py-2 text-[13px] font-medium text-[#2D2D2A] hover:bg-[#F3F2EE] cursor-pointer"
                  >
                    Unduh PDF (.pdf)
                  </button>
                  <button
                    type="button"
                    onClick={() => void executeExport(activeFilters, 'csv')}
                    className="w-full text-left px-3.5 py-2 text-[13px] font-medium text-[#2D2D2A] hover:bg-[#F3F2EE] cursor-pointer"
                  >
                    Unduh CSV (.csv)
                  </button>
                  <div className="my-1 border-t border-[#E4E2DC]" />
                  <button
                    type="button"
                    onClick={() => {
                      setExportMenuOpen(false);
                      setExportModalOpen(true);
                    }}
                    className="w-full text-left px-3.5 py-2 text-[13px] font-semibold text-[#3B6E8C] hover:bg-[#E6EEF2] cursor-pointer flex items-center gap-2"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    Atur Filter Ekspor...
                  </button>
                </div>
              )}
            </div>

            {/* Primary CTA Button (Desktop & Tablet) */}
            <button
              type="button"
              onClick={handleOpenCreate}
              className="hidden md:inline-flex items-center gap-1.5 rounded-[8px] bg-[#4A6B5D] hover:bg-[#3D594D] px-4 py-2 text-[14px] font-semibold text-[#FAF9F6] transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Catat Barang
            </button>

            <button
              type="button"
              onClick={() => void handleLogoutClick()}
              aria-label="Keluar dari sesi"
              title="Keluar dari sesi"
              className="inline-flex items-center justify-center gap-1.5 rounded-[8px] border border-[#E4E2DC] bg-[#FDFCFA] hover:bg-[#E4E2DC]/50 px-2.5 sm:px-3 py-2 text-[13px] font-medium text-[#63625D] hover:text-[#2D2D2A] transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="mx-auto w-full max-w-7xl px-4 sm:px-6 pt-4 space-y-4 flex-1">
        {/* Status Online / Offline / Sinkronisasi & Update */}
        <OnlineStatusIndicator
          isOnline={isOnline}
          isSyncing={isSyncing}
          sessionExpired={sessionExpired}
          syncStats={syncStats}
          justSyncedMessage={justSyncedMsg}
          updateAvailable={Boolean(waitingSwReg)}
          isFormOpen={modalOpen || Boolean(deletingTx)}
          onOpenSyncCenter={() => setSyncCenterOpen(true)}
          onApplyUpdate={() => {
            if (waitingSwReg) activateWaitingServiceWorker(waitingSwReg);
          }}
          onRelogin={() => router.push('/login')}
        />

        {/* Banner Instalasi PWA */}
        <PWAInstallPrompt />

        {/* Setup / API Error Banner */}
        {apiError && (
          <div
            role="alert"
            className="rounded-[10px] bg-[#F5E6E4] border border-[#8F3D38]/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 text-[#8F3D38]">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
              <div className="text-[13px] space-y-1">
                <p className="font-semibold">
                  {apiError.code === 'SUPABASE_NOT_CONFIGURED'
                    ? 'Koneksi Supabase Belum Lengkap'
                    : apiError.code === 'SCHEMA_MISSING'
                      ? 'Tabel Database Belum Dibuat'
                      : 'Perhatian Data'}
                </p>
                <p>{apiError.message}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void refreshFromServer()}
              className="inline-flex items-center gap-1.5 self-start sm:self-center rounded-[8px] bg-[#FAF9F6] px-3 py-1.5 text-[12px] font-semibold text-[#8F3D38] border border-[#8F3D38]/25 hover:bg-[#FDFCFA] cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Coba Lagi
            </button>
          </div>
        )}

        {/* Summary Strip */}
        <SummaryStrip
          summary={summary}
          activeFilter={activeSummaryFilter}
          onSelectFilter={handleSelectSummaryFilter}
          loading={summaryLoading}
        />

        {/* Filter & Search Bar */}
        <section
          aria-label="Filter dan Pencarian"
          className="rounded-[10px] bg-[#F3F2EE] border border-[#E4E2DC] p-3.5 sm:p-4 space-y-3"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Date Mode Pills */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#63625D] mr-1">
                <Calendar className="h-3.5 w-3.5" />
                Tanggal:
              </span>
              <div className="inline-flex w-full sm:w-auto rounded-[8px] bg-[#FAF9F6] border border-[#E4E2DC] p-0.5">
                <button
                  type="button"
                  onClick={() => setDateMode('TODAY')}
                  className={`flex-1 sm:flex-none rounded-[6px] px-2.5 sm:px-3 py-1.5 text-[12px] sm:text-[13px] font-medium transition-colors cursor-pointer ${
                    dateMode === 'TODAY'
                      ? 'bg-[#4A6B5D] text-[#FAF9F6]'
                      : 'text-[#63625D] hover:text-[#2D2D2A]'
                  }`}
                >
                  Hari Ini
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!selectedDate) setSelectedDate(getTodayLocalISO());
                    setDateMode('SINGLE');
                  }}
                  className={`flex-1 sm:flex-none rounded-[6px] px-2.5 sm:px-3 py-1.5 text-[12px] sm:text-[13px] font-medium transition-colors cursor-pointer ${
                    dateMode === 'SINGLE'
                      ? 'bg-[#4A6B5D] text-[#FAF9F6]'
                      : 'text-[#63625D] hover:text-[#2D2D2A]'
                  }`}
                >
                  1 Tanggal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const today = getTodayLocalISO();
                    if (!startDate) setStartDate(today);
                    if (!endDate) setEndDate(today);
                    setDateMode('RANGE');
                  }}
                  className={`flex-1 sm:flex-none rounded-[6px] px-2.5 sm:px-3 py-1.5 text-[12px] sm:text-[13px] font-medium transition-colors cursor-pointer ${
                    dateMode === 'RANGE'
                      ? 'bg-[#4A6B5D] text-[#FAF9F6]'
                      : 'text-[#63625D] hover:text-[#2D2D2A]'
                  }`}
                >
                  Rentang
                </button>
                <button
                  type="button"
                  onClick={() => setDateMode('ALL')}
                  className={`flex-1 sm:flex-none rounded-[6px] px-2.5 sm:px-3 py-1.5 text-[12px] sm:text-[13px] font-medium transition-colors cursor-pointer ${
                    dateMode === 'ALL'
                      ? 'bg-[#4A6B5D] text-[#FAF9F6]'
                      : 'text-[#63625D] hover:text-[#2D2D2A]'
                  }`}
                >
                  Semua
                </button>
              </div>

              {dateMode === 'SINGLE' && (
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  aria-label="Pilih tanggal transaksi"
                  className="w-full sm:w-auto rounded-[8px] bg-[#FDFCFA] border border-[#E4E2DC] px-3 py-1.5 text-[13px] tabular-nums text-[#2D2D2A] focus:border-[#4A6B5D] focus:outline-none"
                />
              )}

              {dateMode === 'RANGE' && (
                <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    aria-label="Dari tanggal"
                    className="flex-1 sm:flex-none rounded-[8px] bg-[#FDFCFA] border border-[#E4E2DC] px-2.5 py-1.5 text-[13px] tabular-nums text-[#2D2D2A] focus:border-[#4A6B5D] focus:outline-none"
                  />
                  <span className="text-[12px] text-[#63625D]">s.d.</span>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    aria-label="Sampai tanggal"
                    className="flex-1 sm:flex-none rounded-[8px] bg-[#FDFCFA] border border-[#E4E2DC] px-2.5 py-1.5 text-[13px] tabular-nums text-[#2D2D2A] focus:border-[#4A6B5D] focus:outline-none"
                  />
                </div>
              )}
            </div>

            {/* Search Input */}
            <div className="relative flex-1 lg:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#96948E]" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari nama barang, alamat, atau nama pengirim..."
                className="w-full rounded-[8px] bg-[#FDFCFA] border border-[#E4E2DC] pl-9 pr-8 py-2 text-[13px] text-[#2D2D2A] placeholder:text-[#96948E] focus:border-[#4A6B5D] focus:outline-none"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#96948E] hover:text-[#2D2D2A] cursor-pointer"
                  aria-label="Hapus pencarian"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Status & Payment Filters */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 pt-2 border-t border-[#E4E2DC]">
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-4">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#63625D]">
                  Status:
                </span>
                {(['ALL', 'KELUAR', 'MASUK'] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setStatusFilter(opt)}
                    className={`rounded-full px-3 py-1 text-[12px] font-semibold transition-colors cursor-pointer ${
                      statusFilter === opt
                        ? 'bg-[#E6EEF2] text-[#2F5870]'
                        : 'bg-[#FAF9F6] text-[#63625D] hover:text-[#2D2D2A] border border-[#E4E2DC]'
                    }`}
                  >
                    {opt === 'ALL'
                      ? 'Semua'
                      : opt === 'KELUAR'
                        ? 'Keluar'
                        : 'Masuk'}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#63625D]">
                  Pembayaran:
                </span>
                {(['ALL', 'TUNAI', 'TRANSFER'] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setPaymentFilter(opt)}
                    className={`rounded-full px-3 py-1 text-[12px] font-semibold transition-colors cursor-pointer ${
                      paymentFilter === opt
                        ? 'bg-[#E6EEF2] text-[#2F5870]'
                        : 'bg-[#FAF9F6] text-[#63625D] hover:text-[#2D2D2A] border border-[#E4E2DC]'
                    }`}
                  >
                    {opt === 'ALL'
                      ? 'Semua'
                      : opt === 'TUNAI'
                        ? 'Tunai'
                        : 'Transfer'}
                  </button>
                ))}
              </div>
            </div>

            <div className="text-[12px] text-[#63625D] tabular-nums">
              Menampilkan{' '}
              <span className="font-semibold text-[#2D2D2A]">
                {transactions.length}
              </span>{' '}
              catatan
            </div>
          </div>
        </section>

        {/* Main Ledger Table / Mobile Cards */}
        <div ref={tableSectionRef} className="scroll-mt-4">
          <TransactionTable
            transactions={transactions}
            loading={loading}
            onEdit={handleOpenEdit}
            onDelete={(tx) => setDeletingTx(tx)}
            onCreateFirst={handleOpenCreate}
          />
        </div>
      </main>

      {/* Floating Action Button Mobile (< 768px) */}
      <button
        type="button"
        onClick={handleOpenCreate}
        className="md:hidden fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-4 z-30 inline-flex items-center gap-1.5 rounded-full bg-[#4A6B5D] hover:bg-[#3D594D] px-4 py-3 text-[14px] font-semibold text-[#FAF9F6] shadow-md transition-colors cursor-pointer"
      >
        <Plus className="h-4 w-4" />
        Catat Barang
      </button>

      {/* Modals */}
      {modalOpen && (
        <TransactionModal
          key={editingTx?.id ?? 'create'}
          editingTransaction={editingTx}
          suggestions={suggestions}
          defaultDate={defaultModalDate}
          onClose={() => {
            setModalOpen(false);
            setEditingTx(null);
          }}
          onSubmitTransaction={handleSubmitTransaction}
          onSaved={handleSaved}
        />
      )}

      <DeleteConfirmModal
        transaction={deletingTx}
        onCancel={() => setDeletingTx(null)}
        onConfirm={handleConfirmDelete}
      />

      {exportModalOpen && (
        <ExportModal
          initialSelection={{
            dateMode,
            selectedDate,
            startDate,
            endDate,
            status: statusFilter,
            payment: paymentFilter,
            search: searchInput,
          }}
          pendingQueueCount={syncStats.totalQueued}
          isOnline={isOnline}
          onClose={() => setExportModalOpen(false)}
          onExport={executeExport}
        />
      )}

      <SyncCenter
        open={syncCenterOpen}
        isOnline={isOnline}
        isSyncing={isSyncing}
        sessionExpired={sessionExpired}
        syncStats={syncStats}
        queueItems={queueItems}
        onClose={() => setSyncCenterOpen(false)}
        onSyncNow={() => void performSync({ forceRetryFailed: true })}
        onRetryItem={(queueId) => {
          void retrySyncQueueItem(queueId).then(() =>
            performSync({ forceRetryFailed: true })
          );
        }}
        onResolveUseServer={(queueId) => {
          void resolveConflictUseServer(queueId).then(() =>
            loadLocalView().then(() =>
              pushToast({
                title: 'Menggunakan Data Server',
                description: 'Perubahan lokal yang konflik telah diperbarui.',
                variant: 'neutral',
              })
            )
          );
        }}
        onResolveForceLocal={(queueId) => {
          void resolveConflictForceLocal(queueId).then(() =>
            performSync({ forceRetryFailed: true })
          );
        }}
        onRelogin={() => router.push('/login')}
      />

      <LogoutConfirmModal
        open={logoutConfirmOpen}
        pendingCount={syncStats.totalQueued}
        isOnline={isOnline}
        onCancel={() => setLogoutConfirmOpen(false)}
        onSyncAndLogout={async () => {
          const res = await performSync({ forceRetryFailed: true });
          const remaining = await getSyncStats();
          if (remaining.totalQueued === 0 && !res?.sessionExpired) {
            setLogoutConfirmOpen(false);
            await finalizeLogout();
          } else {
            setLogoutConfirmOpen(false);
            setSyncCenterOpen(true);
          }
        }}
        onDiscardAndLogout={async () => {
          setLogoutConfirmOpen(false);
          await finalizeLogout();
        }}
      />

      <ToastNotification toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
