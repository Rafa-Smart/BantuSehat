import { afterEach, describe, expect, it, vi } from 'vitest';
import { DefaultScannerClient } from '@/data/scanner/scanner-client';
import { DefaultScreeningClient } from '@/data/screening/screening-client';
import { syncRemindersWithCloud } from '@/data/reminders/reminder-cloud-sync';

afterEach(() => vi.unstubAllGlobals());

describe('failure-path contracts', () => {
  it('migrates legacy reminder and log IDs while keeping their relationship', async () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => { store.set(key, value); },
      removeItem: (key: string) => { store.delete(key); },
    };
    vi.stubGlobal('localStorage', storage);
    vi.stubGlobal('navigator', { onLine: true });
    store.set('healty_reminders_v1', JSON.stringify([{
      id: 'rem-123', title: 'Obat', type: 'medication', times: ['08:00'],
      startDate: '2026-11-29', enabled: true, createdAtIso: '2026-11-29T00:00:00Z',
    }]));
    store.set('healty_adherence_logs_v1', JSON.stringify([{
      id: 'log-123', reminderId: 'rem-123', reminderTitle: 'Obat',
      actionDateIso: '2026-11-29', actionTime: '08:00', status: 'taken',
    }]));
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ active_reminders: [] }), {
      headers: { 'content-type': 'application/json' },
    }));
    vi.stubGlobal('fetch', fetchMock);
    await syncRemindersWithCloud();
    const sent = JSON.parse(fetchMock.mock.calls[0]?.[1]?.body as string);
    const reminderId = sent.reminders[0].id;
    expect(reminderId).toMatch(/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i);
    expect(sent.adherence_logs[0].id).toMatch(/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i);
    expect(sent.adherence_logs[0].reminder_id).toBe(reminderId);
    expect(JSON.parse(store.get('healty_adherence_logs_v1') ?? '[]')[0].reminderId).toBe(reminderId);
  });

  it('sends the CSRF header for reminder sync', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ detail: 'Denied' }), {
      status: 403,
      headers: { 'content-type': 'application/json' },
    }));
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('navigator', { onLine: true });
    await syncRemindersWithCloud();
    expect(fetchMock).toHaveBeenCalledWith('/api/healty/reminders/sync', expect.objectContaining({
      headers: expect.objectContaining({ 'x-healty-csrf': '1' }),
    }));
  });

  it('sends patient notes using the backend form field', async () => {
    const fetchMock = vi.fn().mockImplementation(async () => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const file = new File(['image'], 'sample.jpg', { type: 'image/jpeg' });
    const client = new DefaultScannerClient();
    await client.uploadSkinLesion(file, 'Perubahan warna');
    await client.uploadWoundImage(file, 'Luka sejak kemarin');
    const skinForm = fetchMock.mock.calls[0]?.[1]?.body as FormData | undefined;
    const woundForm = fetchMock.mock.calls[1]?.[1]?.body as FormData | undefined;
    expect(skinForm?.get('patient_notes')).toBe('Perubahan warna');
    expect(woundForm?.get('patient_notes')).toBe('Luka sejak kemarin');
  });

  it('shows the backend screening validation message from an object detail', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      detail: { message: 'Pertanyaan wajib belum dijawab.', missing_question_ids: ['q1'] },
    }), { status: 422, headers: { 'content-type': 'application/json' } })));
    await expect(new DefaultScreeningClient().evaluate('diabetes', {}))
      .rejects.toThrow('Pertanyaan wajib belum dijawab.');
  });
});
