import { describe, expect, it } from 'vitest';
import type { SoapHistorySummary } from '@/domain/entities/soap';
import { findSameDayRecord, soapSourceLabel } from '@/domain/soap/soap-timeline';

const NOW = new Date(2026, 11, 17, 18, 0, 0);

function record(recordId: string, createdAt: Date): SoapHistorySummary {
  return { recordId, recordNumber: recordId, createdAt: createdAt.toISOString(), chiefComplaint: '' } as SoapHistorySummary;
}

describe('findSameDayRecord', () => {
  it('returns the record created earlier the same local day', () => {
    const today = record('today', new Date(2026, 11, 17, 8, 30));
    const yesterday = record('yesterday', new Date(2026, 11, 16, 20, 0));
    expect(findSameDayRecord([yesterday, today], NOW)?.recordId).toBe('today');
  });

  it('returns undefined when no record exists for today, so a new record is created', () => {
    const yesterday = record('yesterday', new Date(2026, 11, 16, 20, 0));
    expect(findSameDayRecord([yesterday], NOW)).toBeUndefined();
  });
});

describe('soapSourceLabel', () => {
  it('maps backend source types to plain labels', () => {
    expect(soapSourceLabel('screening')).toBe('Wawancara skrining');
    expect(soapSourceLabel('measurement')).toBe('Deteksi dini');
    expect(soapSourceLabel('lab')).toBe('Scan lab');
  });

  it('falls back to a generic label for unknown types', () => {
    expect(soapSourceLabel('something_new')).toBe('Data klinis lain');
  });
});
