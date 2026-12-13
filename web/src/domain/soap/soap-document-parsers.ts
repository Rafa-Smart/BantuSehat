import type { EvidenceItem, ExportedDocument, SoapEvidencePreview } from '@/domain/entities/soap';
import { stringifyFindings } from './soap-field-parsers';

export function parseSoapEvidencePreviewResponse(raw: unknown): SoapEvidencePreview {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Respons pratinjau data klinis tidak valid.');
  }
  const data = raw as Record<string, unknown>;
  const rawProfile = (data.profile ?? {}) as Record<string, unknown>;
  const rawItems = Array.isArray(data.items) ? data.items : [];
  const items: EvidenceItem[] = rawItems
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      sourceType: String(item.source_type ?? ''),
      sourceId: String(item.source_id ?? ''),
      capturedAt: String(item.captured_at ?? ''),
      title: String(item.title ?? ''),
      facts: (item.facts && typeof item.facts === 'object' ? item.facts : {}) as Record<string, unknown>,
      quality: item.quality === 'partial' ? 'partial' : 'complete',
      missing: stringifyFindings(item.missing),
    }));

  return {
    profile: {
      age: typeof rawProfile.age === 'number' ? rawProfile.age : null,
      gender: typeof rawProfile.gender === 'string' ? rawProfile.gender : null,
      allergies: stringifyFindings(rawProfile.allergies),
      chronic_conditions: stringifyFindings(rawProfile.chronic_conditions),
      regular_medications: stringifyFindings(rawProfile.regular_medications),
    },
    items,
    completeness: stringifyFindings(data.completeness),
  };
}

export function parseSoapExportResponse(raw: unknown, expectedRecordId?: string): ExportedDocument {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Respons ekspor SOAP dari server tidak valid.');
  }

  const data = raw as Record<string, unknown>;
  const recordId = typeof data.record_id === 'string' ? data.record_id.trim() : '';
  const content = typeof data.content === 'string' ? data.content : '';
  const mimeType = typeof data.mime_type === 'string' ? data.mime_type.trim() : '';
  const filename = typeof data.filename === 'string' ? data.filename.trim() : '';

  if (
    !recordId ||
    (expectedRecordId && recordId !== expectedRecordId) ||
    !content.trimStart().toLowerCase().startsWith('<!doctype html') ||
    mimeType.toLowerCase().split(';')[0]?.trim() !== 'text/html' ||
    !filename ||
    filename.includes('/') ||
    filename.includes('\\') ||
    !filename.toLowerCase().endsWith('.html')
  ) {
    throw new Error('Respons ekspor SOAP kosong, bukan HTML, atau tidak cocok dengan rekam medis.');
  }

  return {
    recordId,
    content,
    mimeType,
    filename,
  };
}
