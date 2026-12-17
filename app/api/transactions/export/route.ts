import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getServerSession } from '@/lib/auth';
import {
  buildExportFilename,
  buildTransactionCsvContent,
  buildTransactionPdfBytes,
  buildTransactionXlsxBytes,
} from '@/lib/export';
import { getTodayWitaISO } from '@/lib/format';
import {
  applyTransactionFilters,
  formatSupabaseApiError,
  getServerSupabaseClient,
} from '@/lib/supabase';
import { parseTransactionFilters } from '@/lib/transactions-server';
import type { TransactionRow } from '@/lib/types';

export async function GET(request: NextRequest) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const supabase = getServerSupabaseClient();
    const searchParams = request.nextUrl.searchParams;
    const rawFormat = searchParams.get('format')?.toLowerCase();
    const format: 'csv' | 'pdf' | 'xlsx' =
      rawFormat === 'csv' ? 'csv' : rawFormat === 'pdf' ? 'pdf' : 'xlsx';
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
    const filename = buildExportFilename(filters, format, getTodayWitaISO());

    if (format === 'csv') {
      const csvBody = buildTransactionCsvContent(rows);
      return new Response(csvBody, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${filename}"`,
        },
      });
    }

    if (format === 'pdf') {
      const pdfBytes = buildTransactionPdfBytes(rows, filters, {
        sourceLabel: 'Database Server (Tersinkronisasi)',
      });
      return new Response(Buffer.from(pdfBytes), {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${filename}"`,
        },
      });
    }

    const xlsxBytes = buildTransactionXlsxBytes(rows, filters, {
      sourceLabel: 'Database Server (Tersinkronisasi)',
    });

    return new Response(Buffer.from(xlsxBytes), {
      status: 200,
      headers: {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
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
