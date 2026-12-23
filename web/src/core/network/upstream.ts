// Allow-list path yang boleh diteruskan BFF ke backend Hugging Face.
const ALLOWED_PREFIXES = [
  'triage',
  'lab',
  'skin',
  'wound',
  'radar',
  'pharmacy',
  'soap',
  'privacy',
  'reminders',
  'handshake',
  'screening',
  'telegram',
  'measurements',
  'community',
  'notifications',
  'profile',
  'sos',
];
const ALLOWED_EXACT = new Set(['health', 'ready', 'auth/me', 'me/bootstrap', 'measurements']);

// Sama dengan batas backend: 10 MB berkas + 1 MB overhead multipart.
export const MAX_BODY_BYTES = 11 * 1024 * 1024;

const UNSAFE_SEGMENT = /[\\/?#\u0000-\u001f]/;

export function resolveUpstreamUrl(base: string, segments: string[], search = ''): URL | null {
  if (segments.length === 0) return null;
  for (const segment of segments) {
    if (segment === '' || segment === '.' || segment === '..' || UNSAFE_SEGMENT.test(segment)) return null;
  }
  const path = segments.join('/');
  const allowed = ALLOWED_EXACT.has(path) || ALLOWED_PREFIXES.some((prefix) => path.startsWith(`${prefix}/`));
  if (!allowed) return null;
  const baseUrl = new URL(`${base.replace(/\/+$/, '')}/`);
  const query = search === '' ? '' : search.startsWith('?') ? search : `?${search}`;
  const url = new URL(`${path}${query}`, baseUrl);
  if (url.origin !== baseUrl.origin || !url.pathname.startsWith(baseUrl.pathname)) return null;
  return url;
}

export function limitBodyStream(body: ReadableStream<Uint8Array>, maxBytes: number): ReadableStream<Uint8Array> {
  let seen = 0;
  return body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        seen += chunk.byteLength;
        if (seen > maxBytes) {
          controller.error(new RangeError('Isi permintaan terlalu besar.'));
          return;
        }
        controller.enqueue(chunk);
      },
    }),
  );
}
