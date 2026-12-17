import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getServerSession } from '@/lib/auth';
import {
  applyTransactionFilters,
  formatSupabaseApiError,
  getServerSupabaseClient,
} from '@/lib/supabase';
import {
  computeTransactionSummary,
  parseTransactionFilters,
} from '@/lib/transactions-server';

export async function GET(request: NextRequest) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const supabase = getServerSupabaseClient();
    const filters = parseTransactionFilters(request.nextUrl.searchParams);

    let query = supabase
      .from('transactions')
      .select('status, jumlah, harga, metode_pembayaran');

    query = applyTransactionFilters(query, filters);

    const { data, error } = await query;
    if (error) {
      const formatted = formatSupabaseApiError(error);
      return NextResponse.json(
        { error: formatted.message, code: formatted.code },
        { status: formatted.status }
      );
    }

    const summary = computeTransactionSummary(data ?? []);
    return NextResponse.json({ summary });
  } catch (err) {
    const formatted = formatSupabaseApiError(err);
    return NextResponse.json(
      { error: formatted.message, code: formatted.code },
      { status: formatted.status }
    );
  }
}

