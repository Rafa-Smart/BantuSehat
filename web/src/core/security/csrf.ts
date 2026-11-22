// Perlindungan CSRF untuk BFF: header kustom + pencocokan Origin dengan Host.
export const CSRF_HEADER = 'x-healty-csrf';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export interface HeaderReader {
  get(name: string): string | null;
}

export function isRequestAllowed(method: string, headers: HeaderReader): boolean {
  if (SAFE_METHODS.has(method.toUpperCase())) return true;
  if (headers.get(CSRF_HEADER) !== '1') return false;
  const origin = headers.get('origin');
  const host = headers.get('x-forwarded-host') ?? headers.get('host');
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
