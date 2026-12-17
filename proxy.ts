import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import {
  clearAuthCookies,
  refreshSupabaseSession,
  SB_ACCESS_COOKIE,
  SB_REFRESH_COOKIE,
  setAuthCookies,
  verifySupabaseAccessToken,
} from '@/lib/auth';
import { SOCIAL_BOT_UA_RE } from '@/lib/metadata';

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api/auth') ||
    pathname === '/favicon.ico' ||
    pathname === '/robots.txt' ||
    pathname === '/sitemap.xml' ||
    pathname === '/manifest.webmanifest' ||
    pathname === '/sw.js' ||
    pathname === '/offline' ||
    pathname === '/offline.html'
  ) {
    return NextResponse.next();
  }

  // Izinkan crawler pratinjau tautan (WhatsApp, Facebook, Telegram, dll.) membaca OpenGraph
  const userAgent = request.headers.get('user-agent') || '';
  if (
    request.method === 'GET' &&
    (pathname === '/' || pathname === '/login') &&
    SOCIAL_BOT_UA_RE.test(userAgent)
  ) {
    return NextResponse.next();
  }

  const accessToken = request.cookies.get(SB_ACCESS_COOKIE)?.value;
  const refreshToken = request.cookies.get(SB_REFRESH_COOKIE)?.value;

  let user = await verifySupabaseAccessToken(accessToken);
  let refreshedTokens: {
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
  } | null = null;

  if (!user && refreshToken) {
    const refreshed = await refreshSupabaseSession(refreshToken);
    if (refreshed) {
      user = refreshed.user;
      refreshedTokens = {
        accessToken: refreshed.accessToken,
        refreshToken: refreshed.refreshToken,
        expiresIn: refreshed.expiresIn,
      };
    }
  }

  if (pathname === '/login') {
    if (user) {
      const redirectRes = NextResponse.redirect(new URL('/', request.url));
      if (refreshedTokens) {
        setAuthCookies(redirectRes, refreshedTokens);
      }
      return redirectRes;
    }
    return NextResponse.next();
  }

  if (!user) {
    if (pathname.startsWith('/api/')) {
      const unauthorizedRes = NextResponse.json(
        { error: 'Sesi berakhir. Silakan login terlebih dahulu.' },
        { status: 401 }
      );
      if (accessToken || refreshToken) {
        clearAuthCookies(unauthorizedRes);
      }
      return unauthorizedRes;
    }

    const loginRes = NextResponse.redirect(new URL('/login', request.url));
    if (accessToken || refreshToken) {
      clearAuthCookies(loginRes);
    }
    return loginRes;
  }

  const nextRes = NextResponse.next();
  if (refreshedTokens) {
    setAuthCookies(nextRes, refreshedTokens);
  }
  return nextRes;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|manifest\\.webmanifest|sw\\.js|offline\\.html|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
