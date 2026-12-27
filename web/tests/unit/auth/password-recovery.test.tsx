import { describe, expect, it } from 'vitest';
import AturUlangSandiPage from '@/app/atur-ulang-sandi/page';
import LupaSandiPage from '@/app/lupa-sandi/page';
import { RecoverPasswordForm } from '@/presentation/auth/recover-password-form';
import { ResetPasswordForm } from '@/presentation/auth/reset-password-form';
import { render } from '../helpers/render';

describe('Password Recovery & Reset Components & Pages', () => {
  describe('RecoverPasswordForm & /lupa-sandi', () => {
    it('renders email input and submit recovery CTA in RecoverPasswordForm', () => {
      const res = render(<RecoverPasswordForm />);

      expect(res.hasText('Pemulihan Kata Sandi')).toBe(true);
      expect(res.hasText('Alamat Email')).toBe(true);
      expect(res.hasText('Kirim Tautan Pemulihan')).toBe(true);
      expect(res.hasText('Kembali ke Halaman Masuk')).toBe(true);
    });

    it('renders /lupa-sandi page with RecoverPasswordForm inside FrostedGlassCard', () => {
      const res = render(<LupaSandiPage />);

      expect(res.hasText('BantuSehat')).toBe(true);
      expect(res.hasText('Pemulihan Kata Sandi')).toBe(true);
      expect(res.hasText('Kirim Tautan Pemulihan')).toBe(true);
    });
  });

  describe('ResetPasswordForm & /atur-ulang-sandi', () => {
    // Token pemulihan (token_hash) hanya dibaca dari URL lewat useEffect di sisi klien, yang tidak
    // dijalankan oleh renderToString; render statis ini karena itu mewakili kunjungan tanpa token
    // sama sekali, sebelum efek tersebut berjalan. Alur lengkap (klik "Lanjutkan" lalu isi sandi
    // baru) diuji secara interaktif di reset-password-form-flow.test.tsx.
    it('renders heading without password fields before the recovery token is read from the URL', () => {
      const res = render(<ResetPasswordForm />);

      expect(res.hasText('Atur Ulang Kata Sandi')).toBe(true);
      expect(res.hasText('Kata Sandi Baru')).toBe(false);
      expect(res.hasText('Simpan Kata Sandi Baru')).toBe(false);
      expect(res.hasText('Kembali ke Halaman Masuk')).toBe(true);
    });

    it('renders /atur-ulang-sandi page with ResetPasswordForm inside FrostedGlassCard', () => {
      const res = render(<AturUlangSandiPage />);

      expect(res.hasText('BantuSehat')).toBe(true);
      expect(res.hasText('Atur Ulang Kata Sandi')).toBe(true);
    });
  });
});
