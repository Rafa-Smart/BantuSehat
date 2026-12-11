import { describe, expect, it } from 'vitest';
import {
  parseSoapEvidencePreviewResponse,
  parseSoapPreviewResponse,
} from '@/data/soap/soap-mappers';
import type { SoapSourcesPayload } from '@/domain/entities/soap';
import { loadParityCases } from './parity-fixtures';

function capture(fn: () => unknown): unknown {
  try {
    return JSON.parse(JSON.stringify(fn()));
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) };
  }
}

// Salinan logika `handleSave` di save-to-soap-dialog.tsx (inline di komponen,
// tidak diekspor): bentuk body yang dikirim ke POST /soap/save.
function buildSaveBody(input: {
  mode: 'new' | 'append';
  target_record_id?: string;
  sources: SoapSourcesPayload;
  manual_note: string;
}) {
  return {
    mode: input.mode,
    target_record_id: input.mode === 'append' ? input.target_record_id : undefined,
    sources: { ...input.sources, manual_note: input.manual_note.trim() || undefined },
  };
}

describe('parity: soap_evidence', () => {
  for (const c of loadParityCases('soap_evidence')) {
    it(`${c.file}: ${c.description}`, () => {
      expect(capture(() => parseSoapEvidencePreviewResponse(c.input))).toEqual(c.expected);
    });
  }
});

describe('parity: soap_save_request', () => {
  for (const c of loadParityCases('soap_save_request')) {
    it(`${c.file}: ${c.description}`, () => {
      expect(capture(() => buildSaveBody(c.input))).toEqual(c.expected);
    });
  }
});

describe('parity: soap_save_result', () => {
  for (const c of loadParityCases('soap_save_result')) {
    it(`${c.file}: ${c.description}`, () => {
      expect(
        capture(() => {
          const r = parseSoapPreviewResponse(c.input);
          return { recordId: r.recordId, recordNumber: r.recordNumber, version: r.version, aiStatus: r.aiStatus };
        }),
      ).toEqual(c.expected);
    });
  }
});
