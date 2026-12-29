import { describe, expect, it } from 'vitest';
import * as composition from '@/composition/shell';
import * as contrast from '@/data/shell/contrast-preferences';
import * as nav from '@/data/shell/nav-preferences';
import * as onboarding from '@/data/onboarding/onboarding-store';
import * as apkUrl from '@/data/distribution/android-apk-url';

describe('composition shell', () => {
  it('meneruskan preferensi kontras dan navigasi yang sama persis', () => {
    expect(composition.CONTRAST_CHANGED_EVENT).toBe(contrast.CONTRAST_CHANGED_EVENT);
    expect(composition.readHighContrast).toBe(contrast.readHighContrast);
    expect(composition.writeHighContrast).toBe(contrast.writeHighContrast);
    expect(composition.readNavCollapsed).toBe(nav.readNavCollapsed);
    expect(composition.writeNavCollapsed).toBe(nav.writeNavCollapsed);
  });

  it('meneruskan store onboarding dan pembaca tautan APK Android yang sama persis', () => {
    expect(composition.markOnboardingSeen).toBe(onboarding.markOnboardingSeen);
    expect(composition.fetchAndroidDownloadLinks).toBe(apkUrl.fetchAndroidDownloadLinks);
    expect(composition.ANDROID_DOWNLOAD_PAGE).toBe('/unduh');
  });

  it('tidak mengekspor nama lain', () => {
    expect(Object.keys(composition).sort()).toEqual([
      'ANDROID_DOWNLOAD_PAGE',
      'CONTRAST_CHANGED_EVENT',
      'SessionGateUnauthenticated',
      'claimReminderSync',
      'clearSessionGate',
      'fetchAndroidDownloadLinks',
      'isGatePassed',
      'loadSessionGate',
      'markOnboardingSeen',
      'readHighContrast',
      'readNavCollapsed',
      'readSessionGate',
      'writeHighContrast',
      'writeNavCollapsed',
    ]);
  });
});
