import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getServerSession } from '@/lib/auth';
import { formatTanggalID, getTodayWitaISO } from '@/lib/format';
import {
  applyTransactionFilters,
  formatSupabaseApiError,
  getServerSupabaseClient,
} from '@/lib/supabase';
import { parseTransactionFilters } from '@/lib/transactions-server';
import type { TransactionRow } from '@/lib/types';
import { buildXlsxBuffer } from '@/lib/xlsx';

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(request: NextRequest) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const supabase = getServerSupabaseClient();
    const searchParams = request.nextUrl.searchParams;
    const format =
      searchParams.get('format')?.toLowerCase() === 'csv' ? 'csv' : 'xlsx';
    const filters = parseTransactionFilters(searchParams);

    let query = supabase
      .from('transactions')
      .select('*')
      .order('tanggal', { ascending: false })
      .order('created_at', { ascending: false });

    query = applyTransactionFilters(query, filters);

    const { data, error } = await query;
    if (error) {
      const formatted = formatSupabaseApiError(error);
      return NextResponse.json(
        { error: formatted.message, code: formatted.code },
        { status: formatted.status }
      );
    }

    const rows = (data ?? []) as TransactionRow[];
    const dateStamp = filters.tanggal || getTodayWitaISO();

    if (format === 'csv') {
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
          ]
            .map(escapeCsvCell)
            .join(',')
        ),
      ];

      const csvBody = '\uFEFF' + lines.join('\r\n');
      return new Response(csvBody, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="sitoko-log-${dateStamp}.csv"`,
        },
      });
    }

    const xlsxBuffer = buildXlsxBuffer(
      'Log Transaksi siToko',
      [
        { header: 'Tanggal', width: 14 },
        { header: 'Nama Barang', width: 32 },
        { header: 'Jumlah', width: 10 },
        { header: 'Satuan', width: 12 },
        { header: 'Status', width: 12 },
        { header: 'Harga (Rp)', width: 18 },
        { header: 'Alamat / Asal', width: 26 },
        { header: 'Metode Pembayaran', width: 18 },
        { header: 'Nama Bank', width: 16 },
        { header: 'Transfer Dari Mana', width: 24 },
        { header: 'Catatan', width: 24 },
      ],
      rows.map((r) => [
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
      ])
    );

    return new Response(new Uint8Array(xlsxBuffer), {
      status: 200,
      headers: {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="sitoko-log-${dateStamp}.xlsx"`,
      },
    });
  } catch (err) {
    const formatted = formatSupabaseApiError(err);
    return NextResponse.json(
      { error: formatted.message, code: formatted.code },
      { status: formatted.status }
    );
  }
}
