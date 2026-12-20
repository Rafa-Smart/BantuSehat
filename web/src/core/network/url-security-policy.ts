// Aturan transport untuk URL yang membawa autentikasi/data medis (port url_security_policy.dart).
// `backend` dan `supabase-gateway` adalah nama container di docker-compose.yml: server web
// memanggil keduanya lewat jaringan internal Docker. Hanya berlaku saat allowLocalHttp
// (non-produksi); produksi tetap wajib HTTPS.
const LOCAL_HTTP_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]', 'backend', 'supabase-gateway']);

export function isAllowedRequestUrl(url: URL, allowLocalHttp: boolean): boolean {
  if (!url.host || url.username || url.password) return false;
  if (url.protocol === 'https:') return true;
  return allowLocalHttp && url.protocol === 'http:' && LOCAL_HTTP_HOSTS.has(url.hostname.toLowerCase());
}

export function normalizeBaseUrl(raw: string, allowLocalHttp: boolean): string | null {
  const value = raw.trim().replace(/\/+$/, '');
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (!isAllowedRequestUrl(url, allowLocalHttp)) return null;
  if (url.search || url.hash) return null;
  return value;
}
