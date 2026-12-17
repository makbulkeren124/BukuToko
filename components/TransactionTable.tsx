'use client';

import {
  AlertTriangle,
  BookOpen,
  Clock,
  Pencil,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { formatRupiah, formatTanggalID } from '@/lib/format';
import type {
  LocalTransactionRecord,
  TransactionRow,
  TransactionSyncStatus,
} from '@/lib/types';
import { TransactionTableSkeleton } from './WorkspaceSkeleton';

type TableTransaction = TransactionRow & {
  syncStatus?: TransactionSyncStatus;
  syncError?: string;
};

interface TransactionTableProps {
  transactions: LocalTransactionRecord[];
  loading: boolean;
  onEdit: (tx: LocalTransactionRecord) => void;
  onDelete: (tx: LocalTransactionRecord) => void;
  onCreateFirst: () => void;
}

function SyncStatusBadge({ status }: { status?: TransactionSyncStatus }) {
  if (!status || status === 'SYNCED') return null;

  if (status === 'SYNCING') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#E4EDF2] px-2 py-0.5 text-[11px] font-medium text-[#2F5870]">
        <RefreshCw className="h-2.5 w-2.5 animate-spin" />
        Menyinkronkan
      </span>
    );
  }

  if (status === 'FAILED' || status === 'CONFLICT') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#F5E6E4] px-2 py-0.5 text-[11px] font-medium text-[#8F3D38]">
        <AlertTriangle className="h-2.5 w-2.5" />
        {status === 'CONFLICT' ? 'Konflik' : 'Gagal Sinkron'}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#EFECE4] px-2 py-0.5 text-[11px] font-medium text-[#6E5A38]">
      <Clock className="h-2.5 w-2.5" />
      Menunggu Sinkron
    </span>
  );
}

function StatusBadge({ status }: { status: TransactionRow['status'] }) {
  if (status === 'KELUAR') {
    return (
      <span className="inline-flex items-center rounded-full bg-[#E6EFEA] px-2.5 py-0.5 text-[12px] font-semibold text-[#365447]">
        KELUAR
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-[#EFECE4] px-2.5 py-0.5 text-[12px] font-semibold text-[#6E5A38]">
      MASUK
    </span>
  );
}

function PaymentCell({ tx }: { tx: TableTransaction }) {
  if (!tx.metode_pembayaran) {
    return <span className="text-[#96948E]">-</span>;
  }

  if (tx.metode_pembayaran === 'TUNAI') {
    return (
      <span className="inline-flex items-center rounded-full bg-[#ECEBE6] px-2.5 py-0.5 text-[12px] font-semibold text-[#2D2D2A]">
        Tunai
      </span>
    );
  }

  return (
    <div className="flex flex-col items-start gap-0.5">
      <span className="inline-flex items-center rounded-full bg-[#E4EDF2] px-2.5 py-0.5 text-[12px] font-semibold text-[#2F5870]">
        Transfer - {tx.bank_transfer || '-'}
      </span>
      <span className="text-[12px] leading-[1.4] text-[#63625D]">
        Dari: {tx.pengirim_transfer || '-'}
      </span>
    </div>
  );
}

export default function TransactionTable({
  transactions,
  loading,
  onEdit,
  onDelete,
  onCreateFirst,
}: TransactionTableProps) {
  if (loading) {
    return <TransactionTableSkeleton />;
  }

  if (!loading && transactions.length === 0) {
    return (
      <div className="rounded-[10px] border border-[#E4E2DC] bg-[#F3F2EE] p-10 text-center">
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-[10px] bg-[#E8EFEA] text-[#4A6B5D]">
          <BookOpen className="h-5 w-5" />
        </div>
        <h3 className="text-[16px] font-semibold text-[#2D2D2A]">
          Belum ada catatan barang
        </h3>
        <p className="mt-1 text-[13px] text-[#63625D] max-w-md mx-auto">
          Tidak ada transaksi yang cocok dengan filter aktif, atau buku log masih
          kosong.
        </p>
        <button
          type="button"
          onClick={onCreateFirst}
          className="mt-4 inline-flex items-center rounded-[8px] bg-[#4A6B5D] hover:bg-[#3D594D] px-4 py-2 text-[14px] font-semibold text-[#FAF9F6] transition-colors cursor-pointer"
        >
          + Catat Barang Pertama
        </button>
      </div>
    );
  }

  return (
    <>
      {/* Tampilan Desktop: Tabel Buku Besar Digital */}
      <div className="hidden md:block overflow-x-auto rounded-[10px] border border-[#E4E2DC] bg-[#FAF9F6]">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="bg-[#F3F2EE] border-b border-[#E4E2DC]">
              <th className="py-3 px-3.5 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#63625D] whitespace-nowrap">
                Tanggal
              </th>
              <th className="py-3 px-3.5 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#63625D]">
                Nama Barang
              </th>
              <th className="py-3 px-3.5 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#63625D] text-right whitespace-nowrap">
                Jumlah
              </th>
              <th className="py-3 px-3.5 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#63625D] whitespace-nowrap">
                Status
              </th>
              <th className="py-3 px-3.5 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#63625D] text-right whitespace-nowrap">
                Harga
              </th>
              <th className="py-3 px-3.5 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#63625D]">
                Alamat / Asal
              </th>
              <th className="py-3 px-3.5 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#63625D]">
                Pembayaran
              </th>
              <th className="py-3 px-3.5 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#63625D] text-center whitespace-nowrap">
                Aksi
              </th>
            </tr>
          </thead>
          <tbody>
            {transactions.map((tx) => (
              <tr
                key={tx.id}
                className="bg-[#FAF9F6] hover:bg-[#F3F2EE] border-b border-[#E4E2DC] last:border-b-0 transition-colors"
              >
                <td className="py-3 px-3.5 text-[14px] tabular-nums text-[#2D2D2A] whitespace-nowrap align-top">
                  {formatTanggalID(tx.tanggal)}
                </td>
                <td className="py-3 px-3.5 text-[14px] align-top">
                  <div className="font-medium text-[#2D2D2A]">
                    {tx.nama_barang}
                  </div>
                  {tx.catatan && (
                    <div className="mt-0.5 text-[12px] text-[#63625D]">
                      Catatan: {tx.catatan}
                    </div>
                  )}
                  {tx.syncStatus && tx.syncStatus !== 'SYNCED' && (
                    <div className="mt-1">
                      <SyncStatusBadge status={tx.syncStatus} />
                    </div>
                  )}
                </td>
                <td className="py-3 px-3.5 text-[14px] font-medium tabular-nums text-[#2D2D2A] text-right whitespace-nowrap align-top">
                  {tx.jumlah} {tx.satuan}
                </td>
                <td className="py-3 px-3.5 align-top whitespace-nowrap">
                  <StatusBadge status={tx.status} />
                </td>
                <td
                  className={`py-3 px-3.5 text-[14px] font-medium tabular-nums text-right whitespace-nowrap align-top ${
                    tx.harga === null ? 'text-[#96948E]' : 'text-[#2D2D2A]'
                  }`}
                >
                  {formatRupiah(tx.harga)}
                </td>
                <td className="py-3 px-3.5 text-[14px] text-[#2D2D2A] align-top">
                  {tx.alamat === 'Ambil Sendiri' ? (
                    <span className="inline-flex items-center rounded-full bg-[#E8EFEA] px-2.5 py-0.5 text-[12px] font-medium text-[#365447]">
                      Ambil Sendiri
                    </span>
                  ) : (
                    tx.alamat
                  )}
                </td>
                <td className="py-3 px-3.5 text-[14px] align-top">
                  <PaymentCell tx={tx} />
                </td>
                <td className="py-3 px-3.5 align-top">
                  <div className="flex items-center justify-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onEdit(tx)}
                      className="rounded-[6px] p-1.5 text-[#3B6E8C] hover:bg-[#E6EEF2] transition-colors cursor-pointer"
                      aria-label={`Edit ${tx.nama_barang}`}
                      title="Edit catatan"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(tx)}
                      className="rounded-[6px] p-1.5 text-[#8F3D38] hover:bg-[#F5E6E4] transition-colors cursor-pointer"
                      aria-label={`Hapus ${tx.nama_barang}`}
                      title="Hapus catatan"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Tampilan Mobile (< 768px): Kartu Log Vertikal */}
      <div className="md:hidden space-y-3">
        {transactions.map((tx) => (
          <article
            key={tx.id}
            className="rounded-[10px] bg-[#F3F2EE] border border-[#E4E2DC] p-4 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[13px] font-medium tabular-nums text-[#63625D]">
                  {formatTanggalID(tx.tanggal)}
                </span>
                <SyncStatusBadge status={tx.syncStatus} />
              </div>
              <StatusBadge status={tx.status} />
            </div>

            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-[15px] font-semibold text-[#2D2D2A] leading-snug">
                  {tx.nama_barang}
                </h3>
                <p className="text-[13px] text-[#63625D] tabular-nums mt-0.5">
                  Jumlah: {tx.jumlah} {tx.satuan}
                </p>
              </div>
              <div
                className={`text-[15px] font-bold tabular-nums shrink-0 ${
                  tx.harga === null ? 'text-[#96948E]' : 'text-[#2D2D2A]'
                }`}
              >
                {formatRupiah(tx.harga)}
              </div>
            </div>

            <div className="text-[13px] text-[#2D2D2A] pt-1 border-t border-[#E4E2DC] space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <span className="text-[#63625D] shrink-0">
                  {tx.status === 'KELUAR' ? 'Tujuan:' : 'Asal:'}
                </span>
                <span className="font-medium text-right">{tx.alamat}</span>
              </div>

              <div className="flex items-start justify-between gap-2">
                <span className="text-[#63625D] shrink-0">Pembayaran:</span>
                <div className="text-right">
                  {!tx.metode_pembayaran ? (
                    <span className="text-[#96948E]">-</span>
                  ) : tx.metode_pembayaran === 'TUNAI' ? (
                    <span className="inline-flex items-center rounded-full bg-[#ECEBE6] px-2.5 py-0.5 text-[12px] font-semibold text-[#2D2D2A]">
                      Tunai
                    </span>
                  ) : (
                    <div className="flex flex-col items-end gap-0.5">
                      <span className="inline-flex items-center rounded-full bg-[#E4EDF2] px-2.5 py-0.5 text-[12px] font-semibold text-[#2F5870]">
                        Transfer - {tx.bank_transfer || '-'}
                      </span>
                      <span className="text-[12px] text-[#63625D]">
                        Dari: {tx.pengirim_transfer || '-'}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {tx.catatan && (
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[#63625D] shrink-0">Catatan:</span>
                  <span className="text-[#2D2D2A] text-right">
                    {tx.catatan}
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E4E2DC]">
              <button
                type="button"
                onClick={() => onEdit(tx)}
                className="inline-flex items-center gap-1 rounded-[6px] bg-[#E6EEF2] px-3 py-1.5 text-[12px] font-semibold text-[#3B6E8C] cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </button>
              <button
                type="button"
                onClick={() => onDelete(tx)}
                className="inline-flex items-center gap-1 rounded-[6px] bg-[#F5E6E4] px-3 py-1.5 text-[12px] font-semibold text-[#8F3D38] cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Hapus
              </button>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}

