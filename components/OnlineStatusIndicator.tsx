'use client';

import {
  AlertTriangle,
  CheckCircle2,
  CloudUpload,
  RefreshCw,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { SyncStats } from '@/lib/types';

interface OnlineStatusIndicatorProps {
  isOnline: boolean;
  isSyncing: boolean;
  sessionExpired: boolean;
  syncStats: SyncStats;
  justSyncedMessage: string | null;
  updateAvailable: boolean;
  isFormOpen: boolean;
  onOpenSyncCenter: () => void;
  onApplyUpdate: () => void;
  onRelogin: () => void;
}

export default function OnlineStatusIndicator({
  isOnline,
  isSyncing,
  sessionExpired,
  syncStats,
  justSyncedMessage,
  updateAvailable,
  isFormOpen,
  onOpenSyncCenter,
  onApplyUpdate,
  onRelogin,
}: OnlineStatusIndicatorProps) {
  const attentionCount = syncStats.failedCount + syncStats.conflictCount;

  let badgeStyle =
    'bg-[#E8EFEA] border-[#4A6B5D]/25 text-[#365447] hover:bg-[#dce7e0]';
  let Icon = Wifi;
  let label = 'Online';

  if (sessionExpired) {
    badgeStyle =
      'bg-[#F5E6E4] border-[#8F3D38]/30 text-[#8F3D38] hover:bg-[#efdad7]';
    Icon = AlertTriangle;
    label = 'Session perlu login ulang';
  } else if (!isOnline) {
    badgeStyle =
      'bg-[#EFECE4] border-[#6E5A38]/30 text-[#6E5A38] hover:bg-[#e7e2d5]';
    Icon = WifiOff;
    label =
      syncStats.totalQueued > 0
        ? `Offline — ${syncStats.totalQueued} menunggu sinkronisasi`
        : 'Offline — Data disimpan di perangkat';
  } else if (isSyncing) {
    badgeStyle =
      'bg-[#E4EDF2] border-[#3B6E8C]/30 text-[#2F5870] hover:bg-[#dae6ed]';
    Icon = RefreshCw;
    label = `Menyinkronkan ${syncStats.totalQueued || ''} transaksi...`.replace(
      /\s+/g,
      ' '
    );
  } else if (attentionCount > 0) {
    badgeStyle =
      'bg-[#F5E6E4] border-[#8F3D38]/30 text-[#8F3D38] hover:bg-[#efdad7]';
    Icon = AlertTriangle;
    label = `${attentionCount} transaksi membutuhkan perhatian`;
  } else if (syncStats.pendingCount > 0) {
    badgeStyle =
      'bg-[#EFECE4] border-[#6E5A38]/30 text-[#6E5A38] hover:bg-[#e7e2d5]';
    Icon = CloudUpload;
    label = `${syncStats.pendingCount} transaksi menunggu sinkronisasi`;
  } else if (justSyncedMessage) {
    badgeStyle =
      'bg-[#E8EFEA] border-[#4A6B5D]/30 text-[#365447] hover:bg-[#dce7e0]';
    Icon = CheckCircle2;
    label = justSyncedMessage;
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onOpenSyncCenter}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-semibold transition-colors cursor-pointer ${badgeStyle}`}
          title="Buka Pusat Sinkronisasi"
        >
          <Icon className={`h-3.5 w-3.5 shrink-0 ${isSyncing ? 'animate-spin' : ''}`} />
          <span>{label}</span>
        </button>

        {sessionExpired && isOnline && (
          <button
            type="button"
            onClick={onRelogin}
            className="inline-flex items-center rounded-full bg-[#8F3D38] px-3 py-1 text-[12px] font-semibold text-[#FAF9F6] hover:opacity-90 cursor-pointer"
          >
            Login Ulang
          </button>
        )}
      </div>

      {updateAvailable && (
        <div className="inline-flex items-center gap-2 rounded-full bg-[#E6EEF2] border border-[#3B6E8C]/30 px-3 py-1 text-[12px] text-[#2F5870]">
          <span className="font-medium">Pembaruan aplikasi tersedia</span>
          <button
            type="button"
            disabled={isFormOpen}
            onClick={onApplyUpdate}
            title={
              isFormOpen
                ? 'Selesaikan pengisian form terlebih dahulu'
                : 'Muat ulang ke versi terbaru'
            }
            className="font-bold underline disabled:opacity-50 cursor-pointer"
          >
            Perbarui Sekarang
          </button>
        </div>
      )}
    </div>
  );
}

