import { CSRF_HEADER } from '@/core/security/csrf';

const base = '/api/healty/soap';
const FALLBACK_ERROR = 'Permintaan grup SOAP gagal.';

async function errorDetail(response: Response): Promise<string> {
  const body = (await response.json().catch(() => ({}))) as { detail?: unknown };
  return typeof body.detail === 'string' && body.detail.trim() ? body.detail : FALLBACK_ERROR;
}

async function jsonOrThrow(response: Response): Promise<unknown> {
  if (!response.ok) throw new Error(await errorDetail(response));
  return response.json();
}

async function emptyOrThrow(response: Response): Promise<void> {
  if (!response.ok) throw new Error(await errorDetail(response));
}

function jsonHeaders(): HeadersInit {
  return { 'Content-Type': 'application/json', [CSRF_HEADER]: '1' };
}

export function fetchSoapGroups(): Promise<unknown> {
  return fetch(`${base}/groups`, { cache: 'no-store' }).then(jsonOrThrow);
}

export function postSoapGroup(name: string): Promise<unknown> {
  return fetch(`${base}/groups`, {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({ name }),
  }).then(jsonOrThrow);
}

export function patchSoapGroup(groupId: string, name: string): Promise<void> {
  return fetch(`${base}/groups/${encodeURIComponent(groupId)}`, {
    method: 'PATCH',
    headers: jsonHeaders(),
    body: JSON.stringify({ name }),
  }).then(emptyOrThrow);
}

export function patchSoapRecordTitle(recordId: string, title: string): Promise<void> {
  return fetch(`${base}/records/${encodeURIComponent(recordId)}/title`, {
    method: 'PATCH',
    headers: jsonHeaders(),
    body: JSON.stringify({ title }),
  }).then(emptyOrThrow);
}

export function putSoapRecordGroup(
  recordId: string,
  body: { group_id?: string; new_group_name?: string },
): Promise<unknown> {
  return fetch(`${base}/records/${encodeURIComponent(recordId)}/group`, {
    method: 'PUT',
    headers: jsonHeaders(),
    body: JSON.stringify(body),
  }).then(jsonOrThrow);
}

/** Hapus satu rekam SOAP secara permanen; rute di luar /soap agar kontrak lama tetap utuh. */
export function deleteSoapRecordRequest(recordId: string): Promise<void> {
  return fetch(`/api/healty/notes/soap/${encodeURIComponent(recordId)}`, {
    method: 'DELETE',
    headers: { [CSRF_HEADER]: '1' },
  }).then(emptyOrThrow);
}

/** Hapus grup saja; rekam di dalamnya tetap ada dan kembali ke "belum dikelompokkan". */
export function deleteSoapGroupRequest(groupId: string): Promise<void> {
  return fetch(`/api/healty/notes/soap-groups/${encodeURIComponent(groupId)}`, {
    method: 'DELETE',
    headers: { [CSRF_HEADER]: '1' },
  }).then(emptyOrThrow);
}
