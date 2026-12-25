import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { ReminderScreen } from '@/presentation/reminders/reminder-screen';
import { computeAdherenceAnalytics } from '@/domain/services/adherence-analytics';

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

  it('does not call an empty history perfect adherence', () => {
    const analytics = computeAdherenceAnalytics({ reminders: [], logs: [] });
    expect(analytics.adherenceRate).toBe(0);
    expect(analytics.grade).toBe('noData');
  });
});
