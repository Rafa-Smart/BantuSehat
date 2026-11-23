import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { SESSION_COOKIES } from '@/data/auth/session-cookies';

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // 1. Bypass rute publik dan aset statis
  if (
    pathname === '/' ||
    pathname === '/panduan' ||
    pathname === '/privasi' ||
    pathname === '/disclaimer-medis' ||
    pathname === '/sos' ||
    pathname === '/periksa' ||
    pathname.startsWith('/periksa/') ||
    pathname === '/internal/uikit' ||
    pathname.startsWith('/api/') ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/fonts') ||
    pathname.startsWith('/images') ||
    pathname.startsWith('/apk') ||
    pathname === '/favicon.ico' ||
    pathname === '/robots.txt' ||
    pathname === '/sitemap.xml'
  ) {
    return NextResponse.next();
  }

  const hasSession = Boolean(
    request.cookies.get(SESSION_COOKIES.refresh)?.value ||
      request.cookies.get(SESSION_COOKIES.access)?.value,
  );

  // 2. Proteksi rute /app/*
  if (pathname.startsWith('/app')) {
    if (!hasSession) {
      const redirectUrl = new URL('/masuk', request.url);
      redirectUrl.searchParams.set('redirect', `${pathname}${search}`);
      return NextResponse.redirect(redirectUrl);
    }
    return NextResponse.next();
  }

  // 3. Rute tamu (/masuk & /daftar) bila sudah autentikasi -> redirect ke /app
  if (pathname === '/masuk' || pathname === '/daftar') {
    if (hasSession) {
      return NextResponse.redirect(new URL('/app', request.url));
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
