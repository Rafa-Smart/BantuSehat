import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { ReminderScreen } from '@/presentation/reminders/reminder-screen';
import { computeAdherenceStats, type PatientAdherenceLog } from '@/domain/entities/reminder';

describe('ReminderScreen Component', () => {
  it('renders reminder screen header and action buttons', () => {
    const html = renderToString(<ReminderScreen />);
    expect(html).toContain('Pengingat &amp; Alarm Medis');
    expect(html).toContain('JADWAL TERAPI');
    expect(html).toContain('Tambah Pengingat');
    expect(html).toContain('Jadwal Pengingat');
    expect(html).toContain('Statistik Kepatuhan');
  });

  it('starts with an honest empty state instead of patient medication examples', () => {
    const html = renderToString(<ReminderScreen />);
    expect(html).toContain('Semua');
    expect(html).toContain('Obat');
    expect(html).toContain('Rawat Luka');
    expect(html).toContain('Belum ada pengingat pada kategori ini');
    expect(html).not.toContain('Paracetamol 500mg');
    expect(html).not.toContain('Perawatan Luka Lecet');
  });

  it('computes adherence stats correctly from logs', () => {
    const sampleLogs: PatientAdherenceLog[] = [
      {
        id: '1',
        reminderId: 'rem-1',
        reminderTitle: 'Amoxicillin',
        actionDateIso: new Date().toISOString().slice(0, 10),
        actionTime: '08:00',
        status: 'taken',
      },
      {
        id: '2',
        reminderId: 'rem-1',
        reminderTitle: 'Amoxicillin',
        actionDateIso: new Date().toISOString().slice(0, 10),
        actionTime: '14:00',
        status: 'missed',
      },
    ];

    const stats = computeAdherenceStats(sampleLogs);
    expect(stats.totalLogs).toBe(2);
    expect(stats.takenCount).toBe(1);
    expect(stats.missedCount).toBe(1);
    expect(stats.percentage).toBe(50);
  });

  it('does not call an empty history perfect adherence', () => {
    expect(computeAdherenceStats([]).percentage).toBe(0);
  });
});
