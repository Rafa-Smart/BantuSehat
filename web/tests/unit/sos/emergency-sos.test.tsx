import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { EmergencySosScreen } from '@/presentation/sos/emergency-sos-screen';
import { EMERGENCY_FIRST_AID_GUIDES } from '@/domain/entities/emergency-ice';

describe('Emergency SOS & ICE Screen Component', () => {
  it('renders emergency 119 direct calling CTA with tel:119 link', () => {
    const html = renderToString(<EmergencySosScreen />);
    expect(html).toContain('Layanan Darurat 119');
    expect(html).toContain('href="tel:119"');
    expect(html).toContain('PANGGIL 119');
    expect(html).toContain('Layanan Gawat Darurat Medis');
  });

  it('renders an ICE profile edit entry without a static data display card', () => {
    const html = renderToString(<EmergencySosScreen />);
    expect(html).toContain('Ubah Data ICE');
    expect(html).not.toContain('Profil Medis Darurat (ICE)');
  });

  it('renders GPS location section and first aid guides list', () => {
    const html = renderToString(<EmergencySosScreen />);
    expect(html).toContain('Koordinat Lokasi Penjemputan GPS');
    expect(html).toContain('Panduan P3K Pertolongan Pertama Darurat');

    for (const guide of EMERGENCY_FIRST_AID_GUIDES) {
      expect(html).toContain(guide.title);
    }
  });
});
