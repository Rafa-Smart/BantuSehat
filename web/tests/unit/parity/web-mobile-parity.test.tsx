import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  AndroidFeatureLockBanner,
} from '@/presentation/components/android-feature-lock-banner';
import { HandTremorHistory } from '@/presentation/hand-tremor/hand-tremor-history';
import { SettingsScreen } from '@/presentation/settings/settings-screen';
import { ANDROID_APK_URL } from '@/data/distribution/android-apk-url';

describe('Web-Mobile Feature Parity & Android Lock Banners', () => {
  it('renders AndroidFeatureLockBanner with a verified APK URL', () => {
    const html = renderToStaticMarkup(
      <AndroidFeatureLockBanner
        variant="locked"
        title="Sensor Khusus Android"
        description="Memerlukan akselerometer HP."
        highlights={['IMU Real-time']}
        apkDownloadUrl="https://downloads.example.test/bantusehat.apk"
      />,
    );
    expect(html).toContain('Terkunci di Web');
    expect(html).toContain('https://downloads.example.test/bantusehat.apk');
    expect(html).toContain('Install Aplikasi Android (APK)');
    expect(html).toContain('IMU Real-time');
  });

  it('locks HandTremorHistory without a private repository download CTA', () => {
    const html = renderToStaticMarkup(<HandTremorHistory />);
    expect(html).toContain('Pengukuran Sensor Tremor Tangan Khusus Aplikasi Android');
    if (ANDROID_APK_URL) expect(html).toContain(ANDROID_APK_URL);
    else expect(html).toContain('APK belum tersedia untuk diunduh dari situs ini.');
    expect(html).toContain('Muat riwayat pengukuran');
  });

  it('includes Informasi Klinis & Kebijakan links in Web SettingsScreen', () => {
    const html = renderToStaticMarkup(
      <SettingsScreen
        initialAccount={null}
        accounts={[]}
        highContrast={false}
        onToggleHighContrast={() => {}}
        onSwitchAccount={async () => {}}
        onAddGoogleAccount={() => {}}
      />,
    );
    expect(html).toContain('Informasi Klinis, Panduan');
    expect(html).toContain('href="/panduan"');
    expect(html).toContain('href="/privasi"');
    expect(html).toContain('href="/disclaimer-medis"');
  });
});
