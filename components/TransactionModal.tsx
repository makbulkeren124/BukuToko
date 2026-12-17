'use client';

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { Check, Lock, Plus, Unlock, X } from 'lucide-react';
import {
  formatNumericInput,
  getTodayLocalISO,
  parseRupiahInput,
} from '@/lib/format';
import {
  BANK_PRESETS,
  SATUAN_PRESETS,
  type PaymentMethod,
  type TransactionPayload,
  type TransactionRow,
  type TransactionStatus,
} from '@/lib/types';

interface TransactionModalProps {
  editingTransaction: TransactionRow | null;
  suggestions: string[];
  defaultDate?: string;
  onClose: () => void;
  onSaved: (saved: TransactionRow, keepOpen: boolean) => void;
}

export default function TransactionModal({
  editingTransaction,
  suggestions,
  defaultDate,
  onClose,
  onSaved,
}: TransactionModalProps) {
  const isEdit = Boolean(editingTransaction);
  const namaBarangRef = useRef<HTMLInputElement>(null);

  const [tanggal, setTanggal] = useState<string>(
    () => editingTransaction?.tanggal ?? defaultDate ?? getTodayLocalISO()
  );
  const [dateLocked, setDateLocked] = useState<boolean>(true);
  const [status, setStatus] = useState<TransactionStatus>(
    () => editingTransaction?.status ?? 'KELUAR'
  );
  const [namaBarang, setNamaBarang] = useState<string>(
    () => editingTransaction?.nama_barang ?? ''
  );
  const [showSuggestions, setShowSuggestions] = useState<boolean>(false);
  const [jumlah, setJumlah] = useState<string>(() =>
    editingTransaction ? String(editingTransaction.jumlah) : '1'
  );
  const [satuan, setSatuan] = useState<string>(
    () => editingTransaction?.satuan || 'Unit'
  );
  const [hargaText, setHargaText] = useState<string>(() =>
    editingTransaction && editingTransaction.harga !== null
      ? formatNumericInput(String(editingTransaction.harga))
      : ''
  );
  const [alamat, setAlamat] = useState<string>(
    () => editingTransaction?.alamat ?? ''
  );
  const [metodePembayaran, setMetodePembayaran] = useState<PaymentMethod | ''>(
    () => editingTransaction?.metode_pembayaran ?? ''
  );
  const [bankTransfer, setBankTransfer] = useState<string>(
    () => editingTransaction?.bank_transfer ?? ''
  );
  const [pengirimTransfer, setPengirimTransfer] = useState<string>(
    () => editingTransaction?.pengirim_transfer ?? ''
  );
  const [catatan, setCatatan] = useState<string>(
    () => editingTransaction?.catatan ?? ''
  );
  const [showCatatan, setShowCatatan] = useState<boolean>(() =>
    Boolean(editingTransaction?.catatan)
  );

  const [error, setError] = useState<string | null>(null);
  const [batchSuccess, setBatchSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState<boolean>(false);

  // Tutup modal dengan tombol Escape
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !saving) {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, saving]);

  const filteredSuggestions = useMemo(() => {
    const query = namaBarang.trim().toLowerCase();
    if (!query) return suggestions.slice(0, 6);
    return suggestions
      .filter(
        (item) =>
          item.toLowerCase().includes(query) &&
          item.toLowerCase() !== query
      )
      .slice(0, 6);
  }, [namaBarang, suggestions]);

  function handleStatusChange(nextStatus: TransactionStatus) {
    setStatus(nextStatus);
    setError(null);
    if (nextStatus === 'MASUK' && metodePembayaran === '') {
      setBankTransfer('');
      setPengirimTransfer('');
    }
  }

  function handlePaymentMethodChange(nextMethod: PaymentMethod | '') {
    setMetodePembayaran(nextMethod);
    setError(null);
    // PRD 7.3: Pembersihan otomatis field transfer bila beralih ke TUNAI atau kosong
    if (nextMethod !== 'TRANSFER') {
      setBankTransfer('');
      setPengirimTransfer('');
    }
  }

  function buildPayloadAndValidate(): {
    ok: boolean;
    payload?: TransactionPayload;
    error?: string;
  } {
    if (!tanggal) {
      return { ok: false, error: 'Tanggal wajib diisi.' };
    }
    if (!namaBarang.trim()) {
      return { ok: false, error: 'Nama barang wajib diisi.' };
    }
    const parsedJumlah = Number.parseInt(jumlah, 10);
    if (!Number.isInteger(parsedJumlah) || parsedJumlah < 1) {
      return { ok: false, error: 'Jumlah barang minimal 1.' };
    }
    const cleanSatuan = satuan.trim() || 'Unit';
    const parsedHarga = parseRupiahInput(hargaText);

    if (status === 'KELUAR' && parsedHarga === null) {
      return {
        ok: false,
        error: 'Harga barang wajib diisi untuk barang KELUAR.',
      };
    }

    if (!alamat.trim()) {
      return {
        ok: false,
        error:
          status === 'MASUK'
            ? 'Asal barang / nama supplier wajib diisi.'
            : 'Alamat pengiriman atau "Ambil Sendiri" wajib diisi.',
      };
    }

    if (status === 'KELUAR' && !metodePembayaran) {
      return {
        ok: false,
        error:
          'Metode pembayaran (Tunai atau Transfer) wajib dipilih untuk barang KELUAR.',
      };
    }

    const cleanMethod: PaymentMethod | null =
      metodePembayaran === 'TUNAI' || metodePembayaran === 'TRANSFER'
        ? metodePembayaran
        : null;

    if (cleanMethod === 'TRANSFER') {
      if (!bankTransfer.trim()) {
        return {
          ok: false,
          error: 'Nama Bank wajib diisi saat memilih metode Transfer.',
        };
      }
      if (!pengirimTransfer.trim()) {
        return {
          ok: false,
          error:
            'Kolom "Transfer Dari Mana" (Nama Pengirim) wajib diisi saat memilih Transfer.',
        };
      }
    }

    return {
      ok: true,
      payload: {
        tanggal,
        nama_barang: namaBarang.trim(),
        jumlah: parsedJumlah,
        satuan: cleanSatuan,
        status,
        harga: parsedHarga,
        alamat: alamat.trim(),
        metode_pembayaran: cleanMethod,
        bank_transfer: cleanMethod === 'TRANSFER' ? bankTransfer.trim() : null,
        pengirim_transfer:
          cleanMethod === 'TRANSFER' ? pengirimTransfer.trim() : null,
        catatan: catatan.trim() || null,
      },
    };
  }

  async function submitTransaction(keepOpen: boolean) {
    setError(null);
    setBatchSuccess(null);

    const validated = buildPayloadAndValidate();
    if (!validated.ok || !validated.payload) {
      setError(validated.error || 'Periksa kembali isian form.');
      return;
    }

    setSaving(true);
    try {
      const endpoint = editingTransaction
        ? `/api/transactions/${editingTransaction.id}`
        : '/api/transactions';
      const method = editingTransaction ? 'PUT' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validated.payload),
      });

      const data = (await res.json()) as {
        transaction?: TransactionRow;
        error?: string;
      };

      if (!res.ok || !data.transaction) {
        setError(data.error || 'Gagal menyimpan catatan transaksi.');
        return;
      }

      onSaved(data.transaction, keepOpen);

      if (keepOpen && !editingTransaction) {
        if (!dateLocked) {
          setTanggal(getTodayLocalISO());
        }
        setNamaBarang('');
        setJumlah('1');
        setSatuan('Unit');
        setHargaText('');
        setAlamat('');
        setMetodePembayaran('');
        setBankTransfer('');
        setPengirimTransfer('');
        setCatatan('');
        setShowCatatan(false);
        setBatchSuccess(
          `Tersimpan (${data.transaction.nama_barang}). Silakan catat berikutnya.`
        );
        setTimeout(() => {
          namaBarangRef.current?.focus();
        }, 50);
      }
    } catch {
      setError('Terjadi gangguan jaringan saat menyimpan data.');
    } finally {
      setSaving(false);
    }
  }

  function handleFormSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void submitTransaction(false);
  }

  const inputClass =
    'w-full rounded-[8px] bg-[#FDFCFA] border border-[#E4E2DC] px-3 py-2 text-[14px] text-[#2D2D2A] placeholder:text-[#96948E] focus:border-[#4A6B5D] focus:outline-none';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      style={{ backgroundColor: 'rgba(45, 45, 42, 0.35)' }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !saving) {
          onClose();
        }
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="transaction-modal-title"
    >
      <div className="w-full sm:max-w-lg max-h-[92dvh] flex flex-col rounded-t-[16px] sm:rounded-[12px] bg-[#FAF9F6] border border-[#E4E2DC] overflow-hidden">
        {/* Handle bar khusus mobile */}
        <div className="sm:hidden pt-2 pb-0.5 flex justify-center shrink-0">
          <span className="h-1 w-9 rounded-full bg-[#E4E2DC]" />
        </div>

        {/* Sticky Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-[#E4E2DC] shrink-0">
          <h2
            id="transaction-modal-title"
            className="text-[16px] sm:text-[17px] font-semibold text-[#2D2D2A]"
          >
            {isEdit ? 'Edit Catatan' : 'Catat Barang'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-[8px] p-1.5 text-[#63625D] hover:bg-[#F3F2EE] cursor-pointer"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form with Scrollable Body + Sticky Footer */}
        <form
          onSubmit={handleFormSubmit}
          className="flex flex-col flex-1 min-h-0"
        >
          <div className="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-5 py-3.5 space-y-3.5">
            {error && (
              <div
                role="alert"
                className="rounded-[8px] bg-[#F5E6E4] px-3 py-2 text-[13px] font-medium text-[#8F3D38]"
              >
                {error}
              </div>
            )}

            {batchSuccess && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-[8px] bg-[#E8EFEA] px-3 py-2 text-[13px] font-medium text-[#365447]"
              >
                <Check className="h-4 w-4 shrink-0" />
                <span>{batchSuccess}</span>
              </div>
            )}

            {/* Toggle Status Minimalis */}
            <div className="grid grid-cols-2 gap-1 rounded-[10px] bg-[#F3F2EE] p-1 border border-[#E4E2DC]">
              <button
                type="button"
                onClick={() => handleStatusChange('KELUAR')}
                className={`rounded-[7px] py-2 px-3 text-[13px] font-semibold transition-colors cursor-pointer ${
                  status === 'KELUAR'
                    ? 'bg-[#4A6B5D] text-[#FAF9F6]'
                    : 'text-[#63625D] hover:text-[#2D2D2A]'
                }`}
              >
                Keluar (Terbeli)
              </button>
              <button
                type="button"
                onClick={() => handleStatusChange('MASUK')}
                className={`rounded-[7px] py-2 px-3 text-[13px] font-semibold transition-colors cursor-pointer ${
                  status === 'MASUK'
                    ? 'bg-[#3B6E8C] text-[#FAF9F6]'
                    : 'text-[#63625D] hover:text-[#2D2D2A]'
                }`}
              >
                Masuk (Stok Toko)
              </button>
            </div>

            {/* Nama Barang + Autocomplete */}
            <div className="relative">
              <label
                htmlFor="tx-nama-barang"
                className="block text-[12px] font-semibold text-[#63625D] mb-1"
              >
                Nama Barang <span className="text-[#8F3D38]">*</span>
              </label>
              <input
                ref={namaBarangRef}
                id="tx-nama-barang"
                type="text"
                required
                autoComplete="off"
                value={namaBarang}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => {
                  setTimeout(() => setShowSuggestions(false), 150);
                }}
                onChange={(e) => {
                  setNamaBarang(e.target.value);
                  setShowSuggestions(true);
                }}
                placeholder="Contoh: Sofa 3.2.1 Turky Coklat"
                className={inputClass}
              />
              {showSuggestions && filteredSuggestions.length > 0 && (
                <div className="absolute z-20 mt-1 w-full rounded-[8px] bg-[#FDFCFA] border border-[#E4E2DC] py-1 shadow-sm max-h-40 overflow-y-auto">
                  {filteredSuggestions.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setNamaBarang(item);
                        setShowSuggestions(false);
                      }}
                      className="w-full text-left px-3 py-1.5 text-[13px] text-[#2D2D2A] hover:bg-[#F3F2EE] cursor-pointer"
                    >
                      {item}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Jumlah & Satuan (1 baris di mobile & desktop) */}
            <div className="grid grid-cols-12 gap-2.5 items-start">
              <div className="col-span-4">
                <label
                  htmlFor="tx-jumlah"
                  className="block text-[12px] font-semibold text-[#63625D] mb-1"
                >
                  Jumlah <span className="text-[#8F3D38]">*</span>
                </label>
                <input
                  id="tx-jumlah"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1}
                  required
                  value={jumlah}
                  onChange={(e) => setJumlah(e.target.value)}
                  className={`${inputClass} tabular-nums`}
                />
              </div>

              <div className="col-span-8">
                <label
                  htmlFor="tx-satuan"
                  className="block text-[12px] font-semibold text-[#63625D] mb-1"
                >
                  Satuan <span className="text-[#8F3D38]">*</span>
                </label>
                <input
                  id="tx-satuan"
                  type="text"
                  required
                  maxLength={30}
                  value={satuan}
                  onChange={(e) => setSatuan(e.target.value)}
                  placeholder="Unit / Set / Dos"
                  className={inputClass}
                />
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {SATUAN_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setSatuan(preset)}
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                        satuan.toLowerCase() === preset.toLowerCase()
                          ? 'bg-[#4A6B5D] text-[#FAF9F6]'
                          : 'bg-[#F3F2EE] text-[#63625D] hover:bg-[#E4E2DC]'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Tanggal & Harga (sejajar di desktop/tablet, rapi di mobile) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label
                    htmlFor="tx-tanggal"
                    className="text-[12px] font-semibold text-[#63625D]"
                  >
                    Tanggal <span className="text-[#8F3D38]">*</span>
                  </label>
                  {!isEdit && (
                    <button
                      type="button"
                      onClick={() => setDateLocked((prev) => !prev)}
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                        dateLocked
                          ? 'bg-[#E8EFEA] text-[#4A6B5D]'
                          : 'bg-[#F3F2EE] text-[#63625D]'
                      }`}
                      title="Kunci tanggal saat Simpan & Tambah Lagi"
                    >
                      {dateLocked ? (
                        <>
                          <Lock className="h-2.5 w-2.5" />
                          Terkunci
                        </>
                      ) : (
                        <>
                          <Unlock className="h-2.5 w-2.5" />
                          Kunci
                        </>
                      )}
                    </button>
                  )}
                </div>
                <input
                  id="tx-tanggal"
                  type="date"
                  required
                  value={tanggal}
                  onChange={(e) => setTanggal(e.target.value)}
                  className={`${inputClass} tabular-nums`}
                />
              </div>

              <div>
                <label
                  htmlFor="tx-harga"
                  className="block text-[12px] font-semibold text-[#63625D] mb-1"
                >
                  Harga{' '}
                  {status === 'KELUAR' ? (
                    <span className="text-[#8F3D38]">*</span>
                  ) : (
                    <span className="font-normal text-[#96948E]">
                      (Opsional)
                    </span>
                  )}
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13px] font-medium text-[#63625D]">
                    Rp
                  </span>
                  <input
                    id="tx-harga"
                    type="text"
                    inputMode="numeric"
                    required={status === 'KELUAR'}
                    value={hargaText}
                    onChange={(e) =>
                      setHargaText(formatNumericInput(e.target.value))
                    }
                    placeholder={status === 'KELUAR' ? '4.300.000' : 'Opsional'}
                    className={`${inputClass} pl-9 tabular-nums`}
                  />
                </div>
              </div>
            </div>

            {/* Alamat / Asal + Shortcut Ambil Sendiri */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label
                  htmlFor="tx-alamat"
                  className="text-[12px] font-semibold text-[#63625D]"
                >
                  {status === 'KELUAR' ? 'Alamat Tujuan' : 'Asal / Supplier'}{' '}
                  <span className="text-[#8F3D38]">*</span>
                </label>

                {status === 'KELUAR' && (
                  <button
                    type="button"
                    onClick={() => setAlamat('Ambil Sendiri')}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                      alamat === 'Ambil Sendiri'
                        ? 'bg-[#4A6B5D] text-[#FAF9F6]'
                        : 'bg-[#E8EFEA] text-[#4A6B5D] hover:bg-[#dce7e0]'
                    }`}
                  >
                    Ambil Sendiri
                  </button>
                )}
              </div>
              <input
                id="tx-alamat"
                type="text"
                required
                value={alamat}
                onChange={(e) => setAlamat(e.target.value)}
                placeholder={
                  status === 'KELUAR'
                    ? 'Rujab Sekda, SD 1 Mamuju, atau Ambil Sendiri'
                    : 'Surya Baru, Hiloki Aset, dll.'
                }
                className={inputClass}
              />
            </div>

            {/* Metode Pembayaran */}
            <div>
              <label className="block text-[12px] font-semibold text-[#63625D] mb-1">
                Pembayaran{' '}
                {status === 'KELUAR' ? (
                  <span className="text-[#8F3D38]">*</span>
                ) : (
                  <span className="font-normal text-[#96948E]">(Opsional)</span>
                )}
              </label>
              <div
                className={`grid gap-1.5 ${
                  status === 'MASUK' ? 'grid-cols-3' : 'grid-cols-2'
                }`}
              >
                {status === 'MASUK' && (
                  <button
                    type="button"
                    onClick={() => handlePaymentMethodChange('')}
                    className={`rounded-[8px] border py-2 px-2.5 text-[13px] font-medium transition-colors cursor-pointer ${
                      metodePembayaran === ''
                        ? 'bg-[#ECEBE6] border-[#63625D] text-[#2D2D2A]'
                        : 'bg-[#FDFCFA] border-[#E4E2DC] text-[#63625D] hover:bg-[#F3F2EE]'
                    }`}
                  >
                    Tidak Ada
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handlePaymentMethodChange('TUNAI')}
                  className={`rounded-[8px] border py-2 px-3 text-[13px] font-semibold transition-colors cursor-pointer ${
                    metodePembayaran === 'TUNAI'
                      ? 'bg-[#ECEBE6] border-[#2D2D2A] text-[#2D2D2A]'
                      : 'bg-[#FDFCFA] border-[#E4E2DC] text-[#63625D] hover:bg-[#F3F2EE]'
                  }`}
                >
                  Tunai
                </button>
                <button
                  type="button"
                  onClick={() => handlePaymentMethodChange('TRANSFER')}
                  className={`rounded-[8px] border py-2 px-3 text-[13px] font-semibold transition-colors cursor-pointer ${
                    metodePembayaran === 'TRANSFER'
                      ? 'bg-[#E4EDF2] border-[#3B6E8C] text-[#2F5870]'
                      : 'bg-[#FDFCFA] border-[#E4E2DC] text-[#63625D] hover:bg-[#F3F2EE]'
                  }`}
                >
                  Transfer
                </button>
              </div>
            </div>

            {/* Rincian Transfer */}
            {metodePembayaran === 'TRANSFER' && (
              <div className="rounded-[10px] bg-[#F3F2EE] border border-[#E4E2DC] p-3.5 space-y-3">
                <div>
                  <label
                    htmlFor="tx-bank"
                    className="block text-[12px] font-semibold text-[#63625D] mb-1"
                  >
                    Bank Transfer <span className="text-[#8F3D38]">*</span>
                  </label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {BANK_PRESETS.map((bank) => (
                      <button
                        key={bank}
                        type="button"
                        onClick={() => setBankTransfer(bank)}
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                          bankTransfer.toLowerCase() === bank.toLowerCase()
                            ? 'bg-[#E4EDF2] border border-[#3B6E8C]/40 text-[#2F5870]'
                            : 'bg-[#FDFCFA] border border-[#E4E2DC] text-[#63625D] hover:text-[#2D2D2A]'
                        }`}
                      >
                        {bank}
                      </button>
                    ))}
                  </div>
                  <input
                    id="tx-bank"
                    type="text"
                    required
                    maxLength={50}
                    value={bankTransfer}
                    onChange={(e) => setBankTransfer(e.target.value)}
                    placeholder="Pilih di atas atau ketik nama bank"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label
                    htmlFor="tx-pengirim"
                    className="block text-[12px] font-semibold text-[#63625D] mb-1"
                  >
                    Transfer Dari Mana{' '}
                    <span className="text-[#8F3D38]">*</span>
                  </label>
                  <input
                    id="tx-pengirim"
                    type="text"
                    required
                    maxLength={150}
                    value={pengirimTransfer}
                    onChange={(e) => setPengirimTransfer(e.target.value)}
                    placeholder="Contoh: a.n. Bapak Ahmad"
                    className={inputClass}
                  />
                </div>
              </div>
            )}

            {/* Catatan Singkat (Progressive Disclosure) */}
            {showCatatan ? (
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label
                    htmlFor="tx-catatan"
                    className="text-[12px] font-semibold text-[#63625D]"
                  >
                    Catatan Singkat
                  </label>
                  {!catatan && (
                    <button
                      type="button"
                      onClick={() => setShowCatatan(false)}
                      className="text-[11px] text-[#96948E] hover:text-[#63625D] cursor-pointer"
                    >
                      Sembunyikan
                    </button>
                  )}
                </div>
                <input
                  id="tx-catatan"
                  type="text"
                  maxLength={255}
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  placeholder="Contoh: DP 1 Jt, titip kirim sore"
                  className={inputClass}
                />
              </div>
            ) : (
              <div>
                <button
                  type="button"
                  onClick={() => setShowCatatan(true)}
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-[#63625D] hover:text-[#2D2D2A] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah catatan (opsional)
                </button>
              </div>
            )}
          </div>

          {/* Sticky Footer */}
          <div className="flex items-center justify-between sm:justify-end gap-2 px-4 sm:px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[#E4E2DC] bg-[#FAF9F6] shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="hidden sm:inline-flex rounded-[8px] border border-[#E4E2DC] bg-[#FDFCFA] hover:bg-[#F3F2EE] px-4 py-2 text-[14px] font-medium text-[#2D2D2A] cursor-pointer"
            >
              Batal
            </button>

            {!isEdit && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void submitTransaction(true)}
                className="inline-flex flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-[8px] border border-[#4A6B5D]/40 bg-[#E8EFEA] hover:bg-[#dce7e0] disabled:opacity-60 px-3.5 py-2.5 sm:py-2 text-[13px] sm:text-[14px] font-semibold text-[#365447] cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-4 w-4 shrink-0" />
                <span className="sm:hidden">Simpan &amp; Lagi</span>
                <span className="hidden sm:inline">
                  Simpan &amp; Tambah Lagi
                </span>
              </button>
            )}

            <button
              type="submit"
              disabled={saving}
              className="flex-1 sm:flex-none rounded-[8px] bg-[#4A6B5D] hover:bg-[#3D594D] disabled:opacity-60 px-5 py-2.5 sm:py-2 text-[14px] font-semibold text-[#FAF9F6] cursor-pointer"
            >
              {saving
                ? 'Menyimpan...'
                : isEdit
                  ? 'Simpan Perubahan'
                  : 'Simpan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
