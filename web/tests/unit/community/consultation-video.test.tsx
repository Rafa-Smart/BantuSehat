import { describe, expect, it } from 'vitest';
import {
  formatAppointmentStatus,
  formatCountdown,
  getAppointmentTimeState,
} from '@/data/community/community-api';
import { PatientConsultationsScreen } from '@/presentation/community/patient-consultations-screen';
import { VideoCallScreen } from '@/presentation/community/video-call-screen';
import { render } from '../helpers/render';

describe('Konsultasi & Video Call', () => {
  it('memformat status janji ke Bahasa Indonesia dan menghitung state waktu', () => {
    expect(formatAppointmentStatus('requested')).toBe('Menunggu konfirmasi');
    expect(formatAppointmentStatus('confirmed')).toBe('Terkonfirmasi');
    expect(formatAppointmentStatus('completed')).toBe('Selesai');

    const base = Date.UTC(2026, 11, 1, 10, 0, 0);
    const start = new Date(base).toISOString();
    const end = new Date(base + 20 * 60 * 1000).toISOString();

    expect(getAppointmentTimeState(start, end, base - 10 * 60 * 1000).state).toBe('upcoming');
    expect(getAppointmentTimeState(start, end, base - 3 * 60 * 1000).state).toBe('ready');
    expect(getAppointmentTimeState(start, end, base + 5 * 60 * 1000).state).toBe('live');
    expect(getAppointmentTimeState(start, end, base + 25 * 60 * 1000).state).toBe('ended');
    expect(formatCountdown(95_000)).toBe('01:35');
  });

  it('merender halaman Konsultasi Saya untuk POV pasien', () => {
    const res = render(<PatientConsultationsScreen />);
    expect(res.hasText('Konsultasi Saya')).toBe(true);
    expect(res.hasText('Cari Dokter')).toBe(true);
    expect(res.hasText('Janji Aktif')).toBe(true);
  });

  it('merender pre-call lobby pada ruang video konsultasi', () => {
    const res = render(<VideoCallScreen appointmentId="appt-123" />);
    expect(res.hasText('Ruang video dokter')).toBe(true);
    expect(res.hasText('Pre-call Lobby')).toBe(true);
    expect(res.hasText('Masuk konsultasi')).toBe(true);
  });
});
