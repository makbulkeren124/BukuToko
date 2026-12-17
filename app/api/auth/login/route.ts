import { NextResponse } from 'next/server';
import { setAuthCookies, signInWithSupabase } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      email?: string;
      username?: string;
      password?: string;
    };

    const rawEmail =
      typeof body.email === 'string'
        ? body.email
        : typeof body.username === 'string'
          ? body.username
          : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!rawEmail.trim() || !password) {
      return NextResponse.json(
        { error: 'Email dan password wajib diisi.' },
        { status: 400 }
      );
    }

    const result = await signInWithSupabase(rawEmail, password);
    if (!result.ok || !result.accessToken || !result.refreshToken || !result.user) {
      return NextResponse.json(
        { error: result.error || 'Email atau password tidak sesuai.' },
        { status: result.status || 401 }
      );
    }

    const response = NextResponse.json({
      ok: true,
      user: result.user,
    });

    setAuthCookies(response, {
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      expiresIn: result.expiresIn,
    });

    return response;
  } catch {
    return NextResponse.json(
      { error: 'Permintaan login tidak valid.' },
      { status: 400 }
    );
  }
}
