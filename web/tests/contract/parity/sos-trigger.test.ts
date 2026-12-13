import { afterEach, describe, expect, it, vi } from 'vitest';
import { triggerSosAlert } from '@/data/sos/sos-client';
import { loadParityCases } from './parity-fixtures';

afterEach(() => vi.unstubAllGlobals());

describe('parity: sos_trigger (body permintaan triggerSosAlert)', () => {
  for (const c of loadParityCases('sos_trigger')) {
    it(`${c.file}: ${c.description}`, async () => {
      const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }));
      vi.stubGlobal('fetch', fetchMock);
      const i = c.input as Record<string, unknown>;
      // Web memakai JSON.stringify: kunci undefined hilang, seperti Android yang tidak mengirim kunci null.
      await triggerSosAlert({
        trigger_source: i.trigger_source as 'manual_sos',
        custom_message: (i.custom_message as string | null) ?? undefined,
        ...(i.latitude == null ? {} : { latitude: i.latitude as number }),
        ...(i.longitude == null ? {} : { longitude: i.longitude as number }),
        ...(i.accuracy_meters == null ? {} : { accuracy_meters: i.accuracy_meters as number }),
      });
      const sent = JSON.parse(String((fetchMock.mock.calls[0]?.[1] as RequestInit).body));
      expect(sent).toEqual(c.expected);
    });
  }
});
