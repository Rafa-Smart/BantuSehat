import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { resolveRoleLandingPath } from '@/data/community/community-api';
import { DoctorDashboard } from '@/presentation/community/doctor-dashboard';
import { AdminDashboard } from '@/presentation/community/admin-dashboard';

describe('Doctor, Admin & Role Auth Helpers (Web)', () => {
  it('resolves role landing path cleanly for all roles', () => {
    expect(resolveRoleLandingPath('admin')).toBe('/app/admin');
    expect(resolveRoleLandingPath('doctor')).toBe('/app/dokter');
    expect(resolveRoleLandingPath('doctor_applicant')).toBe('/app/dokter');
    expect(resolveRoleLandingPath('patient')).toBe('/app');
    expect(resolveRoleLandingPath(null)).toBe('/app');
    expect(resolveRoleLandingPath(undefined)).toBe('/app');
  });

  it('renders DoctorDashboard loading state cleanly on SSR', () => {
    const html = renderToString(<DoctorDashboard />);
    expect(html).toContain('Memuat dashboard dokter');
  });

  it('renders AdminDashboard loading state cleanly on SSR', () => {
    const html = renderToString(<AdminDashboard />);
    expect(html).toContain('Memeriksa otorisasi admin');
  });
});
