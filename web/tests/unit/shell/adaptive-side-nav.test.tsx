import { describe, expect, it, vi } from 'vitest';
import { AdaptiveSideNav, DOCTOR_SIDE_DESTINATIONS } from '@/presentation/shell/adaptive-side-nav';
import { render } from '../helpers/render';

describe('AdaptiveSideNav (Navigasi Desktop >= 1024px)', () => {
  it('merender identitas BantuSehat, menu destinasi, dan tombol SOS', () => {
    const handleNavigate = vi.fn();
    const res = render(
      <AdaptiveSideNav
        currentPath="/app"
        onNavigate={handleNavigate}
        userEmail="pasien@bantusehat.id"
      />
    );

    expect(res.hasText('BantuSehat')).toBe(true);
    expect(res.hasText('Ruang kesehatan Anda')).toBe(true);
    expect(res.hasText('Beranda')).toBe(true);
    expect(res.hasText('Chat')).toBe(true);
    expect(res.hasText('Chats')).toBe(true);
    expect(res.hasText('Pindai')).toBe(true);
    expect(res.hasText('Radar')).toBe(true);
    expect(res.hasText('Catatan')).toBe(true);
    expect(res.hasText('Darurat 119 SOS')).toBe(true);
    expect(res.hasText('pasien@bantusehat.id')).toBe(true);
    expect(res.hasRole('complementary')).toBe(true); // <aside>
  });

  it('memberikan status aktif (bg-sky-100 & text-navy-800) pada rute yang sesuai', () => {
    const res = render(
      <AdaptiveSideNav
        currentPath="/app/chat"
        onNavigate={() => {}}
      />
    );

    expect(res.html).toContain('aria-current="page"');
    expect(res.html).toContain('bg-sky-100');
    expect(res.html).toContain('text-navy-800');
  });

  it('menyediakan Chats komunitas untuk dashboard dokter', () => {
    const res = render(<AdaptiveSideNav currentPath="/app/chats" destinations={DOCTOR_SIDE_DESTINATIONS} />);
    expect(res.hasAria('label', 'Chats')).toBe(true);
    expect(res.html).toContain('aria-current="page"');
  });

  it('menyediakan tombol logout jika onLogout diberikan', () => {
    const handleLogout = vi.fn();
    const res = render(
      <AdaptiveSideNav
        currentPath="/app"
        onNavigate={() => {}}
        onLogout={handleLogout}
      />
    );

    expect(res.hasText('Keluar')).toBe(true);
  });

  it('menyembunyikan label visual saat diciutkan sambil menjaga nama aksesibel', () => {
    const res = render(<AdaptiveSideNav collapsed onToggleCollapse={() => {}} currentPath="/app/chat" />);
    expect(res.html).toContain('data-collapsed="true"');
    expect(res.hasAria('label', 'Perluas navigasi')).toBe(true);
    expect(res.hasAria('label', 'Chat AI')).toBe(true);
    expect(res.hasAria('label', 'Darurat 119 SOS')).toBe(true);
    expect(res.html).toContain('max-w-0 opacity-0');
  });

  it('menampilkan Deteksi Dini dan Wawancara dalam kategori pemeriksaan', () => {
    const res = render(<AdaptiveSideNav currentPath="/app/skrining" />);
    expect(res.hasText('Pemeriksaan')).toBe(true);
    expect(res.hasAria('label', 'Deteksi Dini')).toBe(true);
    expect(res.hasAria('label', 'Wawancara')).toBe(true);
    expect(res.html).toContain('aria-current="page"');
  });

  it('menampilkan skeleton saat navigasi menunggu peran akun', () => {
    const res = render(<AdaptiveSideNav loading destinations={[]} />);
    expect(res.hasAria('label', 'Memuat navigasi')).toBe(true);
    expect(res.html).toContain('aria-busy="true"');
  });
});
