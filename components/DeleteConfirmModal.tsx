'use client';

import { useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { formatRupiah, formatTanggalID } from '@/lib/format';
import type { TransactionRow } from '@/lib/types';

interface DeleteConfirmModalProps {
  transaction: TransactionRow | null;
  onCancel: () => void;
  onConfirm: (id: string) => Promise<void>;
}

export default function DeleteConfirmModal({
  transaction,
  onCancel,
  onConfirm,
}: DeleteConfirmModalProps) {
  const [deleting, setDeleting] = useState(false);

  if (!transaction) return null;

  async function handleConfirm() {
    if (!transaction) return;
    setDeleting(true);
    try {
      await onConfirm(transaction.id);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(45, 45, 42, 0.35)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
    >
      <div className="w-full max-w-md rounded-[12px] bg-[#FAF9F6] border border-[#E4E2DC] p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-[#F5E6E4] text-[#8F3D38]">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h2
              id="delete-modal-title"
              className="text-[18px] font-semibold text-[#2D2D2A]"
            >
              Hapus Catatan Transaksi?
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="rounded-[6px] p-1 text-[#63625D] hover:bg-[#F3F2EE] cursor-pointer"
            aria-label="Tutup dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="text-[14px] text-[#63625D] mb-4">
          Catatan berikut akan dihapus permanen dari buku log dan tidak dapat
          dikembalikan:
        </p>

        <div className="rounded-[8px] bg-[#F3F2EE] border border-[#E4E2DC] p-3.5 text-[13px] space-y-1 mb-5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[#2D2D2A]">
              {transaction.nama_barang}
            </span>
            <span className="tabular-nums text-[#63625D]">
              {formatTanggalID(transaction.tanggal)}
            </span>
          </div>
          <div className="text-[#63625D] flex items-center justify-between gap-2">
            <span>
              {transaction.status} • {transaction.jumlah} {transaction.satuan}
            </span>
            <span className="tabular-nums font-medium text-[#2D2D2A]">
              {formatRupiah(transaction.harga)}
            </span>
          </div>
          <div className="text-[#63625D]">Alamat/Asal: {transaction.alamat}</div>
        </div>

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="rounded-[8px] border border-[#E4E2DC] bg-[#FDFCFA] hover:bg-[#F3F2EE] px-4 py-2 text-[14px] font-medium text-[#2D2D2A] cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={deleting}
            className="rounded-[8px] bg-[#8F3D38] hover:opacity-90 disabled:opacity-60 px-4 py-2 text-[14px] font-semibold text-[#FAF9F6] cursor-pointer"
          >
            {deleting ? 'Menghapus...' : 'Ya, Hapus Catatan'}
          </button>
        </div>
      </div>
    </div>
  );
}

