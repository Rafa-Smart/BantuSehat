import { describe, expect, it } from 'vitest';
import { plainSummaryFor } from '@/domain/services/early-detection/measurement-plain-summary';

describe('plainSummaryFor memakai penafsiran backend', () => {
  it('mengutamakan arti dari backend untuk alat apa pun', () => {
    const s = plainSummaryFor({
      instrument_id: 'heart_rate_ppg', quality_status: 'good', result: { bpm: 112 },
      interpretation: { result: 'Detak jantung 112 kali per menit.', meaning: 'Di atas rentang istirahat normal.', next_step: 'Ukur ulang saat tenang.' },
    });
    expect(s).toEqual({ headline: 'Detak jantung 112 kali per menit.', meaning: 'Di atas rentang istirahat normal.', nextStep: 'Ukur ulang saat tenang.' });
  });

  it('tanpa interpretasi tetap memakai aturan lokal', () => {
    const s = plainSummaryFor({ instrument_id: 'blood_pressure_log', quality_status: 'good', result: { systolic_mmhg: 120, diastolic_mmhg: 80 } });
    expect(s.headline).toContain('120/80');
  });
});
