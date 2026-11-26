import { describe, expect, it } from 'vitest';
import type { DashboardSummary } from '@/domain/entities/home-dashboard';
import { HomeDashboard } from '@/presentation/home/home-dashboard';
import { render } from '../helpers/render';

const MOCK_SUMMARY: DashboardSummary = {
  greeting: 'Selamat pagi, Pasien BantuSehat',
  nextReminder: {
    id: 'rem-1',
    medicineName: 'Amoxicillin 500mg',
    dosage: '1 tablet sesudah makan',
    scheduleTime: '12:00',
    type: 'medicine',
    scheduledDateTimeIso: '2026-11-22T12:00:00Z',
  },
  activeRemindersCount: 1,
  streak: {
    currentStreakDays: 3,
    longestStreakDays: 5,
    totalTaken: 3,
    totalScheduled: 3,
    adherencePercentage: 100,
    last7Days: [
      { dateIso: '2026-11-16', dayLabel: 'Sen', status: 'taken' },
      { dateIso: '2026-11-17', dayLabel: 'Sel', status: 'taken' },
      { dateIso: '2026-11-18', dayLabel: 'Rab', status: 'taken' },
      { dateIso: '2026-11-19', dayLabel: 'Kam', status: 'none' },
      { dateIso: '2026-11-20', dayLabel: 'Jum', status: 'none' },
      { dateIso: '2026-11-21', dayLabel: 'Sab', status: 'none' },
      { dateIso: '2026-11-22', dayLabel: 'Min', status: 'none' },
    ],
  },
  lastSoapRecordDate: null,
};

describe('HomeDashboard Component', () => {
  it('renders all 1:1 mobile cards and sections', () => {
    const res = render(<HomeDashboard initialSummary={MOCK_SUMMARY} />);

    // 1. Eyebrow badge
    expect(res.hasText('RUANG KESEHATAN ANDA')).toBe(true);

    // 2. Header & Subtitle
    expect(res.hasText('Apa yang Anda')).toBe(true);
    expect(res.hasText('butuhkan hari ini?')).toBe(true);
    expect(
      res.hasText('Mulai dari keluhan, hasil lab, atau layanan kesehatan di sekitar Anda.'),
    ).toBe(true);

    // 3. Chat Hero Card
    expect(res.hasText('Mulai dari yang Anda rasakan')).toBe(true);
    expect(
      res.hasText('Ceritakan keluhan dan dapatkan panduan awal yang mudah dipahami.'),
    ).toBe(true);
    expect(res.hasText('Buka konsultasi')).toBe(true);
    expect(res.html).toContain('href="/app/chat"');
    expect(res.html).toContain('/mascot/animated/chat.svg');

    // 4. Emergency SOS Card
    expect(res.hasText('Bantuan darurat & profil ICE')).toBe(true);
    expect(res.hasText('Ambulans 119 dan kontak darurat')).toBe(true);
    expect(res.html).toContain('href="/sos"');

    // 5. Examination Section
    expect(res.hasText('Pemeriksaan')).toBe(true);
    expect(res.hasText('Hasil lab')).toBe(true);
    expect(res.hasText('Kulit')).toBe(true);
    expect(res.hasText('Luka')).toBe(true);

    // 6. Radar Card
    expect(res.hasText('Cari layanan kesehatan')).toBe(true);
    expect(res.hasText('Fasilitas dan obat di sekitar Anda')).toBe(true);
    expect(res.html).toContain('href="/app/radar"');

    // 7. Reminder Card
    expect(res.hasText('Jadwal Perawatan & Obat')).toBe(true);
    expect(res.hasText('1 Terjadwal')).toBe(true);

    // 8. Medical Records Card (SOAP)
    expect(res.hasText('Catatan kesehatan')).toBe(true);
    expect(res.hasText('Tinjau ringkasan dan dokumen SOAP')).toBe(true);
    expect(res.html).toContain('href="/app/catatan"');

    // 9. Disclaimer Footer
    expect(
      res.hasText(
        'Informasi BantuSehat tidak menggantikan pemeriksaan tenaga medis. Jika keadaan darurat, hubungi 119.',
      ),
    ).toBe(true);
  });
});
