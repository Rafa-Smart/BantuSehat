import { describe, expect, it, vi } from 'vitest';
import {
  ScreeningRecordNotFoundCard,
  buildScanHandoffHref,
  screeningRecordToEvaluation,
} from '@/presentation/screening/screening-screen';
import type { ScreeningRecord } from '@/domain/entities/screening';
import { render } from '../helpers/render';

describe('Screening journey reopen & contextual handoff', () => {
  it('builds contextual /app/scan handoff URLs preserving tab, recordId, and journeyId', () => {
    const href = buildScanHandoffHref('lab', 'rec-diabetes-1', 'jrn-123');
    expect(href).toBe('/app/scan?tab=lab&from=screening&record=rec-diabetes-1&journey=jrn-123');

    const woundHref = buildScanHandoffHref('wound', undefined, 'jrn-456');
    expect(woundHref).toBe('/app/scan?tab=wound&from=screening&journey=jrn-456');
  });

  it('converts ScreeningRecord back into ScreeningEvaluation preserving recordId', () => {
    const record: ScreeningRecord = {
      id: 'rec-diabetes-1',
      userId: 'u1',
      moduleId: 'diabetes',
      moduleTitle: 'Deteksi Risiko Diabetes',
      category: 'chronic',
      riskLevel: 'high',
      score: 15,
      answers: { age: '45' },
      triggeredRules: [{ ruleId: 'r1', description: 'Gula tinggi', scoreImpact: 10 }],
      redFlags: [],
      handoffTriggers: ['lab'],
      title: 'Risiko Diabetes Tinggi',
      summary: 'Perlu pemeriksaan laboratorium.',
      nextSteps: ['Cek HbA1c'],
      disclaimer: 'Bukan diagnosis.',
      createdAt: '2026-11-25T10:00:00.000Z',
    };

    const evalObj = screeningRecordToEvaluation(record);
    expect(evalObj.recordId).toBe('rec-diabetes-1');
    expect(evalObj.moduleId).toBe('diabetes');
    expect(evalObj.riskLevel).toBe('high');
    expect(evalObj.handoffTriggers).toEqual(['lab']);
  });

  it('renders friendly recovery card when screening record is not found', () => {
    const res = render(
      <ScreeningRecordNotFoundCard
        onViewHistory={vi.fn()}
        onBackCatalog={vi.fn()}
      />,
    );

    expect(res.hasText('Rekaman skrining tidak ditemukan')).toBe(true);
    expect(res.hasText('Lihat Semua Riwayat')).toBe(true);
    expect(res.hasText('Pilih Modul Lain')).toBe(true);
  });
});
