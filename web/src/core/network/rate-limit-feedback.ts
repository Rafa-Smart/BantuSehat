// Umpan balik batas permintaan untuk seluruh panggilan jaringan di browser.
// Setiap respons 429 dari BFF maupun dari panggilan langsung ke Supabase diteruskan ke
// event global, lalu ditampilkan oleh RateLimitToastHost. Pesan dibuat identik dengan
// aplikasi Flutter (lib/core/feedback/rate_limit_feedback.dart).

export const RATE_LIMIT_EVENT = 'healty:rate-limited';

export interface RateLimitDetail {
  /** Jeda tunggu dari header Retry-After dalam detik. Null bila tidak diketahui. */
  retryAfterSeconds: number | null;
}

/** Membaca header Retry-After berupa detik. Mengembalikan null bila tidak valid. */
export function parseRetryAfterSeconds(value: string | null): number | null {
  const seconds = Number.parseInt(value?.trim() ?? '', 10);
  return Number.isFinite(seconds) && seconds > 0 ? seconds : null;
}

/** Pesan batas permintaan. Harus sama dengan rateLimitMessage di Flutter. */
export function formatRateLimitMessage(retryAfterSeconds: number | null): string {
  const base = 'Terlalu banyak permintaan.';
  if (retryAfterSeconds === null || retryAfterSeconds <= 0) {
    return `${base} Tunggu sebentar lalu coba lagi.`;
  }
  if (retryAfterSeconds < 60) {
    return `${base} Coba lagi dalam ${retryAfterSeconds} detik.`;
  }
  return `${base} Coba lagi dalam ${Math.ceil(retryAfterSeconds / 60)} menit.`;
}

/**
 * Membungkus fetch agar setiap respons 429 memicu notify. Respons tetap dikembalikan
 * tanpa diubah, sehingga kode pemanggil tidak berubah.
 */
export function wrapFetchWithRateLimitFeedback(
  fetchImpl: typeof fetch,
  notify: (detail: RateLimitDetail) => void,
): typeof fetch {
  const wrapped = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const response = await fetchImpl(input, init);
    if (response.status === 429) {
      notify({ retryAfterSeconds: parseRetryAfterSeconds(response.headers.get('retry-after')) });
    }
    return response;
  };
  return wrapped as typeof fetch;
}

export function dispatchRateLimited(detail: RateLimitDetail): void {
  window.dispatchEvent(new CustomEvent<RateLimitDetail>(RATE_LIMIT_EVENT, { detail }));
}
