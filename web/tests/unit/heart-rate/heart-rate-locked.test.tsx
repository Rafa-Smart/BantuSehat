import { describe, expect, it } from 'vitest';
import {
  HeartRateLockedView,
  classifyRestingBpm,
} from '@/presentation/heart-rate/heart-rate-locked-view';
import { render } from '../helpers/render';

describe('Web HeartRateLockedView', () => {
  it('renders locked state with Android APK download CTA', () => {
    const res = render(
      <HeartRateLockedView apkDownloadUrl="https://github.com/Rafa-Smart/BantuSehat/releases/latest" />,
    );

    expect(res.hasText('Terkunci di Versi Web')).toBe(true);
    expect(res.hasText('Deteksi Detak Jantung (Contact PPG)')).toBe(true);
    expect(res.hasText('Unduh Aplikasi Android BantuSehat (APK)')).toBe(true);
    expect(res.html).toContain(
      'https://github.com/Rafa-Smart/BantuSehat/releases/latest',
    );
  });

  it('uses contextual adult reference ranges without assigning a diagnosis', () => {
    expect(classifyRestingBpm(52).label).toContain('Di bawah rentang dewasa umum');
    expect(classifyRestingBpm(72).label).toContain('Dalam rentang dewasa umum');
    expect(classifyRestingBpm(112).label).toContain('Di atas rentang dewasa umum');
    expect(classifyRestingBpm(132).tone).toBe('warning');
  });
});
