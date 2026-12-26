// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConsultationNoteEditor } from '@/presentation/community/consultation-note-editor';
import { PatientSharedNote } from '@/presentation/community/patient-shared-note';
import type { Appointment } from '@/composition/community';

afterEach(cleanup);

const base = { id: 'a-1', status: 'completed', note: '', doctor_id: 'd', patient_id: 'p' } as Appointment;

describe('catatan konsultasi', () => {
  it('editor mengirim pilihan bagikan ke pasien dan menyimpan', () => {
    const onShare = vi.fn();
    const onSave = vi.fn();
    render(<ConsultationNoteEditor note="Istirahat" onNoteChange={vi.fn()} share={false} onShareChange={onShare} saving={false} onSave={onSave} />);
    fireEvent.click(screen.getByLabelText(/Kirim catatan ini ke pasien/));
    expect(onShare).toHaveBeenCalledWith(true);
    fireEvent.click(screen.getByText('Simpan Catatan'));
    expect(onSave).toHaveBeenCalled();
  });

  it('pasien tidak melihat apa pun bila catatan tidak dibagikan', () => {
    const { container } = render(<PatientSharedNote item={{ ...base, doctor_note: '' }} onToggleSaved={vi.fn()} />);
    expect(container.textContent).toBe('');
  });

  it('pasien menyimpan dan melepas hasil konsultasi', () => {
    const onToggle = vi.fn();
    const { rerender } = render(<PatientSharedNote item={{ ...base, doctor_note: 'Minum air', doctor_note_shared: true }} onToggleSaved={onToggle} />);
    fireEvent.click(screen.getByText('Simpan hasil konsultasi'));
    expect(onToggle).toHaveBeenCalledWith('a-1', true);
    rerender(<PatientSharedNote item={{ ...base, doctor_note: 'Minum air', patient_note_saved_at: '2026-12-26T05:00:00Z' }} onToggleSaved={onToggle} />);
    fireEvent.click(screen.getByText('Tersimpan ✓'));
    expect(onToggle).toHaveBeenLastCalledWith('a-1', false);
  });
});
