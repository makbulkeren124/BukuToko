import type {
  PaymentMethod,
  TransactionPayload,
  TransactionStatus,
} from './types';

export interface ValidationResult {
  ok: boolean;
  data?: TransactionPayload;
  error?: string;
  fieldErrors?: Record<string, string>;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function cleanOptionalText(value: unknown, maxLen: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLen);
}

export function validateAndNormalizeTransaction(raw: unknown): ValidationResult {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Payload transaksi tidak valid.' };
  }

  const body = raw as Record<string, unknown>;
  const fieldErrors: Record<string, string> = {};

  // 1. Tanggal
  const tanggal = typeof body.tanggal === 'string' ? body.tanggal.trim() : '';
  if (!tanggal || !isValidIsoDate(tanggal)) {
    fieldErrors.tanggal = 'Tanggal wajib diisi dengan format YYYY-MM-DD yang valid.';
  }

  // 2. Nama Barang
  const nama_barang =
    typeof body.nama_barang === 'string' ? body.nama_barang.trim() : '';
  if (!nama_barang) {
    fieldErrors.nama_barang = 'Nama barang wajib diisi.';
  } else if (nama_barang.length > 255) {
    fieldErrors.nama_barang = 'Nama barang maksimal 255 karakter.';
  }

  // 3. Jumlah & Satuan
  const rawJumlah =
    typeof body.jumlah === 'number'
      ? body.jumlah
      : typeof body.jumlah === 'string' && body.jumlah.trim() !== ''
        ? Number(body.jumlah)
        : NaN;

  if (!Number.isInteger(rawJumlah) || rawJumlah < 1) {
    fieldErrors.jumlah = 'Jumlah barang minimal 1 (bilangan bulat).';
  }

  const rawSatuan =
    typeof body.satuan === 'string' ? body.satuan.trim() : 'Unit';
  const satuan = rawSatuan || 'Unit';
  if (satuan.length > 30) {
    fieldErrors.satuan = 'Satuan maksimal 30 karakter.';
  }

  // 4. Status
  const status = body.status as TransactionStatus;
  if (status !== 'KELUAR' && status !== 'MASUK') {
    fieldErrors.status = 'Status barang harus KELUAR atau MASUK.';
  }

  // 5. Harga
  let harga: number | null = null;
  const hasHarga =
    body.harga !== null &&
    body.harga !== undefined &&
    String(body.harga).trim() !== '';

  if (hasHarga) {
    const parsedHarga =
      typeof body.harga === 'number'
        ? body.harga
        : Number(String(body.harga).replace(/[^\d-]/g, ''));
    if (!Number.isFinite(parsedHarga) || !Number.isInteger(parsedHarga) || parsedHarga < 0) {
      fieldErrors.harga = 'Harga barang harus berupa angka bulat >= 0.';
    } else {
      harga = parsedHarga;
    }
  } else if (status === 'KELUAR') {
    fieldErrors.harga = 'Harga barang wajib diisi untuk status KELUAR.';
  }

  // 6. Alamat / Asal
  const alamat = typeof body.alamat === 'string' ? body.alamat.trim() : '';
  if (!alamat) {
    fieldErrors.alamat =
      status === 'MASUK'
        ? 'Asal barang / nama supplier wajib diisi.'
        : 'Alamat pengiriman atau "Ambil Sendiri" wajib diisi.';
  }

  // 7. Metode Pembayaran
  let metode_pembayaran: PaymentMethod | null = null;
  const rawMetode =
    typeof body.metode_pembayaran === 'string'
      ? body.metode_pembayaran.trim().toUpperCase()
      : '';

  if (rawMetode !== '') {
    if (rawMetode === 'TUNAI' || rawMetode === 'TRANSFER') {
      metode_pembayaran = rawMetode;
    } else {
      fieldErrors.metode_pembayaran = 'Metode pembayaran harus TUNAI atau TRANSFER.';
    }
  } else if (status === 'KELUAR') {
    fieldErrors.metode_pembayaran =
      'Metode pembayaran wajib dipilih untuk status KELUAR.';
  }

  // 8 & 9. Bank Transfer & Pengirim Transfer (Kondisional + Auto-Clean)
  let bank_transfer: string | null = null;
  let pengirim_transfer: string | null = null;

  if (metode_pembayaran === 'TRANSFER') {
    const rawBank = cleanOptionalText(body.bank_transfer, 50);
    const rawSender = cleanOptionalText(body.pengirim_transfer, 150);

    if (!rawBank) {
      fieldErrors.bank_transfer =
        'Nama Bank wajib diisi saat memilih metode Transfer.';
    } else {
      bank_transfer = rawBank;
    }

    if (!rawSender) {
      fieldErrors.pengirim_transfer =
        'Transfer Dari Mana (Nama Pengirim) wajib diisi saat memilih Transfer.';
    } else {
      pengirim_transfer = rawSender;
    }
  } else {
    // PRD 7.3: Pembersihan data otomatis ketika bukan TRANSFER
    bank_transfer = null;
    pengirim_transfer = null;
  }

  // 10. Catatan Singkat (Opsional)
  const catatan = cleanOptionalText(body.catatan, 255);

  if (Object.keys(fieldErrors).length > 0) {
    const firstError = Object.values(fieldErrors)[0];
    return {
      ok: false,
      error: firstError,
      fieldErrors,
    };
  }

  return {
    ok: true,
    data: {
      tanggal,
      nama_barang,
      jumlah: rawJumlah,
      satuan,
      status,
      harga,
      alamat,
      metode_pembayaran,
      bank_transfer,
      pengirim_transfer,
      catatan,
    },
  };
}

