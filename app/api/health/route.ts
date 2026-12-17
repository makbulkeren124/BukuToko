import { NextResponse } from 'next/server';
import { getServerSession } from '@/lib/auth';
import {
  formatSupabaseApiError,
  getServerSupabaseClient,
  getSupabaseConfigStatus,
} from '@/lib/supabase';

export async function GET() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const configStatus = getSupabaseConfigStatus();
  if (!configStatus.configured) {
    return NextResponse.json({
      connected: false,
      code: 'SUPABASE_NOT_CONFIGURED',
      message: configStatus.reason,
    });
  }

  try {
    const supabase = getServerSupabaseClient();
    const { error } = await supabase
      .from('transactions')
      .select('id', { count: 'exact', head: true });

    if (error) {
      const formatted = formatSupabaseApiError(error);
      return NextResponse.json({
        connected: false,
        code: formatted.code,
        message: formatted.message,
      });
    }

    return NextResponse.json({
      connected: true,
      code: 'OK',
      message: 'Terhubung ke Supabase PostgreSQL.',
    });
  } catch (err) {
    const formatted = formatSupabaseApiError(err);
    return NextResponse.json({
      connected: false,
      code: formatted.code,
      message: formatted.message,
    });
  }
}

