import { SOAP_GROUPS_CHAT_LIMIT, type SoapGroupList } from '../entities/soap-group';

/** Batas rekam tunggal (di luar grup) per pesan. Sama dengan MAX_RECORDS_IN_CHAT di backend. */
export const SOAP_RECORDS_CHAT_LIMIT = 20;

/** Yang dipilih pasien sebagai konteks AI: grup utuh dan/atau rekam tunggal. */
export interface SoapChatSelection {
  readonly groupIds: readonly string[];
  readonly recordIds: readonly string[];
}

export const EMPTY_SOAP_CHAT_SELECTION: SoapChatSelection = { groupIds: [], recordIds: [] };

function toggleWithLimit(current: readonly string[], id: string, limit: number): string[] {
  if (current.includes(id)) return current.filter((item) => item !== id);
  if (current.length >= limit) return [...current];
  return [...current, id];
}

export function toggleChatGroup(selection: SoapChatSelection, groupId: string): SoapChatSelection {
  return { ...selection, groupIds: toggleWithLimit(selection.groupIds, groupId, SOAP_GROUPS_CHAT_LIMIT) };
}

export function toggleChatRecord(selection: SoapChatSelection, recordId: string): SoapChatSelection {
  return { ...selection, recordIds: toggleWithLimit(selection.recordIds, recordId, SOAP_RECORDS_CHAT_LIMIT) };
}

/** Rekam yang benar-benar dibaca AI: anggota grup terpilih ditambah rekam tunggal, tanpa duplikat. */
export function coveredSoapRecordIds(selection: SoapChatSelection, list: SoapGroupList): Set<string> {
  const ids = new Set<string>(selection.recordIds);
  for (const group of list.groups) {
    if (!selection.groupIds.includes(group.id)) continue;
    for (const record of group.records) ids.add(record.recordId);
  }
  return ids;
}

/** Rekam yang dimasukkan oleh grup terpilih, supaya UI bisa menandainya "ikut grup". */
export function isRecordInSelectedGroup(selection: SoapChatSelection, list: SoapGroupList, recordId: string): boolean {
  return list.groups.some(
    (group) => selection.groupIds.includes(group.id) && group.records.some((record) => record.recordId === recordId),
  );
}
