import { describe, expect, it, vi } from 'vitest';
import { GlassSegmentedControl } from '@/presentation/components/glass-segmented-control';
import { CameraIcon, DocumentIcon } from '@/presentation/components/icons';
import { render } from '../helpers/render';

describe('GlassSegmentedControl (Paritas Mobile 1:1)', () => {
  const items = [
    { label: 'LabScan', icon: <DocumentIcon data-testid="icon-lab" /> },
    { label: 'DermaScan', icon: <CameraIcon data-testid="icon-derma" /> },
    { label: 'WoundScan' },
  ];

  it('merender daftar segmen dengan role="tablist" dan role="tab"', () => {
    const handleChanged = vi.fn();
    const res = render(
      <GlassSegmentedControl
        items={items}
        selectedIndex={0}
        onChanged={handleChanged}
      />
    );

    expect(res.hasRole('tablist')).toBe(true);
    expect(res.hasRole('tab')).toBe(true);
    expect(res.hasText('LabScan')).toBe(true);
    expect(res.hasText('DermaScan')).toBe(true);
    expect(res.hasText('WoundScan')).toBe(true);
    expect(res.html).toContain('data-testid="icon-lab"');
  });

  it('menandai segmen aktif dengan aria-selected="true" dan gaya bg-navy-800', () => {
    const res = render(
      <GlassSegmentedControl
        items={items}
        selectedIndex={1}
        onChanged={() => {}}
      />
    );

    expect(res.hasAria('selected', 'true')).toBe(true);
    expect(res.html).toContain('bg-navy-800');
    expect(res.html).toContain('text-white');
  });

  it('menerapkan status disabled saat enabled=false', () => {
    const res = render(
      <GlassSegmentedControl
        items={items}
        selectedIndex={0}
        onChanged={() => {}}
        enabled={false}
      />
    );

    expect(res.html).toContain('disabled');
    expect(res.html).toContain('cursor-not-allowed');
  });

  it('mendukung mode stacked (vertikal) untuk layar sempit atau teks panjang', () => {
    const res = render(
      <GlassSegmentedControl
        items={items}
        selectedIndex={0}
        onChanged={() => {}}
        stacked
      />
    );

    expect(res.html).toContain('flex-col');
  });
});
