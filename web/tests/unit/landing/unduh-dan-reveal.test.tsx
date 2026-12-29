// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import UnduhPage from '@/app/unduh/page';
import { RevealText } from '@/presentation/landing/reveal-text';
import { fetchAndroidDownloadLinks } from '@/data/distribution/android-apk-url';

const APK = 'https://github.com/contoh/bantusehat/releases/download/v1/BantuSehat.apk';
const RELEASES = 'https://github.com/contoh/bantusehat/releases';

vi.mock('@/core/config/env', () => ({
  loadServerEnv: () => ({ supabaseUrl: 'https://proyek.supabase.test', supabasePublishableKey: 'sb_publishable_uji' }),
}));

function stubTabel(body: unknown, ok = true) {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok, json: async () => body })));
}

afterEach(() => vi.unstubAllGlobals());

describe('tautan unduh Android dari tabel app_download_links', () => {
  it('membaca apk_url dan releases_url dari baris aktif', async () => {
    stubTabel([{ apk_url: APK, releases_url: RELEASES }]);
    expect(await fetchAndroidDownloadLinks()).toEqual({ apkUrl: APK, releasesUrl: RELEASES });
  });

  it('menolak tautan non-https dan mengembalikan kosong saat gagal baca', async () => {
    stubTabel([{ apk_url: 'http://tidak-aman.test/a.apk', releases_url: null }]);
    expect(await fetchAndroidDownloadLinks()).toEqual({ apkUrl: null, releasesUrl: null });
    stubTabel([], false);
    expect(await fetchAndroidDownloadLinks()).toEqual({ apkUrl: null, releasesUrl: null });
  });
});

describe('halaman unduh Android', () => {
  it('menampilkan tombol unduh, langkah pemasangan, dan tautan semua rilis', async () => {
    stubTabel([{ apk_url: APK, releases_url: RELEASES }]);
    const html = renderToStaticMarkup(await UnduhPage());
    expect(html).toContain('Pasang BantuSehat di ponsel Anda');
    expect(html).toContain(`href="${APK}"`);
    expect(html).toContain('Cara memasang');
    expect(html).toContain(`href="${RELEASES}"`);
  });

  it('menampilkan "APK belum tersedia" bila tabel kosong', async () => {
    stubTabel([]);
    const html = renderToStaticMarkup(await UnduhPage());
    expect(html).toContain('APK belum tersedia');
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
