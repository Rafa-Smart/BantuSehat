import { describe, expect, it } from 'vitest';
import { plainSummaryFor } from '@/domain/services/early-detection/measurement-plain-summary';

const row = (instrument_id: string, result: Record<string, unknown>, quality_status = 'manual') => ({
  instrument_id,
  quality_status,
  result,
});

describe('plainSummaryFor (Deteksi Dini)', () => {
  it('menulis tekanan darah sebagai nilai dan arti', () => {
    const s = plainSummaryFor(row('blood_pressure_log', { systolic_mmhg: 118, diastolic_mmhg: 78 }));
    expect(s.headline).toBe('Tekanan darah 118/78 mmHg');
    expect(s.meaning.length).toBeGreaterThan(0);
  });

  it('krisis tekanan darah mengarahkan ke layanan darurat', () => {
    const s = plainSummaryFor(row('blood_pressure_log', { systolic_mmhg: 190, diastolic_mmhg: 125 }));
    expect(s.nextStep).toContain('darurat');
  });

  it('HbA1c memakai satuan persen', () => {
    const s = plainSummaryFor(row('glucose_log', { context: 'hba1c', hba1c_pct: 6.8 }));
    expect(s.headline).toBe('HbA1c 6.8%');
    expect(s.meaning).toContain('Diabetes');
  });

  it('IMT diterjemahkan ke kategori berat badan', () => {
    const s = plainSummaryFor(row('anthropometry', { bmi: 27.4, category: 'overweight' }));
    expect(s.headline).toBe('Indeks berat badan (IMT) 27.4');
    expect(s.meaning).toBe('Berat badan berlebih');
  });

  it('instrumen lain dan data tidak lengkap memakai ringkasan umum', () => {
    expect(plainSummaryFor(row('color_vision', { score: 3 }, 'indicative')).meaning).toContain('bukan diagnosis');
    expect(plainSummaryFor(row('blood_pressure_log', { systolic_mmhg: 'x' })).headline).toBe(
      'Hasil pengukuran mandiri',
    );
  });
});
