// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PatientDoctorFinder } from '@/presentation/community/patient-doctor-finder';

vi.mock('@/composition/community', () => ({
  communityRequest: vi.fn(async () => [
    { user_id: '1', display_name: 'Anggota 75d1d1ef', username: 'udin1', specialty: 'wertyui', role: 'doctor' },
    { user_id: '2', display_name: 'dr. Laras', username: 'dr_laras', specialty: 'Penyakit Dalam', role: 'doctor' },
  ]),
}));

afterEach(cleanup);

describe('PatientDoctorFinder', () => {
  it('menyaring langsung saat mengetik: username, nama, dan spesialisasi', async () => {
    render(<PatientDoctorFinder />);
    const box = await screen.findByRole('searchbox');
    await screen.findByText('dr. Laras');

    fireEvent.change(box, { target: { value: 'udin' } });
    expect(screen.queryByText('dr. Laras')).toBeNull();
    expect(screen.getByText('Anggota 75d1d1ef')).toBeTruthy();

    fireEvent.change(box, { target: { value: 'dalam' } });
    expect(screen.getByText('dr. Laras')).toBeTruthy();
    expect(screen.queryByText('Anggota 75d1d1ef')).toBeNull();
  });
});
