import { describe, expect, it } from 'vitest';
import DisclaimerMedisPage from '@/app/disclaimer-medis/page';
import PrivasiPage from '@/app/privasi/page';
import { render } from '../helpers/render';

describe('Policy and Regulatory Pages', () => {
  describe('PrivasiPage (/privasi)', () => {
    it('renders privacy policy compliant with UU PDP No. 27/2022', () => {
      const res = render(<PrivasiPage />);

      // Navbar & Landmarks
      expect(res.hasRole('banner')).toBe(true);
      expect(res.hasRole('contentinfo')).toBe(true);

      // Judul & Regulasi UU PDP
      expect(res.hasText('Kebijakan Privasi')).toBe(true);
      expect(res.hasText('UU PDP No. 27/2022')).toBe(true);

      // Hak Subjek Data
      expect(res.hasText('Hak Subjek Data Pasien')).toBe(true);
      expect(res.hasText('Hak Mengakses & Memperoleh Salinan Data')).toBe(true);
      expect(res.hasText('Hak Menarik Kembali Persetujuan')).toBe(true);

      // Penghapusan Akun Berjenjang
      expect(res.hasText('Penghapusan Akun Berjenjang')).toBe(true);
      expect(res.hasText('Penghapusan Berkas Pindaian')).toBe(true);
      expect(res.hasText('Penghapusan Rekam Medis')).toBe(true);
    });
  });

  describe('DisclaimerMedisPage (/disclaimer-medis)', () => {
    it('renders clinical non-diagnosis disclaimer and emergency 119 protocols', () => {
      const res = render(<DisclaimerMedisPage />);

      // Navbar & Landmarks
      expect(res.hasRole('banner')).toBe(true);
      expect(res.hasRole('contentinfo')).toBe(true);

      // Judul & Status CDSS
      expect(res.hasText('Disclaimer Medis & Batas Tanggung Jawab')).toBe(true);
      expect(res.hasText('Status Clinical Decision Support System (CDSS)')).toBe(true);
      expect(res.hasText('Bukan Pengganti Diagnosis Dokter')).toBe(true);

      // Rujukan Kegawatdaruratan
      expect(res.hasText('Protokol Kegawatdaruratan 119')).toBe(true);
      expect(res.hasText('Instalasi Gawat Darurat (IGD)')).toBe(true);

      // Regulasi KMK 1186 & BPOM
      expect(res.hasText('KMK No. HK.01.07/MENKES/1186/2022')).toBe(true);
      expect(res.hasText('BPOM PIONAS')).toBe(true);
    });
  });
});
