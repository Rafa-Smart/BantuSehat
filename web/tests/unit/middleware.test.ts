import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { middleware } from '@/middleware';

describe('Next.js Route Protection Middleware', () => {
  it('allows public landing and guide routes unconditionally', () => {
    const publicPaths = [
      '/',
      '/panduan',
      '/privasi',
      '/disclaimer-medis',
      '/sos',
      '/internal/uikit',
      '/robots.txt',
      '/sitemap.xml',
    ];

    for (const path of publicPaths) {
      const req = new NextRequest(new URL(`https://bantusehat.id${path}`));
      const res = middleware(req);
      // None of the public routes should be redirected
      expect(res.headers.get('location')).toBeNull();
      expect(res.status).toBe(200);
    }
  });

  it('redirects unauthenticated user accessing /app/* to /masuk with redirect parameter', () => {
    const req = new NextRequest(new URL('https://bantusehat.id/app/chat?session=123'));
    const res = middleware(req);

    expect(res.status).toBe(307);
    const location = res.headers.get('location');
    expect(location).toContain('/masuk');
    expect(location).toContain('redirect=%2Fapp%2Fchat%3Fsession%3D123');
  });

  it('allows authenticated user with healty_rt cookie to access /app', () => {
    const req = new NextRequest(new URL('https://bantusehat.id/app'));
    req.cookies.set('healty_rt', 'valid-refresh-token');
    req.cookies.set('healty_exp', String(Date.now() + 60000));

    const res = middleware(req);
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  it('redirects authenticated user accessing /masuk to /app', () => {
    const req = new NextRequest(new URL('https://bantusehat.id/masuk'));
    req.cookies.set('healty_rt', 'valid-refresh-token');
    req.cookies.set('healty_exp', String(Date.now() + 60000));

    const res = middleware(req);
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('https://bantusehat.id/app');
  });

  it('redirects authenticated user accessing /daftar to /app', () => {
    const req = new NextRequest(new URL('https://bantusehat.id/daftar'));
    req.cookies.set('healty_rt', 'valid-refresh-token');
    req.cookies.set('healty_exp', String(Date.now() + 60000));

    const res = middleware(req);
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('https://bantusehat.id/app');
  });
});
