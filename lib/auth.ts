import 'server-only';
import { cookies } from 'next/headers';
import type { NextResponse } from 'next/server';
import type { User } from '@supabase/supabase-js';
import { getAuthSupabaseClient, getSupabaseConfigStatus } from './supabase';

export const SB_ACCESS_COOKIE = 'bukutoko_sb_access';
export const SB_REFRESH_COOKIE = 'bukutoko_sb_refresh';

const REFRESH_COOKIE_MAX_AGE_SEC = 60 * 60 * 24 * 7; // 7 hari

export interface SessionPayload {
  id: string;
  email: string;
  username: string;
}

export interface RefreshedSession {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: SessionPayload;
}

function mapSupabaseUser(user: User): SessionPayload {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const displayName =
    (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
    (typeof meta.name === 'string' && meta.name.trim()) ||
    (typeof meta.username === 'string' && meta.username.trim()) ||
    user.email?.split('@')[0] ||
    'Admin';

  return {
    id: user.id,
    email: user.email || '',
    username: displayName,
  };
}

export async function signInWithSupabase(
  email: string,
  password: string
): Promise<{
  ok: boolean;
  accessToken?: string;
  refreshToken?: string;
  expiresIn?: number;
  user?: SessionPayload;
  error?: string;
  status?: number;
}> {
  const configStatus = getSupabaseConfigStatus();
  if (!configStatus.configured) {
    return {
      ok: false,
      status: 503,
      error: configStatus.reason || 'Konfigurasi Supabase belum lengkap.',
    };
  }

  try {
    const supabase = getAuthSupabaseClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error || !data.session || !data.user) {
      const msg = error?.message || '';
      if (msg.toLowerCase().includes('invalid login credentials')) {
        return {
          ok: false,
          status: 401,
          error: 'Email atau password tidak sesuai.',
        };
      }
      if (msg.toLowerCase().includes('email not confirmed')) {
        return {
          ok: false,
          status: 403,
          error:
            'Email belum dikonfirmasi. Aktifkan "Auto Confirm User" pada menu Users di Supabase Dashboard.',
        };
      }
      return {
        ok: false,
        status: 401,
        error: msg || 'Gagal masuk dengan akun Supabase.',
      };
    }

    return {
      ok: true,
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      expiresIn: data.session.expires_in ?? 3600,
      user: mapSupabaseUser(data.user),
    };
  } catch {
    return {
      ok: false,
      status: 500,
      error: 'Gagal terhubung ke layanan Supabase Auth.',
    };
  }
}

export async function verifySupabaseAccessToken(
  accessToken: string | undefined | null
): Promise<SessionPayload | null> {
  if (!accessToken) return null;

  const configStatus = getSupabaseConfigStatus();
  if (!configStatus.hasUrl) return null;

  try {
    const supabase = getAuthSupabaseClient();
    const { data, error } = await supabase.auth.getUser(accessToken);
    if (error || !data.user) {
      return null;
    }
    return mapSupabaseUser(data.user);
  } catch {
    return null;
  }
}

export async function refreshSupabaseSession(
  refreshToken: string | undefined | null
): Promise<RefreshedSession | null> {
  if (!refreshToken) return null;

  const configStatus = getSupabaseConfigStatus();
  if (!configStatus.hasUrl) return null;

  try {
    const supabase = getAuthSupabaseClient();
    const { data, error } = await supabase.auth.refreshSession({
      refresh_token: refreshToken,
    });
    if (error || !data.session || !data.user) {
      return null;
    }

    return {
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      expiresIn: data.session.expires_in ?? 3600,
      user: mapSupabaseUser(data.user),
    };
  } catch {
    return null;
  }
}

export function setAuthCookies(
  response: NextResponse,
  tokens: {
    accessToken: string;
    refreshToken: string;
    expiresIn?: number;
  }
) {
  const isProd = process.env.NODE_ENV === 'production';

  response.cookies.set(SB_ACCESS_COOKIE, tokens.accessToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    path: '/',
    maxAge: tokens.expiresIn ?? 3600,
  });

  response.cookies.set(SB_REFRESH_COOKIE, tokens.refreshToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    path: '/',
    maxAge: REFRESH_COOKIE_MAX_AGE_SEC,
  });
}

export function clearAuthCookies(response: NextResponse) {
  const isProd = process.env.NODE_ENV === 'production';
  const expiredOpts = {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: isProd,
    path: '/',
    maxAge: 0,
  };

  response.cookies.set(SB_ACCESS_COOKIE, '', expiredOpts);
  response.cookies.set(SB_REFRESH_COOKIE, '', expiredOpts);
}

export async function getServerSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(SB_ACCESS_COOKIE)?.value;

  const user = await verifySupabaseAccessToken(accessToken);
  if (user) {
    return user;
  }

  const refreshToken = cookieStore.get(SB_REFRESH_COOKIE)?.value;
  if (!refreshToken) {
    return null;
  }

  const refreshed = await refreshSupabaseSession(refreshToken);
  return refreshed ? refreshed.user : null;
}
