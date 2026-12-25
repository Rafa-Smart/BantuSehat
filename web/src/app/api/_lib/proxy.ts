import { AI_TIMEOUT_MS } from '@/core/network/http-client';
import { MAX_BODY_BYTES, limitBodyStream, resolveUpstreamUrl } from '@/core/network/upstream';
import { isRequestAllowed } from '@/core/security/csrf';
import { AuthError } from '@/domain/errors/auth-errors';
import { env } from './context';
import { forbidden, jsonResponse } from './http';
import { resolveRequestSession } from './session';

const FORWARDED_REQUEST_HEADERS = ['content-type', 'accept', 'accept-language'];
const FORWARDED_RESPONSE_HEADERS = ['server-timing', 'content-type', 'content-disposition', 'retry-after', 'cache-control', 'x-robots-tag', 'referrer-policy'];

function pick(source: Headers, names: string[]): Headers {
  const out = new Headers();
  for (const name of names) {
    const value = source.get(name);
    if (value) out.set(name, value);
  }
  return out;
}

/** Meneruskan request ke backend Hugging Face. Isi request/response tidak pernah dicatat. */
export async function proxyToBackend(
  request: Request,
  segments: string[],
  verifiedAccessToken?: string,
): Promise<Response> {
  if (!isRequestAllowed(request.method, request.headers)) return forbidden();
  const upstream = resolveUpstreamUrl(env.apiUrl, segments, new URL(request.url).search);
  if (!upstream) return jsonResponse({ detail: 'Layanan yang diminta belum tersedia. Coba lagi nanti.' }, 404);
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) {
    return jsonResponse({ detail: 'Berkas terlalu besar. Maksimal 10 MB.' }, 413);
  }
  const headers = pick(request.headers, FORWARDED_REQUEST_HEADERS);
  try {
    if (verifiedAccessToken) {
      headers.set('authorization', `Bearer ${verifiedAccessToken}`);
    } else {
      const session = await resolveRequestSession();
      if (session.status === 'active') headers.set('authorization', `Bearer ${session.accessToken}`);
    }
    const hasBody = request.method !== 'GET' && request.method !== 'HEAD' && request.body !== null;
    const response = await fetch(upstream, {
      method: request.method,
      headers,
      body: hasBody ? limitBodyStream(request.body as ReadableStream<Uint8Array>, MAX_BODY_BYTES) : undefined,
      duplex: 'half',
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(AI_TIMEOUT_MS),
    } as RequestInit);
    if (response.status >= 300 && response.status < 400) {
      return jsonResponse({ detail: 'Layanan BantuSehat memberi respons tidak terduga.' }, 502);
    }
    return new Response(response.body, { status: response.status, headers: pick(response.headers, FORWARDED_RESPONSE_HEADERS) });
  } catch (error) {
    if (error instanceof AuthError) return jsonResponse({ detail: error.message }, 503);
    return jsonResponse({ detail: 'Layanan BantuSehat belum merespons. Periksa koneksi internet lalu coba lagi.' }, 504);
  }
}
