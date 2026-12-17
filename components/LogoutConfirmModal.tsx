'use client';

import { useState } from 'react';
import { AlertTriangle, CloudUpload, X } from 'lucide-react';

interface LogoutConfirmModalProps {
  open: boolean;
  pendingCount: number;
  isOnline: boolean;
  onCancel: () => void;
  onSyncAndLogout: () => Promise<void>;
  onDiscardAndLogout: () => Promise<void>;
}

export default function LogoutConfirmModal({
  open,
  pendingCount,
  isOnline,
  onCancel,
  onSyncAndLogout,
  onDiscardAndLogout,
}: LogoutConfirmModalProps) {
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(45, 45, 42, 0.35)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="logout-warning-title"
    >
      <div className="w-full max-w-md rounded-[12px] bg-[#FAF9F6] border border-[#E4E2DC] p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-[#F5E6E4] text-[#8F3D38]">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h2
              id="logout-warning-title"
              className="text-[17px] font-semibold text-[#2D2D2A]"
            >
              Masih Ada Data Belum Tersinkron
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-[6px] p-1 text-[#63625D] hover:bg-[#F3F2EE] cursor-pointer"
            aria-label="Tutup dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="text-[14px] text-[#63625D] leading-relaxed mb-5">
          Terdapat{' '}
          <strong className="text-[#2D2D2A]">{pendingCount} perubahan</strong>{' '}
          di perangkat ini yang belum terkirim ke server. Demi keamanan agar
          data akun tidak tertinggal untuk pengguna lain, data lokal akan
          dibersihkan saat keluar.
        </p>

        <div className="flex flex-col gap-2">
          {isOnline && (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onSyncAndLogout();
                } finally {
                  setBusy(false);
                }
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-[8px] bg-[#4A6B5D] hover:bg-[#3D594D] disabled:opacity-60 px-4 py-2.5 text-[14px] font-semibold text-[#FAF9F6] cursor-pointer"
            >
              <CloudUpload className="h-4 w-4" />
              {busy ? 'Menyinkronkan...' : 'Sinkronkan Lalu Keluar'}
            </button>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onDiscardAndLogout();
              } finally {
                setBusy(false);
              }
            }}
            className="w-full rounded-[8px] bg-[#F5E6E4] hover:opacity-90 disabled:opacity-60 px-4 py-2.5 text-[13px] font-semibold text-[#8F3D38] cursor-pointer"
          >
            Tetap Keluar &amp; Hapus Antrean Lokal
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="w-full rounded-[8px] border border-[#E4E2DC] bg-[#FDFCFA] hover:bg-[#F3F2EE] px-4 py-2 text-[14px] font-medium text-[#2D2D2A] cursor-pointer"
          >
            Batal
          </button>
        </div>
      </div>
    </div>
  );
}

