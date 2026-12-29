import { loadServerEnv } from '@/core/config/env';

/** Alamat unduhan aplikasi Android. Nilainya dibaca dari tabel `app_download_links` di Supabase. */
export interface AndroidDownloadLinks {
  apkUrl: string | null;
  releasesUrl: string | null;
}

const NO_LINKS: AndroidDownloadLinks = { apkUrl: null, releasesUrl: null };
const REVALIDATE_SECONDS = 60;

function httpsOrNull(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    return new URL(value).protocol === 'https:' ? value : null;
  } catch {
    return null;
  }
}

/**
 * Ambil tautan unduh dari Supabase (baris aktif platform `android`). Hasilnya di-cache sekitar
 * satu menit, jadi mengganti nilai di tabel berlaku tanpa deploy ulang. Gagal baca → tanpa tautan.
 */
export async function fetchAndroidDownloadLinks(): Promise<AndroidDownloadLinks> {
  try {
    const { supabaseUrl, supabasePublishableKey } = loadServerEnv();
    const query = 'platform=eq.android&is_active=eq.true&select=apk_url,releases_url&limit=1';
    const res = await fetch(`${supabaseUrl}/rest/v1/app_download_links?${query}`, {
      headers: { apikey: supabasePublishableKey, Authorization: `Bearer ${supabasePublishableKey}` },
      next: { revalidate: REVALIDATE_SECONDS },
    });
    if (!res.ok) return NO_LINKS;
    const rows = (await res.json()) as Array<{ apk_url?: unknown; releases_url?: unknown }>;
    const row = rows[0];
    return row ? { apkUrl: httpsOrNull(row.apk_url), releasesUrl: httpsOrNull(row.releases_url) } : NO_LINKS;
  } catch {
    return NO_LINKS;
  }
}
