import { NextResponse } from 'next/server';
import { AuthError, AuthUnavailable } from '@/domain/errors/auth-errors';

export function jsonResponse(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

export function forbidden(): NextResponse {
  return jsonResponse({ detail: 'Permintaan ditolak.' }, 403);
}

export function tooManyRequests(retryAfterSeconds: number): NextResponse {
  return NextResponse.json(
    { detail: 'Terlalu banyak percobaan. Tunggu sebelum mencoba kembali.' },
    { status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': String(retryAfterSeconds) } },
  );
}

export function errorResponse(error: unknown): NextResponse {
  if (error instanceof AuthUnavailable) return jsonResponse({ detail: error.message }, 503);
  if (error instanceof AuthError) return jsonResponse({ detail: error.message }, 400);
  return jsonResponse({ detail: 'Permintaan belum dapat diproses. Periksa koneksi lalu coba lagi.' }, 500);
}

export async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const value: unknown = await request.json();
    return value !== null && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}
