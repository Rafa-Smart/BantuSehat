// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import UnduhPage from '@/app/unduh/page';
import { RevealText } from '@/presentation/landing/reveal-text';
import { ANDROID_APK_URL, DEFAULT_ANDROID_APK_URL, GITHUB_RELEASES_URL } from '@/data/distribution/android-apk-url';

describe('halaman unduh Android', () => {
  it('memakai tautan GitHub Release sebagai bawaan', () => {
    expect(DEFAULT_ANDROID_APK_URL).toMatch(/^https:\/\/github\.com\/.+\/releases\/latest\/download\/.+\.apk$/);
    expect(ANDROID_APK_URL.startsWith('https://')).toBe(true);
    expect(GITHUB_RELEASES_URL).toMatch(/^https:\/\/github\.com\/.+\/releases$/);
  });

  it('menampilkan tombol unduh, langkah pemasangan, dan tautan semua rilis', () => {
    const html = renderToStaticMarkup(<UnduhPage />);
    expect(html).toContain('Pasang BantuSehat di ponsel Anda');
    expect(html).toContain(`href="${ANDROID_APK_URL}"`);
    expect(html).toContain('Cara memasang');
    expect(html).toContain(`href="${GITHUB_RELEASES_URL}"`);
  });
});

describe('RevealText', () => {
  it('menjaga teks asli untuk pembaca layar dan memecah huruf berurutan', () => {
    const html = renderToStaticMarkup(<RevealText text="Kami percaya" startIndex={5} />);
    expect(html).toContain('<span class="sr-only">Kami percaya</span>');
    expect(html).toContain('aria-hidden="true"');
    expect((html.match(/reveal-c/g) ?? []).length).toBe(11);
    expect(html).toContain('transition-delay:70ms');
    expect(html).toContain('data-shown="false"');
  });
});
