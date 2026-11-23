import { ApiEndpoints, BFF_BASE } from '@/core/network/api-endpoints';
import { CSRF_HEADER } from '@/core/security/csrf';

export interface HandshakeClient {
  claimSession(handshakeId: string, pin: string): Promise<unknown>;
  completeSession(
    handshakeId: string,
    sessionToken: string,
    prescriptions: unknown[],
    doctorNotes?: string,
  ): Promise<unknown>;
  fetchStatus(handshakeId: string): Promise<unknown>;
}

export class DefaultHandshakeClient implements HandshakeClient {
  async claimSession(handshakeId: string, pin: string): Promise<unknown> {
    const response = await fetch(`${BFF_BASE}${ApiEndpoints.handshakeClaim}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [CSRF_HEADER]: '1',
      },
      body: JSON.stringify({
        handshake_id: handshakeId,
        pin,
      }),
    });

    if (!response.ok) {
      let detail = 'Gagal memverifikasi PIN handshake.';
      try {
        const json = (await response.json()) as { detail?: string };
        if (typeof json.detail === 'string') {
          detail = json.detail;
        }
      } catch {
        // Fallback detail
      }
      throw new Error(detail);
    }

    return response.json();
  }

  async completeSession(
    handshakeId: string,
    sessionToken: string,
    prescriptions: unknown[],
    doctorNotes?: string,
  ): Promise<unknown> {
    const response = await fetch(`${BFF_BASE}${ApiEndpoints.handshakeComplete}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [CSRF_HEADER]: '1',
      },
      body: JSON.stringify({
        handshake_id: handshakeId,
        session_token: sessionToken,
        prescribed_medications: prescriptions,
        doctor_notes: doctorNotes,
      }),
    });

    if (!response.ok) {
      let detail = 'Gagal menyelesaikan sesi periksa dokter.';
      try {
        const json = (await response.json()) as { detail?: string };
        if (typeof json.detail === 'string') {
          detail = json.detail;
        }
      } catch {
        // Fallback detail
      }
      throw new Error(detail);
    }

    return response.json();
  }

  async fetchStatus(handshakeId: string): Promise<unknown> {
    const response = await fetch(`${BFF_BASE}${ApiEndpoints.handshakeStatus}/${encodeURIComponent(handshakeId)}`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error('Gagal memeriksa status sesi periksa.');
    }

    return response.json();
  }
}
