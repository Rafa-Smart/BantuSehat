/**
 * Animasi chat (langkah proses bertahap dan teks per kata) hanya jalan di browser yang punya
 * `matchMedia` dan tidak meminta gerak dikurangi. Selain itu semuanya tampil seketika.
 */
export function shouldAnimateChat(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
