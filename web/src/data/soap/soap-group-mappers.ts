import type { SoapGroup, SoapGroupList, SoapGroupRecord } from '@/domain/entities/soap-group';

type Json = Record<string, unknown>;

function asObject(value: unknown): Json {
  return value && typeof value === 'object' ? (value as Json) : {};
}

function asText(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

export function parseSoapGroupRecord(raw: unknown): SoapGroupRecord | null {
  const obj = asObject(raw);
  const recordId = asText(obj.record_id);
  if (!recordId) return null;
  return {
    recordId,
    recordNumber: asText(obj.record_number),
    createdAt: asText(obj.created_at),
    title: asText(obj.title) || 'Catatan SOAP',
  };
}

function parseRecords(raw: unknown): SoapGroupRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(parseSoapGroupRecord).filter((r): r is SoapGroupRecord => r !== null);
}

export function parseSoapGroup(raw: unknown): SoapGroup | null {
  const obj = asObject(raw);
  const id = asText(obj.id);
  if (!id) return null;
  return {
    id,
    name: asText(obj.name) || 'Tanpa nama',
    createdAt: asText(obj.created_at),
    records: parseRecords(obj.records),
  };
}

/** Memetakan respons `GET /soap/groups` ke entitas domain. Data tak valid dibuang, bukan dilempar. */
export function parseSoapGroupList(payload: unknown): SoapGroupList {
  const obj = asObject(payload);
  const groups = Array.isArray(obj.groups)
    ? obj.groups.map(parseSoapGroup).filter((g): g is SoapGroup => g !== null)
    : [];
  return { groups, ungrouped: parseRecords(obj.ungrouped) };
}
