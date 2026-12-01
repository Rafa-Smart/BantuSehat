/** Accept only paths on this site for post-login navigation. */
export function sanitizeRelativeRedirectPath(
  path: string | null | undefined,
  fallback = '/app',
): string {
  const candidate = (path ?? '').trim();
  if (!candidate.startsWith('/') || candidate.startsWith('//') || /[\\\u0000-\u001f\u007f]/.test(candidate)) {
    return fallback;
  }
  try {
    const base = 'https://bantusehat.invalid';
    const resolved = new URL(candidate, base);
    return resolved.origin === base ? candidate : fallback;
  } catch {
    return fallback;
  }
}
