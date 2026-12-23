// Kontrak paritas aturan SOAP murni (label, validasi, sumber, pilihan chat, kelompok hari).
// Web sumber kebenaran. Rekam ulang: RECORD_PARITY=1 npx vitest run tests/contract/parity/soap-rules.test.ts
// Flutter: mobile/test/parity/soap_rules_test.dart
import { describe, expect, it } from 'vitest';
import { groupSoapByDay } from '@/domain/soap/soap-day-groups';
import { normalizeSoapLabel, validateSoapGroupName, validateSoapRecordTitle } from '@/domain/soap/soap-group-rules';
import { soapSourceLabel } from '@/domain/soap/soap-timeline';
import { summarizeSkinFindings, summarizeWoundFindings } from '@/domain/soap/soap-findings';
import { toggleChatGroup, toggleChatRecord } from '@/domain/soap/soap-chat-selection';
import { loadParityCases } from './parity-fixtures';
import { recordParityCases } from './parity-recorder';

const RECORD = process.env.RECORD_PARITY === '1';
const ids = (n: number, p: string) => Array.from({ length: n }, (_, i) => `${p}${i + 1}`);

const LABEL_CASES = ['  Tekanan   Darah  ', '', '   ', 'a'.repeat(80), 'a'.repeat(81), ` ${'b'.repeat(120)} `, 'c'.repeat(121), 'Tab\tdan\nbaris'].map(
  (value) => ({ description: `label ${JSON.stringify(value.length > 20 ? `${value.slice(0, 12)}…(${value.length})` : value)}`, input: { value } }),
);

const SOURCE_CASES = ['consultation', 'screening', 'measurement', 'lab', 'skin', 'wound', 'manual_note', 'lainnya', ''].map((t) => ({
  description: `sumber ${JSON.stringify(t)}`,
  input: { source_type: t },
}));

const SELECTION_CASES = [
  { description: 'tambah grup', input: { kind: 'group', current: ['g1'], id: 'g2' } },
  { description: 'lepas grup', input: { kind: 'group', current: ['g1', 'g2'], id: 'g1' } },
  { description: 'grup penuh 10 tidak bertambah', input: { kind: 'group', current: ids(10, 'g'), id: 'g11' } },
  { description: 'rekam penuh 20 tidak bertambah', input: { kind: 'record', current: ids(20, 'r'), id: 'r21' } },
  { description: 'rekam penuh tetap bisa dilepas', input: { kind: 'record', current: ids(20, 'r'), id: 'r5' } },
];

const DAY_CASES = [
  {
    description: 'hari terbaru di atas, isi urut waktu, waktu tidak valid di bawah',
    input: {
      records: [
        { id: 'a', created_at: '2026-12-20T12:30:00Z' },
        { id: 'b', created_at: 'bukan-tanggal' },
        { id: 'c', created_at: '2026-12-22T12:00:00Z' },
        { id: 'd', created_at: '2026-12-20T12:00:00Z' },
      ],
    },
  },
  { description: 'kosong', input: { records: [] } },
];

const tryLines = (fn: () => string[]) => {
  try {
    return { lines: fn() };
  } catch (e) {
    return { error: (e as Error).message };
  }
};

const FINDING_CASES = [
  { description: 'kulit kosong', input: { kind: 'skin', value: null } },
  { description: 'kulit lengkap', input: { kind: 'skin', value: { predicted_class: ' Nevus ', risk_level: ' low ', confidence: 0.8, abcde_score: ' A0 B1 ' } } },
  { description: 'kulit tanpa ABCDE', input: { kind: 'skin', value: { predicted_class: 'Nevus', risk_level: 'low', confidence: 1 } } },
  { description: 'kulit kepercayaan tidak valid', input: { kind: 'skin', value: { predicted_class: 'Nevus', risk_level: 'low', confidence: 2 } } },
  { description: 'kulit bukan objek', input: { kind: 'skin', value: ['x'] } },
  { description: 'luka lengkap', input: { kind: 'wound', value: { wound_type: ' Luka bakar ', healing_phase: 'inflammatory', estimated_days: '10-21', infection_signs: false, tetanus_risk: true } } },
  { description: 'luka minimal', input: { kind: 'wound', value: { wound_type: 'Luka sayat' } } },
  { description: 'luka infeksi bukan boolean', input: { kind: 'wound', value: { wound_type: 'Luka', infection_signs: 'ya' } } },
  { description: 'luka tanpa jenis', input: { kind: 'wound', value: { wound_type: '' } } },
];

const FEATURES = {
  soap_findings: {
    fn: (i: { kind: string; value: unknown }) =>
      tryLines(() => (i.kind === 'skin' ? summarizeSkinFindings(i.value) : summarizeWoundFindings(i.value))),
    cases: FINDING_CASES,
  },
  soap_label_rules: {
    fn: (i: { value: string }) => ({
      normalized: normalizeSoapLabel(i.value),
      group_error: validateSoapGroupName(i.value),
      title_error: validateSoapRecordTitle(i.value),
    }),
    cases: LABEL_CASES,
  },
  soap_source_label: { fn: (i: { source_type: string }) => ({ label: soapSourceLabel(i.source_type) }), cases: SOURCE_CASES },
  soap_chat_selection: {
    fn: (i: { kind: string; current: string[]; id: string }) =>
      i.kind === 'group'
        ? { result: toggleChatGroup({ groupIds: i.current, recordIds: [] }, i.id).groupIds }
        : { result: toggleChatRecord({ groupIds: [], recordIds: i.current }, i.id).recordIds },
    cases: SELECTION_CASES,
  },
  soap_day_groups: {
    fn: (i: { records: { id: string; created_at: string }[] }) => ({
      groups: groupSoapByDay(i.records).map((g) => ({ day: g.dayKey || null, ids: g.items.map((r) => r.id) })),
    }),
    cases: DAY_CASES,
  },
};

describe('parity: soap rules', () => {
  for (const [feature, { fn, cases }] of Object.entries(FEATURES)) {
    if (RECORD) {
      it(`record ${feature}`, () => recordParityCases(feature, cases, fn as (input: unknown) => unknown));
      continue;
    }
    for (const c of loadParityCases(feature)) {
      it(`${feature}/${c.file}: ${c.description}`, () => {
        expect((fn as (input: unknown) => unknown)(c.input)).toEqual(c.expected);
      });
    }
  }
});
