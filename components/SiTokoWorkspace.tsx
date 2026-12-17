'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  BookOpen,
  Calendar,
  ChevronDown,
  Download,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { getTodayLocalISO } from '@/lib/format';
import type { TransactionRow, TransactionSummary } from '@/lib/types';
import DeleteConfirmModal from './DeleteConfirmModal';
import SummaryStrip from './SummaryStrip';
import TransactionModal from './TransactionModal';
import TransactionTable from './TransactionTable';

type DateMode = 'ALL' | 'TODAY' | 'SINGLE';
type StatusFilter = 'ALL' | 'KELUAR' | 'MASUK';
type PaymentFilter = 'ALL' | 'TUNAI' | 'TRANSFER';

interface SiTokoWorkspaceProps {
  username: string;
  initialSupabaseConfigured: boolean;
  initialSupabaseMessage?: string;
}

const EMPTY_SUMMARY: TransactionSummary = {
  total_keluar_qty: 0,
  total_keluar_count: 0,
  total_masuk_qty: 0,
  total_masuk_count: 0,
  total_tunai: 0,
  total_transfer: 0,
};

export default function SiTokoWorkspace({
  username,
  initialSupabaseConfigured,
  initialSupabaseMessage,
}: SiTokoWorkspaceProps) {
  const router = useRouter();

  const [dateMode, setDateMode] = useState<DateMode>('ALL');
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getTodayLocalISO()
  );
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>('ALL');
  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');

  const [transactions, setTransactions] = useState<TransactionRow[]>([]);
  const [summary, setSummary] = useState<TransactionSummary>(EMPTY_SUMMARY);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [loading, setLoading] = useState<boolean>(initialSupabaseConfigured);
  const [apiError, setApiError] = useState<{
    code?: string;
    message: string;
  } | null>(
    initialSupabaseConfigured
      ? null
      : {
          code: 'SUPABASE_NOT_CONFIGURED',
          message:
            initialSupabaseMessage ||
            'Konfigurasi Supabase belum lengkap. Isi NEXT_PUBLIC_SUPABASE_URL di .env.local.',
        }
  );

  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [editingTx, setEditingTx] = useState<TransactionRow | null>(null);
  const [deletingTx, setDeletingTx] = useState<TransactionRow | null>(null);
  const [exportMenuOpen, setExportMenuOpen] = useState<boolean>(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);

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

  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    if (dateMode === 'TODAY') {
      params.set('tanggal', getTodayLocalISO());
    } else if (dateMode === 'SINGLE' && selectedDate) {
      params.set('tanggal', selectedDate);
    }

    if (statusFilter !== 'ALL') {
      params.set('status', statusFilter);
    }
    if (paymentFilter !== 'ALL') {
      params.set('metode_pembayaran', paymentFilter);
    }
    if (debouncedSearch) {
      params.set('search', debouncedSearch);
    }
    return params.toString();
  }, [dateMode, selectedDate, statusFilter, paymentFilter, debouncedSearch]);

  const fetchData = useCallback(async () => {
    try {
      const txParams = new URLSearchParams(queryString);
      txParams.set('include_suggestions', '1');

      const [txRes, sumRes] = await Promise.all([
        fetch(`/api/transactions?${txParams.toString()}`, {
          cache: 'no-store',
        }),
        fetch(`/api/transactions/summary?${queryString}`, {
          cache: 'no-store',
        }),
      ]);

      if (txRes.status === 401 || sumRes.status === 401) {
        router.push('/login');
        return;
      }

      const txJson = (await txRes.json()) as {
        transactions?: TransactionRow[];
        suggestions?: string[];
        error?: string;
        code?: string;
      };
      const sumJson = (await sumRes.json()) as {
        summary?: TransactionSummary;
        error?: string;
        code?: string;
      };

      if (!txRes.ok) {
        setApiError({
          code: txJson.code,
          message: txJson.error || 'Gagal memuat daftar transaksi.',
        });
        setTransactions([]);
        setSummary(EMPTY_SUMMARY);
        return;
      }

      setApiError(null);
      setTransactions(txJson.transactions ?? []);
      setSuggestions(txJson.suggestions ?? []);

      if (sumRes.ok && sumJson.summary) {
        setSummary(sumJson.summary);
      }
    } catch {
      setApiError({
        message: 'Gagal terhubung ke server. Periksa koneksi Anda.',
      });
    } finally {
      setLoading(false);
    }
  }, [queryString, router]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(true);
      void fetchData();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchData]);

  function handleOpenCreate() {
    setEditingTx(null);
    setModalOpen(true);
  }

  function handleOpenEdit(tx: TransactionRow) {
    setEditingTx(tx);
    setModalOpen(true);
  }

  function handleSaved(_saved: TransactionRow, keepOpen: boolean) {
    if (!keepOpen) {
      setModalOpen(false);
      setEditingTx(null);
    }
    void fetchData();
  }

  async function handleConfirmDelete(id: string) {
    const res = await fetch(`/api/transactions/${id}`, {
      method: 'DELETE',
    });

    if (res.status === 401) {
      router.push('/login');
      return;
    }

    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      setApiError({ message: err.error || 'Gagal menghapus catatan.' });
    } else {
      setDeletingTx(null);
      void fetchData();
    }
  }

  function getExportUrl(format: 'xlsx' | 'csv') {
    const params = new URLSearchParams(queryString);
    params.set('format', format);
    return `/api/transactions/export?${params.toString()}`;
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  const defaultModalDate =
    dateMode === 'SINGLE' && selectedDate ? selectedDate : getTodayLocalISO();

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#2D2D2A] pb-24 md:pb-10">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-[#F3F2EE] border-b border-[#E4E2DC]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-[#E8EFEA] text-[#4A6B5D]">
              <BookOpen className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[20px] font-bold leading-[1.3] text-[#2D2D2A]">
                  siToko<span className="text-[#4A6B5D]">.</span>
                </span>
                <span className="hidden sm:inline-block rounded-full bg-[#E8EFEA] px-2 py-0.5 text-[11px] font-semibold text-[#365447]">
                  Buku Log Digital
                </span>
              </div>
              <p className="text-[12px] text-[#63625D] truncate">
                Admin: {username}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Export Dropdown */}
            <div className="relative" ref={exportMenuRef}>
              <button
                type="button"
                onClick={() => setExportMenuOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#3B6E8C] hover:bg-[#305A73] px-3 sm:px-3.5 py-2 text-[13px] sm:text-[14px] font-semibold text-[#FAF9F6] transition-colors cursor-pointer"
              >
                <Download className="h-4 w-4" />
                <span className="hidden sm:inline">Export Excel/CSV</span>
                <span className="sm:hidden">Export</span>
                <ChevronDown className="h-3.5 w-3.5" />
              </button>

              {exportMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-48 rounded-[8px] bg-[#FDFCFA] border border-[#E4E2DC] py-1 shadow-sm z-40">
                  <a
                    href={getExportUrl('xlsx')}
                    onClick={() => setExportMenuOpen(false)}
                    className="block w-full text-left px-3.5 py-2 text-[13px] font-medium text-[#2D2D2A] hover:bg-[#F3F2EE]"
                  >
                    Unduh Excel (.xlsx)
                  </a>
                  <a
                    href={getExportUrl('csv')}
                    onClick={() => setExportMenuOpen(false)}
                    className="block w-full text-left px-3.5 py-2 text-[13px] font-medium text-[#2D2D2A] hover:bg-[#F3F2EE]"
                  >
                    Unduh CSV (.csv)
                  </a>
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
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#E4E2DC] bg-[#FDFCFA] hover:bg-[#E4E2DC]/50 px-3 py-2 text-[13px] font-medium text-[#63625D] hover:text-[#2D2D2A] transition-colors cursor-pointer"
              title="Keluar dari sesi"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="mx-auto w-full max-w-7xl px-4 sm:px-6 pt-5 space-y-5 flex-1">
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
                      : 'Terjadi Gangguan Data'}
                </p>
                <p>{apiError.message}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void fetchData()}
              className="inline-flex items-center gap-1.5 self-start sm:self-center rounded-[8px] bg-[#FAF9F6] px-3 py-1.5 text-[12px] font-semibold text-[#8F3D38] border border-[#8F3D38]/25 hover:bg-[#FDFCFA] cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Coba Lagi
            </button>
          </div>
        )}

        {/* Summary Strip */}
        <SummaryStrip summary={summary} loading={loading} />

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
                  onClick={() => setDateMode('SINGLE')}
                  className={`flex-1 sm:flex-none rounded-[6px] px-2.5 sm:px-3 py-1.5 text-[12px] sm:text-[13px] font-medium transition-colors cursor-pointer ${
                    dateMode === 'SINGLE'
                      ? 'bg-[#4A6B5D] text-[#FAF9F6]'
                      : 'text-[#63625D] hover:text-[#2D2D2A]'
                  }`}
                >
                  Pilih Tanggal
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
                  Semua Data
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
        <TransactionTable
          transactions={transactions}
          loading={loading}
          onEdit={handleOpenEdit}
          onDelete={(tx) => setDeletingTx(tx)}
          onCreateFirst={handleOpenCreate}
        />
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
          onSaved={handleSaved}
        />
      )}

      <DeleteConfirmModal
        transaction={deletingTx}
        onCancel={() => setDeletingTx(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
