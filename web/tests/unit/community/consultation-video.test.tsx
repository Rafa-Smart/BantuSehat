import { describe, expect, it } from 'vitest';
import {
  formatAppointmentStatus,
  formatCountdown,
  getAppointmentTimeState,
} from '@/data/community/community-api';
import { noShowDeadlineMs } from '@/domain/community/video-call-view';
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

  it('merender skeleton ruang video selama detail janji dimuat', () => {
    const res = render(<VideoCallScreen appointmentId="appt-123" />);
    expect(res.hasText('Ruang konsultasi video')).toBe(true);
    expect(res.html).toContain('aria-label="Memuat detail janji"');
    expect(res.hasText('Masuk konsultasi')).toBe(true);
  });
});

describe('noShowDeadlineMs', () => {
  const startsAt = new Date(2026, 11, 14, 10, 0).getTime();
  const minutes = (value: number) => value * 60_000;

  it('waits 5 minutes after the scheduled start when joining early', () => {
    expect(noShowDeadlineMs(startsAt, startsAt - minutes(5))).toBe(startsAt + minutes(5));
  });

  it('waits 5 minutes after joining when joining after the scheduled start', () => {
    expect(noShowDeadlineMs(startsAt, startsAt + minutes(7))).toBe(startsAt + minutes(12));
  });
});
