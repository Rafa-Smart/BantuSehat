import { describe, expect, it, vi } from 'vitest';
import { ButtonInButton } from '@/presentation/components/button-in-button';
import { CameraIcon } from '@/presentation/components/icons';
import { render } from '../helpers/render';

describe('ButtonInButton (Paritas Mobile 1:1)', () => {
  it('merender label tombol dan lingkaran ikon bersarang (arrow default)', () => {
    const handleClick = vi.fn();
    const res = render(
      <ButtonInButton label="Mulai Konsultasi" onClick={handleClick} />
    );

    expect(res.hasText('Mulai Konsultasi')).toBe(true);
    expect(res.html).toContain('rounded-full');
    expect(res.html).toContain('w-[30px]'); // inner circle
    expect(res.html).toContain('h-[30px]');
    expect(res.html).not.toContain('disabled');
  });

  it('menampilkan skeleton dengan aria-live="polite" saat isLoading=true', () => {
    const res = render(
      <ButtonInButton label="Menyimpan Data" isLoading />
    );

    expect(res.hasAria('live', 'polite')).toBe(true);
    expect(res.hasAria('busy', 'true')).toBe(true);
    expect(res.html).toContain('aria-label="Sedang memproses"');
    expect(res.html).toContain('healty-skeleton__busy');
    expect(res.html).not.toContain('animate-pulse');
    expect(res.html).toContain('disabled');
  });

  it('menerapkan status disabled saat disabled=true', () => {
    const res = render(
      <ButtonInButton label="Kirim Form" disabled />
    );

    expect(res.html).toContain('disabled');
    expect(res.html).toContain('cursor-not-allowed');
  });

  it('menggunakan ikon kustom di dalam lingkaran pil', () => {
    const res = render(
      <ButtonInButton
        label="Ambil Foto"
        icon={<CameraIcon data-testid="custom-button-icon" />}
      />
    );

    expect(res.html).toContain('data-testid="custom-button-icon"');
  });

  it('mengizinkan penyesuaian backgroundColor dan textColor', () => {
    const res = render(
      <ButtonInButton
        label="Batal"
        backgroundColor="#DC2626"
        textColor="#FEF2F2"
      />
    );

    expect(res.html).toContain('#DC2626');
    expect(res.html).toContain('#FEF2F2');
  });
});
