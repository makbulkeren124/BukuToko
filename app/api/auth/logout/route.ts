import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { clearAuthCookies, SB_ACCESS_COOKIE } from '@/lib/auth';
import { getServerSupabaseClient } from '@/lib/supabase';

export async function POST() {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(SB_ACCESS_COOKIE)?.value;

  if (accessToken) {
    try {
      const supabase = getServerSupabaseClient();
      await supabase.auth.admin.signOut(accessToken);
    } catch {
      // Tetap hapus cookie sesi lokal meskipun token sudah kedaluwarsa
    }
  }

  const response = NextResponse.json({ ok: true });
  clearAuthCookies(response);
  return response;
}
