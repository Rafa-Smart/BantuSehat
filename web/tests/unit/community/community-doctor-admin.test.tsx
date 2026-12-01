import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import {
  isPathAllowedForRole,
  resolveRoleLandingPath,
} from '@/data/community/community-api';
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

  it('enforces strict POV route isolation for doctor, admin, and patient', () => {
    // Doctor cannot access patient or admin pages
    expect(isPathAllowedForRole('doctor', '/app')).toBe(false);
    expect(isPathAllowedForRole('doctor', '/app/chat')).toBe(false);
    expect(isPathAllowedForRole('doctor', '/app/pindai')).toBe(false);
    expect(isPathAllowedForRole('doctor', '/app/skrining')).toBe(false);
    expect(isPathAllowedForRole('doctor', '/app/admin')).toBe(false);
    expect(isPathAllowedForRole('doctor', '/app/dokter')).toBe(true);
    expect(isPathAllowedForRole('doctor', '/app/chats')).toBe(true);
    expect(isPathAllowedForRole('doctor', '/app/konsultasi/abc')).toBe(true);
    expect(isPathAllowedForRole('doctor', '/komunitas')).toBe(true);
    expect(isPathAllowedForRole('doctor', '/app/pengaturan')).toBe(true);

    // Admin cannot access patient or doctor pages
    expect(isPathAllowedForRole('admin', '/app')).toBe(false);
    expect(isPathAllowedForRole('admin', '/app/chat')).toBe(false);
    expect(isPathAllowedForRole('admin', '/app/chats')).toBe(false);
    expect(isPathAllowedForRole('admin', '/app/dokter')).toBe(false);
    expect(isPathAllowedForRole('admin', '/app/konsultasi/abc')).toBe(false);
    expect(isPathAllowedForRole('admin', '/app/admin')).toBe(true);
    expect(isPathAllowedForRole('admin', '/komunitas')).toBe(true);
    expect(isPathAllowedForRole('admin', '/app/pengaturan')).toBe(true);

    // Patient cannot access admin pages
    expect(isPathAllowedForRole('patient', '/app/admin')).toBe(false);
    expect(isPathAllowedForRole('patient', '/app')).toBe(true);
    expect(isPathAllowedForRole('patient', '/app/chat')).toBe(true);
    expect(isPathAllowedForRole('patient', '/app/chats')).toBe(true);
    expect(isPathAllowedForRole('patient', '/komunitas')).toBe(true);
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
