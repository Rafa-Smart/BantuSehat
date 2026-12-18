/** Grup rekam SOAP pasien. Nama dan judul disimpan terenkripsi di server; di sini sudah plain text. */

export const SOAP_GROUP_NAME_MAX_LENGTH = 80;
export const SOAP_RECORD_TITLE_MAX_LENGTH = 120;

export interface SoapGroupRecord {
  recordId: string;
  recordNumber: string;
  createdAt: string;
  title: string;
}

export interface SoapGroup {
  id: string;
  name: string;
  createdAt: string;
  records: SoapGroupRecord[];
}

export interface SoapGroupList {
  groups: SoapGroup[];
  ungrouped: SoapGroupRecord[];
}

/** Tujuan pemindahan rekam: grup yang sudah ada, atau grup baru dengan nama ini. */
export type SoapGroupTarget =
  | { kind: 'existing'; groupId: string }
  | { kind: 'new'; name: string }
  | { kind: 'none' };
