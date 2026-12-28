import { CSRF_HEADER } from '@/core/security/csrf';

const base = '/api/healty/soap';

async function checked(response: Response) {
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as { detail?: string };
    throw new Error(body.detail || 'Permintaan berbagi SOAP gagal.');
  }
  return response.json();
}

import type { SoapShareOptions } from '@/domain/entities/soap';

export async function createSoapShare(
  recordId: string,
  options?: SoapShareOptions,
): Promise<{ url: string }> {
  return checked(await fetch(`${base}/history/${encodeURIComponent(recordId)}/share`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', [CSRF_HEADER]: '1' },
    body: JSON.stringify(options ?? {
      include_address: false,
      include_phone: false,
      include_emergency_contact: false,
      include_nik: false,
    }),
  }));
}

export async function getSoapShareStatus(recordId: string): Promise<{ active: boolean }> {
  return checked(await fetch(`${base}/history/${encodeURIComponent(recordId)}/share`, { cache: 'no-store' }));
}

export async function getDoctorSoapHistory(): Promise<{ records: Array<{ id: string; saved_at: string; snapshot: Record<string, unknown> }> }> {
  return checked(await fetch(`${base}/doctor/history`, { cache: 'no-store' }));
}

export async function revokeSoapShare(recordId: string): Promise<void> {
  await checked(await fetch(`${base}/history/${encodeURIComponent(recordId)}/share`, {
    method: 'DELETE', headers: { [CSRF_HEADER]: '1' },
  }));
}

export async function readSoapShare(token: string): Promise<unknown> {
  return checked(await fetch(`${base}/share/${encodeURIComponent(token)}`, { cache: 'no-store' }));
}

export async function saveSoapShare(token: string): Promise<void> {
  await checked(await fetch(`${base}/share/${encodeURIComponent(token)}/save`, {
    method: 'POST', headers: { [CSRF_HEADER]: '1' },
  }));
}

export async function sendSessionSoap(appointmentId: string, recordId: string): Promise<void> {
  await checked(await fetch(`${base}/session/${encodeURIComponent(appointmentId)}`, { method: 'POST', headers: { 'Content-Type': 'application/json', [CSRF_HEADER]: '1' }, body: JSON.stringify({ record_id: recordId }) }));
}

/** Pasien menarik SOAP yang pernah dikirim ke konsultasi ini. */
export async function unsendSessionSoap(appointmentId: string, recordId: string): Promise<void> {
  await checked(await fetch(`${base}/session/${encodeURIComponent(appointmentId)}/${encodeURIComponent(recordId)}`, { method: 'DELETE', headers: { [CSRF_HEADER]: '1' } }));
}

export async function getSessionSoaps(appointmentId: string): Promise<{ records: unknown[] }> {
  return checked(await fetch(`${base}/session/${encodeURIComponent(appointmentId)}`, { cache: 'no-store' }));
}

/** SOAP yang dikirim pasien ke satu konsultasi (dokter atau pasien pemilik); tetap terbaca setelah sesi selesai. */
export async function getConsultationSoapHistory(appointmentId: string): Promise<{ records: Array<Record<string, unknown>> }> {
  return checked(await fetch(`${base}/session/${encodeURIComponent(appointmentId)}/history`, { cache: 'no-store' }));
}

/** Dokter: semua SOAP yang pasien konsultasi ini pernah kirim ke dokter tersebut, di konsultasi mana pun. */
export async function getPatientSoapHistory(appointmentId: string): Promise<{ records: Array<Record<string, unknown>> }> {
  return checked(await fetch(`${base}/session/${encodeURIComponent(appointmentId)}/patient-history`, { cache: 'no-store' }));
}

export async function saveSessionSoap(appointmentId: string, recordId: string): Promise<void> {
  await checked(await fetch(`${base}/session/${encodeURIComponent(appointmentId)}/${encodeURIComponent(recordId)}/save`, { method: 'POST', headers: { [CSRF_HEADER]: '1' } }));
}

export async function createSoapShareBundle(
  recordIds: readonly string[],
  options?: SoapShareOptions,
): Promise<{ bundle_id: string; url: string; record_count: number }> {
  return checked(await fetch(`${base}/share-bundles`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', [CSRF_HEADER]: '1' },
    body: JSON.stringify({
      record_ids: [...recordIds],
      share_options: options ?? {
        include_address: false,
        include_phone: false,
        include_emergency_contact: false,
        include_nik: false,
      },
    }),
  }));
}

export async function revokeSoapShareBundle(bundleId: string): Promise<void> {
  await checked(await fetch(`${base}/share-bundles/${encodeURIComponent(bundleId)}`, {
    method: 'DELETE', headers: { [CSRF_HEADER]: '1' },
  }));
}

export async function readSoapShareBundle(
  token: string,
): Promise<{ records: unknown[]; share_options: SoapShareOptions }> {
  return checked(await fetch(`${base}/share-bundles/${encodeURIComponent(token)}`, { cache: 'no-store' }));
}

export async function saveSoapShareBundle(token: string): Promise<{ saved: number }> {
  return checked(await fetch(`${base}/share-bundles/${encodeURIComponent(token)}/save`, {
    method: 'POST', headers: { [CSRF_HEADER]: '1' },
  }));
}
