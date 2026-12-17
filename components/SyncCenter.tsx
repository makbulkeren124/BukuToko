'use client';

import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CloudUpload,
  RefreshCw,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { formatRupiah, formatTanggalID } from '@/lib/format';
import type { SyncQueueItem, SyncStats } from '@/lib/types';

interface SyncCenterProps {
  open: boolean;
  isOnline: boolean;
  isSyncing: boolean;
  sessionExpired: boolean;
  syncStats: SyncStats;
  queueItems: SyncQueueItem[];
  onClose: () => void;
  onSyncNow: () => void;
  onRetryItem: (queueId: string) => void;
  onResolveUseServer: (queueId: string) => void;
  onResolveForceLocal: (queueId: string) => void;
  onRelogin: () => void;
}

function formatSyncTimestamp(iso: string | null): string {
  if (!iso) return 'Belum pernah';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function opTypeLabel(type: SyncQueueItem['type']): string {
  if (type === 'CREATE') return 'Tambah';
  if (type === 'UPDATE') return 'Ubah';
  return 'Hapus';
}

export default function SyncCenter({
  open,
  isOnline,
  isSyncing,
  sessionExpired,
  syncStats,
  queueItems,
  onClose,
  onSyncNow,
  onRetryItem,
  onResolveUseServer,
  onResolveForceLocal,
  onRelogin,
}: SyncCenterProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      style={{ backgroundColor: 'rgba(45, 45, 42, 0.35)' }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="sync-center-title"
    >
      <div className="w-full sm:max-w-xl max-h-[90dvh] flex flex-col rounded-t-[16px] sm:rounded-[12px] bg-[#FAF9F6] border border-[#E4E2DC] overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-[#E4E2DC]">
          <div>
            <h2
              id="sync-center-title"
              className="text-[17px] font-semibold text-[#2D2D2A]"
            >
              Pusat Sinkronisasi
            </h2>
            <p className="text-[12px] text-[#63625D]">
              Terakhir sinkron: {formatSyncTimestamp(syncStats.lastSyncedAt)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[8px] p-1.5 text-[#63625D] hover:bg-[#F3F2EE] cursor-pointer"
            aria-label="Tutup Pusat Sinkronisasi"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-4">
          {/* Ringkasan Status Koneksi & Antrean */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-[8px] bg-[#F3F2EE] border border-[#E4E2DC] p-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#63625D]">
                Koneksi
              </p>
              <div className="mt-1 flex items-center gap-1.5 text-[13px] font-bold text-[#2D2D2A]">
                {isOnline ? (
                  <>
                    <Wifi className="h-4 w-4 text-[#4A6B5D]" />
                    <span>Online</span>
                  </>
                ) : (
                  <>
                    <WifiOff className="h-4 w-4 text-[#6E5A38]" />
                    <span>Offline</span>
                  </>
                )}
              </div>
            </div>

            <div className="rounded-[8px] bg-[#F3F2EE] border border-[#E4E2DC] p-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#63625D]">
                Menunggu
              </p>
              <p className="mt-1 text-[16px] font-bold tabular-nums text-[#2D2D2A]">
                {syncStats.pendingCount + syncStats.processingCount}
              </p>
            </div>

            <div className="rounded-[8px] bg-[#F3F2EE] border border-[#E4E2DC] p-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#63625D]">
                Gagal
              </p>
              <p
                className={`mt-1 text-[16px] font-bold tabular-nums ${
                  syncStats.failedCount > 0 ? 'text-[#8F3D38]' : 'text-[#2D2D2A]'
                }`}
              >
                {syncStats.failedCount}
              </p>
            </div>

            <div className="rounded-[8px] bg-[#F3F2EE] border border-[#E4E2DC] p-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#63625D]">
                Konflik
              </p>
              <p
                className={`mt-1 text-[16px] font-bold tabular-nums ${
                  syncStats.conflictCount > 0
                    ? 'text-[#8F3D38]'
                    : 'text-[#2D2D2A]'
                }`}
              >
                {syncStats.conflictCount}
              </p>
            </div>
          </div>

          {sessionExpired && (
            <div className="rounded-[8px] bg-[#F5E6E4] border border-[#8F3D38]/25 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-[13px] text-[#8F3D38]">
              <span>
                Sesi login Anda sudah berakhir. Antrean lokal tetap aman — silakan
                login kembali untuk melanjutkan sinkronisasi.
              </span>
              {isOnline && (
                <button
                  type="button"
                  onClick={onRelogin}
                  className="self-start sm:self-center shrink-0 rounded-[8px] bg-[#8F3D38] px-3 py-1.5 text-[12px] font-semibold text-[#FAF9F6] cursor-pointer"
                >
                  Login Kembali
                </button>
              )}
            </div>
          )}

          {/* Daftar Antrean */}
          {queueItems.length === 0 ? (
            <div className="rounded-[10px] bg-[#F3F2EE] border border-[#E4E2DC] p-6 text-center">
              <CheckCircle2 className="h-7 w-7 text-[#4A6B5D] mx-auto mb-2" />
              <p className="text-[14px] font-semibold text-[#2D2D2A]">
                Semua Perubahan Sudah Tersinkronisasi
              </p>
              <p className="mt-1 text-[12px] text-[#63625D]">
                Tidak ada transaksi yang menunggu di antrean lokal perangkat ini.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#63625D]">
                Antrean Operasi ({queueItems.length})
              </h3>

              {queueItems.map((item) => (
                <div
                  key={item.id}
                  className="rounded-[10px] bg-[#F3F2EE] border border-[#E4E2DC] p-3.5 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-[#ECEBE6] px-2 py-0.5 text-[11px] font-semibold text-[#2D2D2A]">
                          {opTypeLabel(item.type)}
                        </span>
                        <span className="text-[13px] font-semibold text-[#2D2D2A] truncate">
                          {item.payload?.nama_barang ||
                            `Transaksi ${item.transactionId.slice(0, 8)}`}
                        </span>
                      </div>
                      {item.payload && (
                        <p className="mt-0.5 text-[12px] text-[#63625D] tabular-nums">
                          {formatTanggalID(item.payload.tanggal)} •{' '}
                          {item.payload.jumlah} {item.payload.satuan} •{' '}
                          {item.payload.status} •{' '}
                          {formatRupiah(item.payload.harga)}
                        </p>
                      )}
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold shrink-0 ${
                        item.status === 'CONFLICT' || item.status === 'FAILED'
                          ? 'bg-[#F5E6E4] text-[#8F3D38]'
                          : item.status === 'PROCESSING'
                            ? 'bg-[#E4EDF2] text-[#2F5870]'
                            : 'bg-[#EFECE4] text-[#6E5A38]'
                      }`}
                    >
                      {item.status === 'CONFLICT' || item.status === 'FAILED' ? (
                        <AlertTriangle className="h-3 w-3" />
                      ) : item.status === 'PROCESSING' ? (
                        <RefreshCw className="h-3 w-3 animate-spin" />
                      ) : (
                        <Clock className="h-3 w-3" />
                      )}
                      {item.status === 'CONFLICT'
                        ? 'Konflik'
                        : item.status === 'FAILED'
                          ? 'Gagal'
                          : item.status === 'PROCESSING'
                            ? 'Sinkronisasi'
                            : 'Menunggu'}
                    </span>
                  </div>

                  {item.lastError && (
                    <p className="rounded-[6px] bg-[#F5E6E4] px-2.5 py-1.5 text-[12px] text-[#8F3D38]">
                      {item.lastError}
                    </p>
                  )}

                  {item.status === 'FAILED' && (
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] text-[#63625D]">
                        Percobaan: {item.attempts}
                      </span>
                      <button
                        type="button"
                        disabled={!isOnline || isSyncing}
                        onClick={() => onRetryItem(item.id)}
                        className="rounded-[6px] bg-[#4A6B5D] hover:bg-[#3D594D] disabled:opacity-50 px-3 py-1 text-[12px] font-semibold text-[#FAF9F6] cursor-pointer"
                      >
                        Coba Ulang
                      </button>
                    </div>
                  )}

                  {item.status === 'CONFLICT' && (
                    <div className="space-y-2 pt-1 border-t border-[#E4E2DC]">
                      {item.serverTransaction ? (
                        <div className="rounded-[6px] bg-[#FAF9F6] border border-[#E4E2DC] p-2.5 text-[12px] text-[#63625D]">
                          <p className="font-semibold text-[#2D2D2A] mb-0.5">
                            Versi terbaru di server:
                          </p>
                          <p className="tabular-nums">
                            {item.serverTransaction.nama_barang} •{' '}
                            {item.serverTransaction.jumlah}{' '}
                            {item.serverTransaction.satuan} •{' '}
                            {formatRupiah(item.serverTransaction.harga)} •{' '}
                            {item.serverTransaction.alamat}
                          </p>
                        </div>
                      ) : (
                        <p className="text-[12px] text-[#63625D]">
                          Transaksi ini sudah tidak ada di server.
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => onResolveUseServer(item.id)}
                          className="rounded-[6px] border border-[#E4E2DC] bg-[#FDFCFA] hover:bg-[#ECEAE4] px-3 py-1.5 text-[12px] font-semibold text-[#2D2D2A] cursor-pointer"
                        >
                          Gunakan Data Server
                        </button>
                        {item.serverTransaction && (
                          <button
                            type="button"
                            disabled={!isOnline || isSyncing}
                            onClick={() => onResolveForceLocal(item.id)}
                            className="rounded-[6px] bg-[#3B6E8C] hover:bg-[#305A73] disabled:opacity-50 px-3 py-1.5 text-[12px] font-semibold text-[#FAF9F6] cursor-pointer"
                          >
                            Timpa dengan Data Lokal
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3 border-t border-[#E4E2DC] bg-[#FAF9F6]">
          <button
            type="button"
            onClick={onClose}
            className="rounded-[8px] border border-[#E4E2DC] bg-[#FDFCFA] hover:bg-[#F3F2EE] px-4 py-2 text-[13px] font-medium text-[#2D2D2A] cursor-pointer"
          >
            Tutup
          </button>

          <button
            type="button"
            disabled={!isOnline || isSyncing || syncStats.totalQueued === 0}
            onClick={onSyncNow}
            className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#4A6B5D] hover:bg-[#3D594D] disabled:opacity-50 px-4 py-2 text-[13px] font-semibold text-[#FAF9F6] cursor-pointer"
          >
            {isSyncing ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <CloudUpload className="h-4 w-4" />
            )}
            {isSyncing ? 'Menyinkronkan...' : 'Sinkronkan Sekarang'}
          </button>
        </div>
      </div>
    </div>
  );
}

