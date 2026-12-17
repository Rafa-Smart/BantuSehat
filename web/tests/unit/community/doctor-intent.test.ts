// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { isPathAllowedForRole } from '@/domain/community/member-roles';
import {
  DOCTOR_APPLY_PATH,
  resolveEffectiveRole,
  resolveLoginLandingPath,
  resolveLoginRedirect,
} from '@/domain/community/doctor-intent';
import {
  clearDoctorIntent,
  readDoctorIntent,
  writeDoctorIntent,
} from '@/data/community/api/members';

describe('resolveEffectiveRole', () => {
  it('memperlakukan pasien yang memilih dokter sebagai calon dokter', () => {
    expect(resolveEffectiveRole('patient', true)).toBe('doctor_applicant');
  });

  it('membiarkan pasien tanpa niat dokter tetap pasien', () => {
    expect(resolveEffectiveRole('patient', false)).toBe('patient');
  });

  it('tidak mengubah peran yang sudah ditetapkan server', () => {
    expect(resolveEffectiveRole('doctor', true)).toBe('doctor');
    expect(resolveEffectiveRole('doctor_applicant', true)).toBe('doctor_applicant');
    expect(resolveEffectiveRole('admin', true)).toBe('admin');
    expect(resolveEffectiveRole(null, true)).toBeNull();
  });

  it('menutup rute pasien bagi calon dokter agar navigasinya konsisten', () => {
    const role = resolveEffectiveRole('patient', true);
    expect(isPathAllowedForRole(role, '/app')).toBe(false);
    expect(isPathAllowedForRole(role, '/app/dokter')).toBe(true);
    expect(isPathAllowedForRole(role, '/app/chats')).toBe(true);
  });
});

describe('resolveLoginLandingPath', () => {
  it('mengarahkan pasien yang memilih dokter ke formulir pengajuan', () => {
    expect(resolveLoginLandingPath('patient', true)).toBe(DOCTOR_APPLY_PATH);
  });

  it('mengikuti peran server bila bukan pasien', () => {
    expect(resolveLoginLandingPath('doctor', false)).toBe('/app/dokter');
    expect(resolveLoginLandingPath('doctor_applicant', true)).toBe('/app/dokter');
    expect(resolveLoginLandingPath('admin', true)).toBe('/app/admin');
    expect(resolveLoginLandingPath('patient', false)).toBe('/app');
  });
});

describe('resolveLoginRedirect', () => {
  it('memakai formulir pengajuan dokter hanya untuk tujuan bawaan /app', () => {
    expect(resolveLoginRedirect('/app', 'doctor')).toBe(DOCTOR_APPLY_PATH);
    expect(resolveLoginRedirect('/app', 'patient')).toBe('/app');
    expect(resolveLoginRedirect('/app/konsultasi', 'doctor')).toBe('/app/konsultasi');
  });
});

describe('niat dokter tersimpan per tab', () => {
  beforeEach(() => window.sessionStorage.clear());

  it('menyimpan, membaca, dan menghapus niat', () => {
    expect(readDoctorIntent()).toBe(false);
    writeDoctorIntent();
    expect(readDoctorIntent()).toBe(true);
    clearDoctorIntent();
    expect(readDoctorIntent()).toBe(false);
  });
});
