import { describe, expect, it, vi } from 'vitest';
import { EmptyState } from '@/presentation/components/empty-state';
import { TabStateBuilder } from '@/presentation/components/tab-state-builder';
import { render } from '../helpers/render';

describe('EmptyState & TabStateBuilder (Paritas Status Klinis)', () => {
  describe('EmptyState', () => {
    it('merender judul, deskripsi, dan tombol aksi dengan benar', () => {
      const handleAction = vi.fn();
      const res = render(
        <EmptyState
          title="Belum Ada Riwayat"
          description="Lakukan konsultasi triase pertama Anda sekarang."
          action={{ label: 'Mulai Chat', onClick: handleAction }}
        />
      );

      expect(res.hasText('Belum Ada Riwayat')).toBe(true);
      expect(res.hasText('Lakukan konsultasi triase pertama Anda sekarang.')).toBe(true);
      expect(res.hasText('Mulai Chat')).toBe(true);
    });

    it('memberikan atribut role="alert" dan aria-live="polite" saat severity="error"', () => {
      const res = render(
        <EmptyState
          title="Gagal Memuat Data"
          description="Koneksi terputus. Silakan periksa jaringan."
          severity="error"
        />
      );

      expect(res.hasRole('alert')).toBe(true);
      expect(res.hasAria('live', 'polite')).toBe(true);
      expect(res.html).toContain('bg-rose-50');
    });
  });

  describe('TabStateBuilder', () => {
    it('merender status memuat saat isLoading=true', () => {
      const res = render(
        <TabStateBuilder isLoading>
          <div>Konten Utama</div>
        </TabStateBuilder>
      );

      expect(res.hasText('Memuat data klinis...')).toBe(true);
      expect(res.hasAria('busy', 'true')).toBe(true);
      expect(res.hasText('Konten Utama')).toBe(false);
    });

    it('merender status error saat properti error tersedia', () => {
      const handleRetry = vi.fn();
      const res = render(
        <TabStateBuilder isLoading={false} error="Gagal menghubungkan server HF" onRetry={handleRetry}>
          <div>Konten Utama</div>
        </TabStateBuilder>
      );

      expect(res.hasText('Gagal menghubungkan server HF')).toBe(true);
      expect(res.hasText('Coba Lagi')).toBe(true);
      expect(res.hasText('Konten Utama')).toBe(false);
    });

    it('merender status kosong saat isEmpty=true', () => {
      const res = render(
        <TabStateBuilder isLoading={false} isEmpty>
          <div>Konten Utama</div>
        </TabStateBuilder>
      );

      expect(res.hasText('Belum Ada Data')).toBe(true);
      expect(res.hasText('Konten Utama')).toBe(false);
    });

    it('merender children saat data telah siap', () => {
      const res = render(
        <TabStateBuilder isLoading={false} isEmpty={false} error={null}>
          <div data-testid="ready-content">Data Pasien Siap</div>
        </TabStateBuilder>
      );

      expect(res.hasText('Data Pasien Siap')).toBe(true);
      expect(res.html).toContain('data-testid="ready-content"');
    });
  });
});
