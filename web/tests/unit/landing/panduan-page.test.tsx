import { describe, expect, it } from 'vitest';
import PanduanPage from '@/app/panduan/page';
import { render } from '../helpers/render';

describe('PanduanPage (Comprehensive User Guide)', () => {
  it('renders navbar, page title, and key tutorial sections', () => {
    const res = render(<PanduanPage />);

    // Navbar & Breadcrumb/Title
    expect(res.hasRole('banner')).toBe(true);
    expect(res.hasText('Panduan Penggunaan BantuSehat')).toBe(true);

    // Section Triase & Kode Warna
    expect(res.hasText('Arti Kode Warna Triase')).toBe(true);
    expect(res.hasText('Merah (Kritis - Prioritas 1)')).toBe(true);
    expect(res.hasText('Kuning (Observasi - Prioritas 2)')).toBe(true);
    expect(res.hasText('Hijau (Ringan - Prioritas 3)')).toBe(true);

    // Section 6 Modul Fitur
    expect(res.hasText('Panduan 6 Modul Fitur')).toBe(true);
    expect(res.hasText('Triase & Chatbot')).toBe(true);
    expect(res.hasText('LabScan LOINC')).toBe(true);
    expect(res.hasText('DermaScan Kulit')).toBe(true);
    expect(res.hasText('WoundScan Evaluasi Luka')).toBe(true);
    expect(res.hasText('Radar Faskes & Apotek BPOM')).toBe(true);
    expect(res.hasText('SOAP & Pengingat Obat')).toBe(true);

    // Section Tips Foto Scanner Medis
    expect(res.hasText('Tips Pengambilan Foto Scanner')).toBe(true);
    expect(res.hasText('LabScan: Hindari Pantulan Kilau')).toBe(true);
    expect(res.hasText('DermaScan: Jarak 10-15 cm')).toBe(true);
    expect(res.hasText('WoundScan: Pencahayaan Terang')).toBe(true);

    // Emergency Box & Footer
    expect(res.hasText('Darurat Medis?')).toBe(true);
    expect(res.hasText('119')).toBe(true);
    expect(res.hasRole('contentinfo')).toBe(true);
  });
});
