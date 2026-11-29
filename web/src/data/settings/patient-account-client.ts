import { CSRF_HEADER } from '@/core/security/csrf';

async function requiredJson(url: string): Promise<unknown> {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new Error('Salinan data belum lengkap. Periksa koneksi lalu coba lagi.');
  return response.json();
}

export async function loadPatientDataCopy(): Promise<{ chat: unknown; screening: unknown }> {
  const [chat, screening] = await Promise.all([
    requiredJson('/api/healty/triage/chat/history'),
    requiredJson('/api/healty/screening/history'),
  ]);
  return { chat, screening };
}

export async function deletePatientAccount(): Promise<void> {
  const response = await fetch('/api/account/delete', {
    method: 'DELETE',
    headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' },
    body: JSON.stringify({ confirmation: 'HAPUS AKUN' }),
  });
  if (!response.ok) throw new Error('Penghapusan akun belum berhasil.');
}
