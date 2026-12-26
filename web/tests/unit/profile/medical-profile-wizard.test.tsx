// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MedicalProfileData } from '@/composition/profile';
import { MedicalProfileForm } from '@/presentation/profile/medical-profile-form';

const updateMedicalProfile = vi.fn(async (payload: unknown) => payload);

vi.mock('@/composition/profile', () => ({
  updateMedicalProfile: (payload: unknown) => updateMedicalProfile(payload),
}));
vi.mock('@/presentation/sos/emergency-contacts-manager', () => ({
  EmergencyContactsManager: () => <div>kontak darurat</div>,
}));
vi.mock('@/presentation/profile/medical-tag-selector', () => ({
  MedicalTagSelector: ({ label }: { label: string }) => <div>{label}</div>,
}));

afterEach(() => {
  cleanup();
  updateMedicalProfile.mockClear();
});

const initial = {
  full_name: 'Budi',
  allergies: ['Udang'],
  chronic_conditions: [],
  regular_medications: [],
} as unknown as MedicalProfileData;

describe('MedicalProfileForm (wizard Pengaturan)', () => {
  it('berpindah langkah dan baru menyimpan di langkah terakhir dengan data yang sama', async () => {
    render(<MedicalProfileForm initial={initial} />);
    expect(screen.getByText('Identitas dasar')).toBeTruthy();
    expect(screen.queryByText('Simpan Profil Medis')).toBeNull();

    for (let i = 0; i < 4; i += 1) fireEvent.click(screen.getByText('Lanjut →'));
    expect(screen.getByText('Obat yang rutin dikonsumsi')).toBeTruthy();

    fireEvent.click(screen.getByText('Simpan Profil Medis'));
    await waitFor(() => expect(updateMedicalProfile).toHaveBeenCalledTimes(1));
    expect(updateMedicalProfile.mock.calls[0]?.[0]).toMatchObject({
      full_name: 'Budi',
      allergies: ['Udang'],
    });
  });
});
