import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { parseSoapPreviewResponse } from '@/domain/soap/soap-preview-parser';
import { SoapTabBar } from '@/presentation/soap/soap-create-panel';
import { SoapEditableSections } from '@/presentation/soap/soap-editable-sections';
import { SoapRecordContent } from '@/presentation/soap/soap-screen-sections';

function apiRecord(overrides: { subjective?: object; objective?: object; edited?: string[] } = {}) {
  return {
    record_id: 'rec-1', record_number: 'RM-1', patient_name: 'Budi', patient_nik_masked: 'x',
    created_at: '2026-12-01T10:00:00Z', integrity_hash_sha256: 'c'.repeat(64),
    verification_url: 'https://example.test/v', legal_disclaimer: 'd',
    subjective: { chief_complaint: 'Pusing', history_of_present_illness: 'Sejak kemarin', ...overrides.subjective },
    objective: { vital_signs: {}, lab_findings: [], skin_findings: null, wound_findings: null, ...overrides.objective },
    assessment: { primary_diagnosis: {}, clinical_summary: 'Perlu dinilai dokter.' },
    plan: { first_aid_and_care: ['Istirahat'], doctor_instructions: '' },
    edited_sections: overrides.edited ?? [],
  };
}

describe('Catatan SOAP: tab, Tanya-Jawab, pemeriksaan terstruktur, edit', () => {
  it('parser membaca asal catatan, tanya-jawab, dan pemeriksaan terstruktur', () => {
    const record = parseSoapPreviewResponse(apiRecord({
      subjective: { source_kind: 'interview', qa: [{ question: 'Demam?', answer: 'Ya' }, { question: '', answer: 'x' }] },
      objective: { omitted_reason: 'Tidak ada hasil pemeriksaan.', structured: [{ title: 'Tensi', status: 'normal', lines: ['120/80'], metrics: [{ label: 'Sistolik', value: '120' }] }] },
      edited: ['subjective'],
    }));
    expect(record.subjective.sourceKind).toBe('interview');
    expect(record.subjective.qa).toEqual([{ question: 'Demam?', answer: 'Ya' }]);
    expect(record.objective.structured?.[0]).toMatchObject({ title: 'Tensi', status: 'normal', lines: ['120/80'] });
    expect(record.editedSections).toEqual(['subjective']);
  });

  it('catatan lama tanpa kolom baru tetap terbaca', () => {
    const record = parseSoapPreviewResponse(apiRecord());
    expect(record.subjective.qa).toEqual([]);
    expect(record.objective.structured).toEqual([]);
    expect(record.subjective.complaintPending).toBe(false);
  });

  it('bilah tab menampilkan Terbaru, Grup, dan tombol catatan baru', () => {
    const html = renderToString(<SoapTabBar tab="latest" groupCount={3} createOpen={false} onSelect={() => {}} onToggleCreate={() => {}} />);
    expect(html).toContain('Terbaru');
    expect(html).toContain('Grup (3)');
    expect(html).toContain('Catatan baru');
    expect(html).toContain('aria-selected="true"');
  });

  it('wawancara AI: tanya-jawab tampil lengkap dan pemeriksaan dijelaskan kosong', () => {
    const record = parseSoapPreviewResponse(apiRecord({
      subjective: { source_kind: 'interview', qa: [{ question: 'Sudah berapa hari demam?', answer: 'Tiga hari' }] },
      objective: { omitted_reason: 'Tidak ada hasil pemeriksaan: catatan ini berasal dari wawancara AI.' },
    }));
    const html = renderToString(<SoapEditableSections record={record} onUpdated={() => {}} />);
    expect(html).toContain('Dari wawancara AI');
    expect(html).toContain('Sudah berapa hari demam?');
    expect(html).toContain('Tiga hari');
    expect(html).toContain('catatan ini berasal dari wawancara AI');
  });

  it('deteksi dini: hasil pemeriksaan terstruktur tampil dan keluhan ditandai belum diisi', () => {
    const record = parseSoapPreviewResponse(apiRecord({
      subjective: { source_kind: 'detection', chief_complaint: '', complaint_pending: true },
      objective: { structured: [{ title: 'Detak Jantung', status: 'perhatian', lines: ['88 bpm'], metrics: [{ label: 'Bpm', value: '88' }] }] },
    }));
    const html = renderToString(<SoapEditableSections record={record} onUpdated={() => {}} />);
    expect(html).toContain('Detak Jantung');
    expect(html).toContain('Perlu perhatian');
    expect(html).toContain('Keluhan belum diisi');
    expect(html).toContain('Ubah bagian Keluhan');
    expect(html).toContain('Buat kesimpulan ulang');
  });

  it('bagian yang pernah diedit diberi lencana; tanpa callback tampilan lama dipakai', () => {
    const record = parseSoapPreviewResponse(apiRecord({ edited: ['assessment'] }));
    expect(renderToString(<SoapEditableSections record={record} onUpdated={() => {}} />)).toContain('Sudah diedit');
    const legacy = renderToString(<SoapRecordContent record={record} onExport={() => {}} isExporting={false} />);
    expect(legacy).not.toContain('Ubah bagian');
  });
});
