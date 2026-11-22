import { describe, expect, it } from 'vitest';
import { GlassBackdrop } from '@/presentation/components/glass-backdrop';
import { render } from '../helpers/render';

describe('GlassBackdrop (Paritas Mobile 1:1)', () => {
  it('merender child elemen dengan benar di dalam kanvas', () => {
    const res = render(
      <GlassBackdrop>
        <span data-testid="child-content">Halo MediCore</span>
      </GlassBackdrop>
    );

    expect(res.hasText('Halo MediCore')).toBe(true);
    expect(res.html).toContain('data-testid="child-content"');
  });

  it('menggunakan susunan gradient optik 3-lapis saat mode normal', () => {
    const res = render(
      <GlassBackdrop>
        <div>Konten</div>
      </GlassBackdrop>
    );

    expect(res.html).toContain('linear-gradient');
    expect(res.html).toContain('#F4F8FB');
    expect(res.html).toContain('#DDF3F0');
    expect(res.html).toContain('#EAF1FA');
  });

  it('menerapkan fallback warna kanvas solid saat mode high contrast diaktifkan', () => {
    const res = render(
      <GlassBackdrop highContrast>
        <div>Konten High Contrast</div>
      </GlassBackdrop>
    );

    expect(res.html).toContain('bg-canvas-bg');
    expect(res.html).not.toContain('#DDF3F0');
  });
});
