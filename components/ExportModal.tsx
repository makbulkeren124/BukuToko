'use client';

import { useEffect, useState } from 'react';
import { Download, FileSpreadsheet, FileText, RefreshCw, X } from 'lucide-react';
import { getTodayLocalISO } from '@/lib/format';
import { queryLocalTransactions } from '@/lib/offline/transactions';
import type { TransactionFilters } from '@/lib/types';

export type ExportDateMode = 'ALL' | 'TODAY' | 'SINGLE' | 'RANGE';
export type ExportStatusOption = 'ALL' | 'KELUAR' | 'MASUK';
export type ExportPaymentOption = 'ALL' | 'TUNAI' | 'TRANSFER';

export interface ExportFilterSelection {
  dateMode: ExportDateMode;
  selectedDate: string;
  startDate: string;
  endDate: string;
  status: ExportStatusOption;
  payment: ExportPaymentOption;
  search: string;
}

interface ExportModalProps {
  initialSelection: ExportFilterSelection;
  pendingQueueCount: number;
  isOnline: boolean;
  onClose: () => void;
  onExport: (
    filters: TransactionFilters,
    format: 'xlsx' | 'csv' | 'pdf'
  ) => Promise<void>;
}

export function selectionToFilters(
  sel: ExportFilterSelection
): TransactionFilters {
  const f: TransactionFilters = {};
  if (sel.dateMode === 'TODAY') {
    f.tanggal = getTodayLocalISO();
  } else if (sel.dateMode === 'SINGLE' && sel.selectedDate) {
    f.tanggal = sel.selectedDate;
  } else if (sel.dateMode === 'RANGE') {
    if (sel.startDate) f.start_date = sel.startDate;
    if (sel.endDate) f.end_date = sel.endDate;
  }

  if (sel.status !== 'ALL') f.status = sel.status;
  if (sel.payment !== 'ALL') f.metode_pembayaran = sel.payment;
  if (sel.search.trim()) f.search = sel.search.trim();
  return f;
}

export default function ExportModal({
  initialSelection,
  pendingQueueCount,
  isOnline,
  onClose,
  onExport,
}: ExportModalProps) {
  const [dateMode, setDateMode] = useState<ExportDateMode>(
    () => initialSelection.dateMode
  );
  const [selectedDate, setSelectedDate] = useState<string>(
    () => initialSelection.selectedDate || getTodayLocalISO()
  );
  const [startDate, setStartDate] = useState<string>(
    () => initialSelection.startDate || getTodayLocalISO()
  );
  const [endDate, setEndDate] = useState<string>(
    () => initialSelection.endDate || getTodayLocalISO()
  );
  const [status, setStatus] = useState<ExportStatusOption>(
    () => initialSelection.status
  );
  const [payment, setPayment] = useState<ExportPaymentOption>(
    () => initialSelection.payment
  );
  const [search, setSearch] = useState<string>(() => initialSelection.search);
  const [format, setFormat] = useState<'xlsx' | 'csv' | 'pdf'>('xlsx');
  const [previewCount, setPreviewCount] = useState<number | null>(null);
  const [exporting, setExporting] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    const filters = selectionToFilters({
      dateMode,
      selectedDate,
      startDate,
      endDate,
      status,
      payment,
      search,
    });
    void queryLocalTransactions(filters).then((rows) => {
      if (active) setPreviewCount(rows.length);
    });
    return () => {
      active = false;
    };
  }, [dateMode, selectedDate, startDate, endDate, status, payment, search]);

  async function handleDownload() {
    setExporting(true);
    try {
      const filters = selectionToFilters({
        dateMode,
        selectedDate,
        startDate,
        endDate,
        status,
        payment,
        search,
      });
      await onExport(filters, format);
      onClose();
    } finally {
      setExporting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      style={{ backgroundColor: 'rgba(45, 45, 42, 0.35)' }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !exporting) {
          onClose();
        }
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
    >
      <div className="w-full sm:max-w-lg max-h-[92dvh] flex flex-col rounded-t-[16px] sm:rounded-[12px] bg-[#FAF9F6] border border-[#E4E2DC] overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-[#E4E2DC]">
          <div>
            <h2
              id="export-modal-title"
              className="text-[17px] font-semibold text-[#2D2D2A]"
            >
              Ekspor Laporan Transaksi
            </h2>
            <p className="text-[12px] text-[#63625D]">
              File Excel dilengkapi AutoFilter &amp; sheet Ringkasan + Filter.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={exporting}
            className="rounded-[8px] p-1.5 text-[#63625D] hover:bg-[#F3F2EE] cursor-pointer"
            aria-label="Tutup dialog ekspor"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-4">
          {pendingQueueCount > 0 && (
            <div className="rounded-[8px] bg-[#EFECE4] border border-[#6E5A38]/25 px-3.5 py-2.5 text-[12px] text-[#6E5A38]">
              {isOnline
                ? `Terdapat ${pendingQueueCount} data menunggu sinkronisasi — sistem akan menyinkronkan otomatis sebelum mengunduh agar data file lengkap.`
                : `Sedang offline dengan ${pendingQueueCount} data lokal — file akan diekspor dari data perangkat termasuk catatan yang belum disinkronkan.`}
            </div>
          )}

          {/* Periode Tanggal */}
          <div>
            <label className="block text-[12px] font-semibold uppercase tracking-[0.04em] text-[#63625D] mb-1.5">
              Periode Tanggal
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 rounded-[10px] bg-[#F3F2EE] p-1 border border-[#E4E2DC]">
              {(
                [
                  { id: 'ALL', label: 'Semua' },
                  { id: 'TODAY', label: 'Hari Ini' },
                  { id: 'SINGLE', label: '1 Tanggal' },
                  { id: 'RANGE', label: 'Rentang' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDateMode(opt.id)}
                  className={`rounded-[7px] py-1.5 px-2 text-[12px] font-semibold transition-colors cursor-pointer ${
                    dateMode === opt.id
                      ? 'bg-[#4A6B5D] text-[#FAF9F6]'
                      : 'text-[#63625D] hover:text-[#2D2D2A]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {dateMode === 'SINGLE' && (
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="mt-2 w-full rounded-[8px] bg-[#FDFCFA] border border-[#E4E2DC] px-3 py-2 text-[13px] tabular-nums text-[#2D2D2A] focus:border-[#4A6B5D] focus:outline-none"
              />
            )}

            {dateMode === 'RANGE' && (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <div>
                  <span className="block text-[11px] text-[#63625D] mb-1">
                    Dari Tanggal
                  </span>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full rounded-[8px] bg-[#FDFCFA] border border-[#E4E2DC] px-3 py-2 text-[13px] tabular-nums text-[#2D2D2A] focus:border-[#4A6B5D] focus:outline-none"
                  />
                </div>
                <div>
                  <span className="block text-[11px] text-[#63625D] mb-1">
                    Sampai Tanggal
                  </span>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full rounded-[8px] bg-[#FDFCFA] border border-[#E4E2DC] px-3 py-2 text-[13px] tabular-nums text-[#2D2D2A] focus:border-[#4A6B5D] focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Status & Metode Pembayaran */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-semibold uppercase tracking-[0.04em] text-[#63625D] mb-1.5">
                Status Barang
              </label>
              <div className="grid grid-cols-3 gap-1 rounded-[8px] bg-[#F3F2EE] p-1 border border-[#E4E2DC]">
                {(['ALL', 'KELUAR', 'MASUK'] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setStatus(opt)}
                    className={`rounded-[6px] py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${
                      status === opt
                        ? 'bg-[#E6EEF2] text-[#2F5870]'
                        : 'text-[#63625D] hover:text-[#2D2D2A]'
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
            </div>

            <div>
              <label className="block text-[12px] font-semibold uppercase tracking-[0.04em] text-[#63625D] mb-1.5">
                Pembayaran
              </label>
              <div className="grid grid-cols-3 gap-1 rounded-[8px] bg-[#F3F2EE] p-1 border border-[#E4E2DC]">
                {(['ALL', 'TUNAI', 'TRANSFER'] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setPayment(opt)}
                    className={`rounded-[6px] py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${
                      payment === opt
                        ? 'bg-[#E6EEF2] text-[#2F5870]'
                        : 'text-[#63625D] hover:text-[#2D2D2A]'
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
          </div>

          {/* Kata Kunci */}
          <div>
            <label
              htmlFor="export-search"
              className="block text-[12px] font-semibold uppercase tracking-[0.04em] text-[#63625D] mb-1.5"
            >
              Kata Kunci (Opsional)
            </label>
            <input
              id="export-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Nama barang, alamat, bank, pengirim, atau catatan..."
              className="w-full rounded-[8px] bg-[#FDFCFA] border border-[#E4E2DC] px-3 py-2 text-[13px] text-[#2D2D2A] placeholder:text-[#96948E] focus:border-[#4A6B5D] focus:outline-none"
            />
          </div>

          {/* Format File */}
          <div>
            <label className="block text-[12px] font-semibold uppercase tracking-[0.04em] text-[#63625D] mb-1.5">
              Format File
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setFormat('xlsx')}
                className={`rounded-[8px] border p-2.5 flex items-center gap-2 text-left transition-colors cursor-pointer ${
                  format === 'xlsx'
                    ? 'bg-[#E4EDF2] border-[#3B6E8C] text-[#2F5870]'
                    : 'bg-[#FDFCFA] border-[#E4E2DC] text-[#63625D] hover:bg-[#F3F2EE]'
                }`}
              >
                <FileSpreadsheet className="h-4 w-4 shrink-0" />
                <div>
                  <p className="text-[13px] font-semibold">Excel (.xlsx)</p>
                  <p className="text-[11px] opacity-80">
                    AutoFilter + Ringkasan
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setFormat('pdf')}
                className={`rounded-[8px] border p-2.5 flex items-center gap-2 text-left transition-colors cursor-pointer ${
                  format === 'pdf'
                    ? 'bg-[#E4EDF2] border-[#3B6E8C] text-[#2F5870]'
                    : 'bg-[#FDFCFA] border-[#E4E2DC] text-[#63625D] hover:bg-[#F3F2EE]'
                }`}
              >
                <FileText className="h-4 w-4 shrink-0" />
                <div>
                  <p className="text-[13px] font-semibold">PDF (.pdf)</p>
                  <p className="text-[11px] opacity-80">
                    Siap cetak A4 Lanskap
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setFormat('csv')}
                className={`rounded-[8px] border p-2.5 flex items-center gap-2 text-left transition-colors cursor-pointer ${
                  format === 'csv'
                    ? 'bg-[#E4EDF2] border-[#3B6E8C] text-[#2F5870]'
                    : 'bg-[#FDFCFA] border-[#E4E2DC] text-[#63625D] hover:bg-[#F3F2EE]'
                }`}
              >
                <FileText className="h-4 w-4 shrink-0" />
                <div>
                  <p className="text-[13px] font-semibold">CSV (.csv)</p>
                  <p className="text-[11px] opacity-80">UTF-8 BOM untuk Excel</p>
                </div>
              </button>
            </div>
          </div>

          <div className="rounded-[8px] bg-[#F3F2EE] border border-[#E4E2DC] px-3.5 py-2 text-[12px] text-[#63625D] flex items-center justify-between">
            <span>Perkiraan data cocok di perangkat:</span>
            <span className="font-bold text-[#2D2D2A] tabular-nums">
              {previewCount === null ? '...' : `${previewCount} transaksi`}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3 border-t border-[#E4E2DC] bg-[#FAF9F6]">
          <button
            type="button"
            onClick={onClose}
            disabled={exporting}
            className="rounded-[8px] border border-[#E4E2DC] bg-[#FDFCFA] hover:bg-[#F3F2EE] px-4 py-2 text-[13px] font-medium text-[#2D2D2A] cursor-pointer"
          >
            Batal
          </button>

          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleDownload()}
            className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#3B6E8C] hover:bg-[#305A73] disabled:opacity-60 px-4 py-2 text-[13px] font-semibold text-[#FAF9F6] cursor-pointer"
          >
            {exporting ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            {exporting
              ? 'Menyiapkan...'
              : `Unduh ${format === 'xlsx' ? 'Excel (.xlsx)' : format === 'pdf' ? 'PDF (.pdf)' : 'CSV (.csv)'}`}
          </button>
        </div>
      </div>
    </div>
  );
}

