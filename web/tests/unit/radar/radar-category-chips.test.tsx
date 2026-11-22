import { describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { RadarCategoryChips } from '@/presentation/radar/radar-category-chips';

describe('RadarCategoryChips Component', () => {
  it('renders all healthcare categories and radius options', () => {
    const html = renderToString(
      <RadarCategoryChips
        selectedCategory="hospital"
        onSelectCategory={vi.fn()}
        selectedRadiusKm={5}
        onSelectRadiusKm={vi.fn()}
        onlyOpen24h={false}
        onToggleOpen24h={vi.fn()}
        onlyEmergency={false}
        onToggleEmergency={vi.fn()}
      />,
    );

    expect(html).toContain('Semua');
    expect(html).toContain('Rumah Sakit');
    expect(html).toContain('Puskesmas');
    expect(html).toContain('Klinik');
    expect(html).toContain('Apotek');

    expect(html).toContain('5 km');
    expect(html).toContain('10 km');
    expect(html).toContain('25 km');
    expect(html).toContain('50 km');

    expect(html).toContain('Buka 24 Jam');
    expect(html).toContain('Hanya IGD');
  });

  it('marks active category and toggles as aria-pressed=true', () => {
    const html = renderToString(
      <RadarCategoryChips
        selectedCategory="pharmacy"
        onSelectCategory={vi.fn()}
        selectedRadiusKm={10}
        onSelectRadiusKm={vi.fn()}
        onlyOpen24h={true}
        onToggleOpen24h={vi.fn()}
        onlyEmergency={true}
        onToggleEmergency={vi.fn()}
      />,
    );

    // Selected category is pharmacy
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('10 km');
  });
});
