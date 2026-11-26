// Perlindungan CSRF untuk BFF: header kustom + pencocokan Origin dengan Host.
export const CSRF_HEADER = 'x-healty-csrf';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export interface HeaderReader {
  get(name: string): string | null;
}

export function isRequestAllowed(method: string, headers: HeaderReader): boolean {
  if (SAFE_METHODS.has(method.toUpperCase())) return true;
  if (headers.get(CSRF_HEADER) !== '1') return false;
  let origin = headers.get('origin');
  if (!origin) {
    const referer = headers.get('referer');
    if (referer) {
      try {
        origin = new URL(referer).origin;
      } catch {
        origin = null;
      }
    }
  }
  const host = headers.get('x-forwarded-host') ?? headers.get('host');
  if (!origin || !host) {
    const secFetchSite = headers.get('sec-fetch-site');
    if (secFetchSite === 'same-origin' && Boolean(host)) return true;
    return false;
  }
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

