import { ApiEndpoints, BFF_BASE } from '@/core/network/api-endpoints';
import { CSRF_HEADER } from '@/core/security/csrf';
import type {
  EmergencyContactItem,
  EmergencySosSettings,
  SosConfigResponse,
  SosTriggerResponse,
  SosValidatePhoneResponse,
} from '@/domain/entities/emergency-ice';

async function parseErrorDetail(resp: Response, fallback: string): Promise<string> {
  try {
    const body = (await resp.json()) as { detail?: string };
    if (body?.detail) return body.detail;
  } catch {
    // ignore JSON parse failure
  }
  return fallback;
}

export async function getSosConfig(): Promise<SosConfigResponse> {
  const resp = await fetch(`${BFF_BASE}${ApiEndpoints.sosConfig}`, { cache: 'no-store' });
  if (!resp.ok) {
    throw new Error(await parseErrorDetail(resp, 'Gagal memuat konfigurasi SOS Telegram.'));
  }
  return (await resp.json()) as SosConfigResponse;
}

export async function saveSosConfig(payload: {
  emergency_contacts: Array<
    Pick<EmergencyContactItem, 'id' | 'name' | 'phone' | 'relation' | 'is_active' | 'invite_token'>
  >;
  sos_settings?: Partial<EmergencySosSettings>;
}): Promise<SosConfigResponse> {
  const resp = await fetch(`${BFF_BASE}${ApiEndpoints.sosConfig}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' },
    body: JSON.stringify(payload),
  });
  if (!resp.ok) {
    throw new Error(await parseErrorDetail(resp, 'Gagal menyimpan kontak & pengaturan SOS.'));
  }
  return (await resp.json()) as SosConfigResponse;
}

export async function validateSosPhone(phone: string): Promise<SosValidatePhoneResponse> {
  const resp = await fetch(`${BFF_BASE}${ApiEndpoints.sosValidatePhone}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' },
    body: JSON.stringify({ phone }),
  });
  if (!resp.ok) {
    throw new Error(await parseErrorDetail(resp, 'Gagal memvalidasi nomor di database Telegram.'));
  }
  return (await resp.json()) as SosValidatePhoneResponse;
}

export async function triggerSosAlert(payload: {
  trigger_source?: 'manual_sos' | 'crisis_chat';
  custom_message?: string;
  latitude?: number;
  longitude?: number;
  accuracy_meters?: number;
}): Promise<SosTriggerResponse> {
  const resp = await fetch(`${BFF_BASE}${ApiEndpoints.sosTrigger}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' },
    body: JSON.stringify(payload),
  });
  if (!resp.ok) {
    throw new Error(await parseErrorDetail(resp, 'Gagal mengirim peringatan darurat ke Telegram.'));
  }
  return (await resp.json()) as SosTriggerResponse;
}
