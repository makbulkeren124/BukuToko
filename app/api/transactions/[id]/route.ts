import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getServerSession } from '@/lib/auth';
import { formatSupabaseApiError, getServerSupabaseClient } from '@/lib/supabase';
import { validateAndNormalizeTransaction } from '@/lib/validation';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json(
      { error: 'ID transaksi tidak valid.' },
      { status: 400 }
    );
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
      .update(validation.data)
      .eq('id', id)
      .select()
      .maybeSingle();

    if (error) {
      const formatted = formatSupabaseApiError(error);
      return NextResponse.json(
        { error: formatted.message, code: formatted.code },
        { status: formatted.status }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: 'Transaksi tidak ditemukan.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ transaction: data });
  } catch (err) {
    const formatted = formatSupabaseApiError(err);
    return NextResponse.json(
      { error: formatted.message, code: formatted.code },
      { status: formatted.status }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json(
      { error: 'ID transaksi tidak valid.' },
      { status: 400 }
    );
  }

  try {
    const supabase = getServerSupabaseClient();
    const { data, error } = await supabase
      .from('transactions')
      .delete()
      .eq('id', id)
      .select('id')
      .maybeSingle();

    if (error) {
      const formatted = formatSupabaseApiError(error);
      return NextResponse.json(
        { error: formatted.message, code: formatted.code },
        { status: formatted.status }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: 'Transaksi tidak ditemukan.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, id: data.id });
  } catch (err) {
    const formatted = formatSupabaseApiError(err);
    return NextResponse.json(
      { error: formatted.message, code: formatted.code },
      { status: formatted.status }
    );
  }
}

