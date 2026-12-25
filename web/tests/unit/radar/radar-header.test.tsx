import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { RadarHeader } from '@/presentation/radar/radar-header';

describe('RadarHeader Component', () => {
  it('renders default Indonesian clinical radar header', () => {
    const html = renderToString(<RadarHeader />);
    expect(html).toContain('RADAR KESEHATAN');
    expect(html).toContain('Fasilitas &amp; Apotek Terdekat');
    expect(html).toContain('Temukan fasilitas kesehatan yang siaga 24 jam');
    expect(html).toContain('⌗');
  });

  it('renders custom props when provided', () => {
    const html = renderToString(
      <RadarHeader
        eyebrow="NAVIGASI MEDIS"
        title="Peta Layanan Kesehatan"
        description="Temukan rumah sakit terdekat."
        glyph="★"
      />,
    );
    expect(html).toContain('NAVIGASI MEDIS');
    expect(html).toContain('Peta Layanan Kesehatan');
    expect(html).toContain('Temukan rumah sakit terdekat.');
    expect(html).toContain('★');
  });
});
