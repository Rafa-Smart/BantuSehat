/** Halaman rilis GitHub. TODO: ganti dummy ini setelah rilis APK pertama dipublikasikan. */
export const GITHUB_RELEASES_URL = 'https://github.com/Rafa-Smart/BantuSehat/releases';

/** Tautan unduh APK dummy dari GitHub Release terbaru (nama berkas harus sama dengan aset rilis). */
export const DEFAULT_ANDROID_APK_URL =
  'https://github.com/Rafa-Smart/BantuSehat/releases/latest/download/BantuSehat.apk';

const configuredUrl = process.env.NEXT_PUBLIC_ANDROID_APK_URL?.trim();

function httpsOrNull(value: string): string | null {
  try {
    return new URL(value).protocol === 'https:' ? value : null;
  } catch {
    return null;
  }
}

/** URL APK: variabel lingkungan bila valid (HTTPS), jika tidak memakai tautan GitHub Release. */
export const ANDROID_APK_URL: string = (configuredUrl && httpsOrNull(configuredUrl)) || DEFAULT_ANDROID_APK_URL;
