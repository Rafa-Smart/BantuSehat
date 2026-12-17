import { describe, expect, it, vi } from 'vitest';
import { DoctorApplyForm } from '@/presentation/community/doctor-apply-form';
import type { DoctorDashboardState } from '@/presentation/community/use-doctor-dashboard';
import { render } from '../helpers/render';

function dashFor(role: 'patient' | 'doctor_applicant'): DoctorDashboardState {
  return {
    me: { role },
    busy: false,
    reapplying: false,
    setReapplying: vi.fn(),
    specialty: '',
    setSpecialty: vi.fn(),
    license: '',
    setLicense: vi.fn(),
    setProof: vi.fn(),
    apply: vi.fn(),
  } as unknown as DoctorDashboardState;
}

describe('DoctorApplyForm', () => {
  it('menawarkan jalan kembali ke beranda pasien bagi akun yang belum mengajukan', () => {
    const res = render(<DoctorApplyForm dash={dashFor('patient')} />);

    expect(res.hasText('Saya bukan dokter, kembali ke beranda pasien')).toBe(true);
  });

  it('tidak menawarkan kembali ke pasien saat pengajuan ulang akun calon dokter', () => {
    const res = render(<DoctorApplyForm dash={dashFor('doctor_applicant')} />);

    expect(res.hasText('Saya bukan dokter, kembali ke beranda pasien')).toBe(false);
  });
});
