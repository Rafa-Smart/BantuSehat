import {
  SOAP_GROUP_NAME_MAX_LENGTH,
  SOAP_RECORD_TITLE_MAX_LENGTH,
  type SoapGroupTarget,
} from '../entities/soap-group';

/** Merapikan spasi berlebih. Aturannya sama dengan `clean_name` di backend. */
export function normalizeSoapLabel(value: string): string {
  return value.trim().split(/\s+/).filter(Boolean).join(' ');
}

/** Mengembalikan pesan kesalahan, atau null bila nama valid. */
export function validateSoapGroupName(value: string): string | null {
  const name = normalizeSoapLabel(value);
  if (!name) return 'Nama grup tidak boleh kosong.';
  if (name.length > SOAP_GROUP_NAME_MAX_LENGTH) {
    return `Nama grup maksimal ${SOAP_GROUP_NAME_MAX_LENGTH} karakter.`;
  }
  return null;
}

/** Mengembalikan pesan kesalahan, atau null bila judul valid. */
export function validateSoapRecordTitle(value: string): string | null {
  const title = normalizeSoapLabel(value);
  if (!title) return 'Judul catatan tidak boleh kosong.';
  if (title.length > SOAP_RECORD_TITLE_MAX_LENGTH) {
    return `Judul catatan maksimal ${SOAP_RECORD_TITLE_MAX_LENGTH} karakter.`;
  }
  return null;
}

/** Tujuan pindah dari pilihan UI: nilai `__new__` berarti grup baru dengan nama yang diketik. */
export function toSoapGroupTarget(choice: string, newName: string): SoapGroupTarget {
  if (choice === '') return { kind: 'none' };
  if (choice === '__new__') return { kind: 'new', name: normalizeSoapLabel(newName) };
  return { kind: 'existing', groupId: choice };
}
