import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { EmergencySosScreen } from '@/presentation/sos/emergency-sos-screen';
import {
  DEFAULT_ICE_PROFILE,
  EMERGENCY_FIRST_AID_GUIDES,
} from '@/domain/entities/emergency-ice';

describe('Emergency SOS & ICE Screen Component', () => {
  it('renders emergency 119 direct calling CTA with tel:119 link', () => {
    const html = renderToString(<EmergencySosScreen />);
    expect(html).toContain('Layanan Darurat 119');
    expect(html).toContain('href="tel:119"');
    expect(html).toContain('PANGGIL 119');
    expect(html).toContain('Layanan Gawat Darurat Medis');
  });

  it('renders ICE medical profile fields with default values', () => {
    const html = renderToString(<EmergencySosScreen />);
    expect(html).toContain('Profil Medis Darurat (ICE)');
    expect(html).toContain(DEFAULT_ICE_PROFILE.fullName);
    expect(html).toContain(DEFAULT_ICE_PROFILE.bloodType);
    expect(html).toContain(DEFAULT_ICE_PROFILE.allergies);
    expect(html).toContain(DEFAULT_ICE_PROFILE.chronicConditions);
    expect(html).toContain('Ubah Data ICE');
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
