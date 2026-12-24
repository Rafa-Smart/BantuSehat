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
    expect(res.hasText('Arti Warna Tingkat Darurat (Triase)')).toBe(true);
    expect(res.hasText('Merah: Darurat, Segera Ditangani')).toBe(true);
    expect(res.hasText('Kuning: Perlu Diperiksa dalam Beberapa Jam')).toBe(true);
    expect(res.hasText('Hijau: Ringan, Bisa Dirawat di Rumah')).toBe(true);

    // Section 6 Modul Fitur
    expect(res.hasText('Cara Memakai 6 Fitur Utama')).toBe(true);
    expect(res.hasText('Chat AI & Tingkat Darurat')).toBe(true);
    expect(res.hasText('Baca Hasil Lab (LabScan)')).toBe(true);
    expect(res.hasText('Cek Kulit (DermaScan)')).toBe(true);
    expect(res.hasText('Cek Luka (WoundScan)')).toBe(true);
    expect(res.hasText('Cari Puskesmas, Apotek & Obat (Radar)')).toBe(true);
    expect(res.hasText('Catatan Pemeriksaan & Pengingat Obat')).toBe(true);

    // Section Tips Foto Scanner Medis
    expect(res.hasText('Tips Memotret untuk Pemindai')).toBe(true);
    expect(res.hasText('Hasil Lab: Hindari Pantulan Cahaya')).toBe(true);
    expect(res.hasText('Kulit: Jarak 10-15 cm')).toBe(true);
    expect(res.hasText('Luka: Gunakan Cahaya Terang')).toBe(true);

    // Emergency Box & Footer
    expect(res.hasText('Darurat Medis?')).toBe(true);
    expect(res.hasText('119')).toBe(true);
    expect(res.hasRole('contentinfo')).toBe(true);
  });
});
