import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkServerReadiness } from '@/data/home/health-client';

afterEach(() => vi.unstubAllGlobals());

describe('server readiness client', () => {
  it('reports the failed OCR check even when the backend responds with 503', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      status: 'not_ready', checks: { supabase: true, gemini: true, ocr: false },
    }), { status: 503, headers: { 'content-type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    expect(await checkServerReadiness()).toEqual({
      ready: false, checks: { supabase: true, gemini: true, ocr: false },
    });
    expect(fetchMock).toHaveBeenCalledWith('/api/healty/ready', expect.objectContaining({ cache: 'no-store' }));
  });
});
