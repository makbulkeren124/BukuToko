import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatRupiah, formatTanggalID, getTodayLocalISO } from './format';
import { computeTransactionSummary } from './summary';
import type {
  LocalTransactionRecord,
  TransactionFilters,
  TransactionRow,
  TransactionSyncStatus,
} from './types';
import { buildMultiSheetXlsxBuffer, type XlsxColumn } from './xlsx';

export type ExportableTransaction = TransactionRow & {
  syncStatus?: TransactionSyncStatus;
};

export interface ExportMetaOptions {
  sourceLabel?: string;
  exportedAtIso?: string;
}

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function syncStatusLabel(status?: TransactionSyncStatus): string {
  if (!status || status === 'SYNCED') return 'Tersinkronisasi';
  if (status === 'PENDING') return 'Menunggu Sinkronisasi';
  if (status === 'SYNCING') return 'Sedang Sinkronisasi';
  if (status === 'CONFLICT') return 'Konflik';
  return 'Gagal Sinkronisasi';
}

export function formatFilterPeriodLabel(filters: TransactionFilters): string {
  if (filters.tanggal && filters.tanggal !== 'ALL') {
    return formatTanggalID(filters.tanggal);
  }
  if (filters.start_date && filters.end_date) {
    return `${formatTanggalID(filters.start_date)} s.d. ${formatTanggalID(filters.end_date)}`;
  }
  if (filters.start_date) {
    return `Mulai ${formatTanggalID(filters.start_date)}`;
  }
  if (filters.end_date) {
    return `Sampai ${formatTanggalID(filters.end_date)}`;
  }
  return 'Semua Tanggal';
}

export function buildExportFilename(
  filters: TransactionFilters,
  format: 'csv' | 'xlsx' | 'pdf',
  fallbackDate?: string
): string {
  const parts = ['bukutoko-log'];

  if (filters.tanggal && filters.tanggal !== 'ALL') {
    parts.push(filters.tanggal);
  } else if (filters.start_date && filters.end_date) {
    parts.push(`${filters.start_date}_sd_${filters.end_date}`);
  } else if (filters.start_date) {
    parts.push(`mulai-${filters.start_date}`);
  } else if (filters.end_date) {
    parts.push(`sampai-${filters.end_date}`);
  } else {
    parts.push(fallbackDate || getTodayLocalISO());
  }

  if (filters.status === 'KELUAR' || filters.status === 'MASUK') {
    parts.push(filters.status.toLowerCase());
  }
  if (
    filters.metode_pembayaran === 'TUNAI' ||
    filters.metode_pembayaran === 'TRANSFER'
  ) {
    parts.push(filters.metode_pembayaran.toLowerCase());
  }

  return `${parts.join('-')}.${format}`;
}

export function buildTransactionCsvContent(
  rows: ExportableTransaction[]
): string {
  const headers = [
    'Tanggal',
    'Nama Barang',
    'Jumlah',
    'Satuan',
    'Status',
    'Harga (Rp)',
    'Alamat / Asal',
    'Metode Pembayaran',
    'Nama Bank',
    'Transfer Dari Mana',
    'Catatan',
    'Status Sinkronisasi',
  ];

  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) =>
      [
        formatTanggalID(r.tanggal),
        r.nama_barang,
        r.jumlah,
        r.satuan,
        r.status,
        r.harga ?? '',
        r.alamat,
        r.metode_pembayaran ?? '',
        r.bank_transfer ?? '',
        r.pengirim_transfer ?? '',
        r.catatan ?? '',
        syncStatusLabel(r.syncStatus),
      ]
        .map(escapeCsvCell)
        .join(',')
    ),
  ];

  return '\uFEFF' + lines.join('\r\n');
}

const LOG_COLUMNS: XlsxColumn[] = [
  { header: 'Tanggal', width: 14, align: 'center' },
  { header: 'Nama Barang', width: 32 },
  { header: 'Jumlah', width: 10, numFmt: 'integer' },
  { header: 'Satuan', width: 12 },
  { header: 'Status', width: 12, align: 'center' },
  { header: 'Harga (Rp)', width: 18, numFmt: 'integer' },
  { header: 'Alamat / Asal', width: 26 },
  { header: 'Metode Pembayaran', width: 18, align: 'center' },
  { header: 'Nama Bank', width: 16 },
  { header: 'Transfer Dari Mana', width: 24 },
  { header: 'Catatan', width: 24 },
  { header: 'Status Sinkronisasi', width: 20 },
];

export function buildTransactionXlsxBytes(
  rows: ExportableTransaction[],
  filters: TransactionFilters,
  meta?: ExportMetaOptions
): Uint8Array {
  const summary = computeTransactionSummary(rows);
  const exportedTime = meta?.exportedAtIso
    ? new Intl.DateTimeFormat('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(meta.exportedAtIso))
    : new Intl.DateTimeFormat('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date());

  const logRows = rows.map((r) => [
    formatTanggalID(r.tanggal),
    r.nama_barang,
    r.jumlah,
    r.satuan,
    r.status,
    r.harga,
    r.alamat,
    r.metode_pembayaran ?? '-',
    r.bank_transfer ?? '-',
    r.pengirim_transfer ?? '-',
    r.catatan ?? '',
    syncStatusLabel(r.syncStatus),
  ]);

  const summaryRows: Array<[string, string | number]> = [
    ['Periode Tanggal', formatFilterPeriodLabel(filters)],
    [
      'Filter Status',
      filters.status === 'KELUAR' || filters.status === 'MASUK'
        ? filters.status
        : 'Semua',
    ],
    [
      'Filter Pembayaran',
      filters.metode_pembayaran === 'TUNAI' ||
      filters.metode_pembayaran === 'TRANSFER'
        ? filters.metode_pembayaran
        : 'Semua',
    ],
    ['Kata Kunci Pencarian', filters.search?.trim() || '-'],
    ['Sumber Data', meta?.sourceLabel || 'Database Server (Tersinkronisasi)'],
    ['Waktu Ekspor', exportedTime],
    ['Jumlah Baris Diekspor', rows.length],
    ['Barang Keluar (Total Item)', summary.total_keluar_qty],
    ['Barang Keluar (Jumlah Catatan)', summary.total_keluar_count],
    ['Barang Masuk (Total Item)', summary.total_masuk_qty],
    ['Barang Masuk (Jumlah Catatan)', summary.total_masuk_count],
    ['Total Pembayaran Tunai (Rp)', summary.total_tunai],
    ['Total Pembayaran Transfer (Rp)', summary.total_transfer],
  ];

  return buildMultiSheetXlsxBuffer([
    {
      name: 'Log Transaksi',
      columns: LOG_COLUMNS,
      rows: logRows,
      autoFilter: true,
      freezeHeader: true,
    },
    {
      name: 'Ringkasan & Filter',
      columns: [
        { header: 'Keterangan', width: 32 },
        { header: 'Nilai', width: 36, numFmt: 'integer' },
      ],
      rows: summaryRows,
      autoFilter: false,
      freezeHeader: true,
    },
  ]);
}

export type { LocalTransactionRecord };


function formatPaymentForPdf(row: ExportableTransaction): string {
  if (!row.metode_pembayaran) return '-';
  if (row.metode_pembayaran === 'TUNAI') return 'Tunai';
  const bank = row.bank_transfer || '-';
  const sender = row.pengirim_transfer || '-';
  return `Transfer - ${bank}\nDari: ${sender}`;
}

export function buildTransactionPdfBytes(
  rows: ExportableTransaction[],
  filters: TransactionFilters,
  meta?: ExportMetaOptions
): Uint8Array {
  const summary = computeTransactionSummary(rows);
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 12;
  const contentWidth = pageWidth - marginX * 2;

  const exportedTime = meta?.exportedAtIso
    ? new Intl.DateTimeFormat('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(meta.exportedAtIso))
    : new Intl.DateTimeFormat('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date());

  const statusFilterText =
    filters.status === 'KELUAR' || filters.status === 'MASUK'
      ? filters.status
      : 'Semua';
  const paymentFilterText =
    filters.metode_pembayaran === 'TUNAI' ||
    filters.metode_pembayaran === 'TRANSFER'
      ? filters.metode_pembayaran
      : 'Semua';
  const searchFilterText = filters.search?.trim() || '-';
  const sourceText = meta?.sourceLabel || 'Database Server (Tersinkronisasi)';

  // Header judul
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(45, 45, 42);
  doc.text('BukuToko — Laporan Buku Log Harian', marginX, 14);

  // Info filter & waktu cetak
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(99, 98, 93);
  doc.text(
    `Periode: ${formatFilterPeriodLabel(filters)}   |   Status: ${statusFilterText}   |   Pembayaran: ${paymentFilterText}   |   Pencarian: ${searchFilterText}`,
    marginX,
    20
  );
  doc.text(
    `Sumber: ${sourceText}   |   Dicetak: ${exportedTime}   |   Total Data: ${rows.length} catatan`,
    marginX,
    24.5
  );

  // 4 Kotak Ringkasan
  const gap = 3;
  const cardWidth = (contentWidth - gap * 3) / 4;
  const cardY = 28;
  const cardH = 14;

  const summaryCards = [
    {
      label: 'BARANG KELUAR',
      value: `${new Intl.NumberFormat('id-ID').format(summary.total_keluar_qty)} item (${summary.total_keluar_count})`,
    },
    {
      label: 'BARANG MASUK',
      value: `${new Intl.NumberFormat('id-ID').format(summary.total_masuk_qty)} item (${summary.total_masuk_count})`,
    },
    {
      label: 'TOTAL TUNAI',
      value: formatRupiah(summary.total_tunai),
    },
    {
      label: 'TOTAL TRANSFER',
      value: formatRupiah(summary.total_transfer),
    },
  ];

  summaryCards.forEach((card, idx) => {
    const x = marginX + idx * (cardWidth + gap);
    doc.setFillColor(243, 242, 238);
    doc.setDrawColor(228, 226, 220);
    doc.roundedRect(x, cardY, cardWidth, cardH, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(99, 98, 93);
    doc.text(card.label, x + 3, cardY + 5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(45, 45, 42);
    doc.text(card.value, x + 3, cardY + 10.8);
  });

  const hasUnsynced = rows.some(
    (r) => r.syncStatus && r.syncStatus !== 'SYNCED'
  );

  const headRow = hasUnsynced
    ? [
        'Tanggal',
        'Nama Barang',
        'Jumlah',
        'Status',
        'Harga',
        'Alamat / Asal',
        'Pembayaran',
        'Catatan',
        'Sync',
      ]
    : [
        'Tanggal',
        'Nama Barang',
        'Jumlah',
        'Status',
        'Harga',
        'Alamat / Asal',
        'Pembayaran',
        'Catatan',
      ];

  const bodyRows = rows.map((r) => {
    const base = [
      formatTanggalID(r.tanggal),
      r.nama_barang,
      `${r.jumlah} ${r.satuan}`,
      r.status,
      formatRupiah(r.harga),
      r.alamat,
      formatPaymentForPdf(r),
      r.catatan || '-',
    ];
    if (hasUnsynced) {
      base.push(syncStatusLabel(r.syncStatus));
    }
    return base;
  });

  autoTable(doc, {
    startY: 46,
    margin: { left: marginX, right: marginX, bottom: 14 },
    head: [headRow],
    body:
      bodyRows.length > 0
        ? bodyRows
        : [
            [
              {
                content: 'Tidak ada data transaksi yang cocok dengan filter ini.',
                colSpan: headRow.length,
                styles: { halign: 'center', textColor: [150, 148, 142] },
              },
            ],
          ],
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      textColor: [45, 45, 42],
      cellPadding: 2.5,
      lineColor: [228, 226, 220],
      lineWidth: 0.2,
      valign: 'top',
    },
    headStyles: {
      fillColor: [243, 242, 238],
      textColor: [99, 98, 93],
      fontStyle: 'bold',
      fontSize: 8,
    },
    alternateRowStyles: {
      fillColor: [253, 252, 250],
    },
    columnStyles: {
      0: { cellWidth: 22 },
      2: { halign: 'right', cellWidth: 20 },
      3: { halign: 'center', cellWidth: 18 },
      4: { halign: 'right', cellWidth: 28 },
    },
    didDrawPage: () => {
      const pageCount = doc.getNumberOfPages();
      const pageCurrent = doc.getCurrentPageInfo().pageNumber;
      const pageHeight = doc.internal.pageSize.getHeight();
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(150, 148, 142);
      doc.text(
        `BukuToko — Buku Log Harian Barang Masuk & Keluar`,
        marginX,
        pageHeight - 6
      );
      doc.text(
        `Halaman ${pageCurrent} dari ${pageCount}`,
        pageWidth - marginX,
        pageHeight - 6,
        { align: 'right' }
      );
    },
  });

  return new Uint8Array(doc.output('arraybuffer'));
}
