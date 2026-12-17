import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getServerSession } from '@/lib/auth';
import {
  applyTransactionFilters,
  formatSupabaseApiError,
  getServerSupabaseClient,
} from '@/lib/supabase';
import { parseTransactionFilters } from '@/lib/transactions-server';
import { validateAndNormalizeTransaction } from '@/lib/validation';

export async function GET(request: NextRequest) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const supabase = getServerSupabaseClient();
    const searchParams = request.nextUrl.searchParams;
    const filters = parseTransactionFilters(searchParams);
    const includeSuggestions = searchParams.get('include_suggestions') === '1';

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

    let suggestions: string[] = [];
    if (includeSuggestions) {
      const { data: itemRows } = await supabase
        .from('transactions')
        .select('nama_barang')
        .order('created_at', { ascending: false })
        .limit(300);

      if (itemRows) {
        const seen = new Set<string>();
        for (const r of itemRows) {
          const name = typeof r.nama_barang === 'string' ? r.nama_barang.trim() : '';
          if (name && !seen.has(name.toLowerCase())) {
            seen.add(name.toLowerCase());
            suggestions.push(name);
          }
        }
        suggestions = suggestions.slice(0, 100);
      }
    }

    return NextResponse.json({
      transactions: data ?? [],
      suggestions,
    });
  } catch (err) {
    const formatted = formatSupabaseApiError(err);
    return NextResponse.json(
      { error: formatted.message, code: formatted.code },
      { status: formatted.status }
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Format JSON tidak valid.' },
      { status: 400 }
    );
  }

  const validation = validateAndNormalizeTransaction(body);
  if (!validation.ok || !validation.data) {
    return NextResponse.json(
      {
        error: validation.error || 'Data transaksi tidak valid.',
        fieldErrors: validation.fieldErrors,
      },
      { status: 400 }
    );
  }

  try {
    const supabase = getServerSupabaseClient();
    const { data, error } = await supabase
      .from('transactions')
      .insert(validation.data)
      .select()
      .single();

    if (error) {
      const formatted = formatSupabaseApiError(error);
      return NextResponse.json(
        { error: formatted.message, code: formatted.code },
        { status: formatted.status }
      );
    }

    return NextResponse.json({ transaction: data }, { status: 201 });
  } catch (err) {
    const formatted = formatSupabaseApiError(err);
    return NextResponse.json(
      { error: formatted.message, code: formatted.code },
      { status: formatted.status }
    );
  }
}

