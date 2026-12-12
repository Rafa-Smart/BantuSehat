import { describe, expect, it } from 'vitest';
import { parseSoapPreviewResponse } from '@/domain/soap/soap-preview-parser';

const base = {
  record_id: 'r1',
  record_number: 'RM-1',
  created_at: '2026-12-10T08:00:00Z',
  integrity_hash_sha256: 'a'.repeat(64),
  legal_disclaimer: 'Bukan RME resmi.',
  subjective: { chief_complaint: 'x', history_of_present_illness: 'y' },
  objective: {},
  assessment: {},
  plan: {},
};

describe('SOAP entry summary and basis parsing', () => {
  it('keeps plain summary and basis when present and drops malformed basis rows', () => {
    const rec = parseSoapPreviewResponse({
      ...base,
      entries: [{
        entry_id: 'e1', created_at: '2026-12-10', plain_summary: 'Rangkuman',
        basis: [
          { label: 'Wawancara AI', title: 'Skrining', reason: 'Dimasukkan karena ...', taken: ['a'], affects: ['Keluhan (S)'], limits: [] },
          { label: '', reason: '' },
        ],
      }],
    });
    expect(rec.entries?.[0]?.plainSummary).toBe('Rangkuman');
    expect(rec.entries?.[0]?.basis).toHaveLength(1);
    expect(rec.entries?.[0]?.basis?.[0]?.label).toBe('Wawancara AI');
  });

  it('leaves both undefined for older entries instead of inventing content', () => {
    const rec = parseSoapPreviewResponse({ ...base, entries: [{ entry_id: 'e1', created_at: '2026-12-10' }] });
    expect(rec.entries?.[0]?.plainSummary).toBeUndefined();
    expect(rec.entries?.[0]?.basis).toBeUndefined();
  });
});
