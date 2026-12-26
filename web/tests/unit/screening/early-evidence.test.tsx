// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { ClinicalDetailPage } from '@/presentation/clinical-detail/clinical-detail-page';
import { EarlyDetectionHub } from '@/presentation/early-detection/early-detection-hub';
import { DOMAIN_META } from '@/presentation/early-detection/early-detection-catalog';
import evidence from '@/presentation/early-detection/early-evidence.json';

afterEach(cleanup);

it('membuka sumber dari kartu Deteksi Dini tanpa membuka halaman tes', async () => {
  render(<EarlyDetectionHub />);
  const trigger = screen.getByRole('button', { name: /Metode dan sumber Tes Ketajaman Mata/ });
  const card = trigger.closest('article')!;
  expect(within(card).getByRole('link').contains(trigger)).toBe(false);

  fireEvent.click(trigger);
  const dialog = screen.getByRole('dialog');
  const source = await within(dialog).findByRole('link', { name: /Bailey dan Lovie/ });
  expect(source.getAttribute('href')).toBe('https://pubmed.ncbi.nlm.nih.gov/998716/');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Tutup' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.activeElement).toBe(trigger);
});

it('menampilkan dasar pengukuran dari header halaman tes dan hasil', async () => {
  render(<ClinicalDetailPage title="Detak Jantung" evidenceTopic="pulse">Hasil pengukuran</ClinicalDetailPage>);
  fireEvent.click(screen.getByRole('button', { name: 'Metode dan sumber Detak Jantung' }));
  const dialog = screen.getByRole('dialog');
  expect(await within(dialog).findByText('Batas hasil di BantuSehat')).toBeTruthy();
  expect(within(dialog).getByText(/perkiraan nadi/)).toBeTruthy();
});

it('mencakup semua kartu katalog dan nadi PPG, dengan tautan HTTPS', () => {
  const topics = Object.values(DOMAIN_META).flatMap(({ modules }) => modules.map(({ evidenceTopic }) => evidenceTopic)).filter(Boolean);
  expect(Object.keys(evidence).sort()).toEqual([...topics, 'pulse'].sort());
  for (const { sources } of Object.values(evidence)) {
    expect(sources.length).toBeGreaterThan(0);
    expect(sources.every(({ href }) => new URL(href).protocol === 'https:')).toBe(true);
  }
});
