// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ScreeningModule } from '@/domain/entities/screening';
import { InterviewEvidenceButton } from '@/presentation/screening/evidence/interview-evidence-button';
import { ScreeningModuleGrid } from '@/presentation/screening/components/screening-module-grid';

const dengue: ScreeningModule = {
  id: 'dengue',
  title: 'Demam Berdarah',
  description: 'Skrining terpandu',
  targetCondition: 'Dengue',
  iconName: 'health',
  category: 'chronic',
  reviewStatus: 'evidence_reviewed_public_preview',
  version: '2.3.0',
};

afterEach(cleanup);

describe('Dasar wawancara', () => {
  it('membuka sumber dari kartu tanpa memulai wawancara, lalu mengembalikan fokus', async () => {
    const start = vi.fn();
    render(<ScreeningModuleGrid modules={[dengue]} onStartModule={start} />);

    const trigger = screen.getByRole('button', { name: 'Dasar wawancara: Demam Berdarah' });
    fireEvent.click(trigger);
    const dialog = screen.getByRole('dialog', { name: 'Demam Berdarah' });
    expect(within(dialog).getByRole('button', { name: 'Tutup' })).toBe(document.activeElement);
    const who = await within(dialog).findByRole('link', { name: /Dengue Outbreak Toolbox/ });
    expect(who.getAttribute('href')).toContain('who.int');
    expect(start).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Tutup' }));
    expect(await screen.findByRole('button', { name: 'Mulai Demam Berdarah' })).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
    fireEvent.click(screen.getByRole('button', { name: 'Mulai Demam Berdarah' }));
    expect(start).toHaveBeenCalledOnce();
  });

  it('menampilkan alasan pertanyaan dan menandai versi yang berbeda', async () => {
    render(<InterviewEvidenceButton
      module={dengue}
      moduleVersion="1.0.0"
      question={{
        id: 'fever_day',
        textPlain: 'Sudah berapa hari demam?',
        textDoctorStyle: 'Durasi demam',
        whyAsked: 'Hari demam membantu menilai perjalanan gejala.',
        options: [],
      }}
    />);

    fireEvent.click(screen.getByRole('button', { name: /Dasar wawancara/ }));
    expect(await screen.findByText('Hari demam membantu menilai perjalanan gejala.')).toBeTruthy();
    expect(screen.getByText(/Versi yang digunakan adalah 1.0.0/)).toBeTruthy();
  });
});
