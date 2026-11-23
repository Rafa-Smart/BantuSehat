import { ApiEndpoints, BFF_BASE } from '@/core/network/api-endpoints';
import { CSRF_HEADER } from '@/core/security/csrf';

export interface ScreeningClient {
  getModules(): Promise<unknown>;
  getNextQuestion(
    moduleId: string,
    answers: Record<string, unknown>,
  ): Promise<unknown>;
  evaluate(
    moduleId: string,
    answers: Record<string, unknown>,
  ): Promise<unknown>;
  createHandshakeSession(
    soapBundle: Record<string, unknown>,
  ): Promise<unknown>;
}

export class DefaultScreeningClient implements ScreeningClient {
  async getModules(): Promise<unknown> {
    const response = await fetch(`${BFF_BASE}${ApiEndpoints.screeningModules}`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      let detail = 'Gagal memuat modul skrining.';
      try {
        const json = (await response.json()) as { detail?: string };
        if (typeof json.detail === 'string') detail = json.detail;
      } catch {
        // Fallback
      }
      throw new Error(detail);
    }

    return response.json();
  }

  async getNextQuestion(
    moduleId: string,
    answers: Record<string, unknown>,
  ): Promise<unknown> {
    const url = `${BFF_BASE}/screening/${encodeURIComponent(moduleId)}/next`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [CSRF_HEADER]: '1',
      },
      body: JSON.stringify({ answers }),
    });

    if (!response.ok) {
      let detail = 'Gagal memuat pertanyaan berikutnya.';
      try {
        const json = (await response.json()) as { detail?: string };
        if (typeof json.detail === 'string') detail = json.detail;
      } catch {
        // Fallback
      }
      throw new Error(detail);
    }

    return response.json();
  }

  async evaluate(
    moduleId: string,
    answers: Record<string, unknown>,
  ): Promise<unknown> {
    const url = `${BFF_BASE}/screening/${encodeURIComponent(moduleId)}/evaluate`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [CSRF_HEADER]: '1',
      },
      body: JSON.stringify({ answers }),
    });

    if (!response.ok) {
      let detail = 'Gagal mengevaluasi skrining.';
      try {
        const json = (await response.json()) as { detail?: string };
        if (typeof json.detail === 'string') detail = json.detail;
      } catch {
        // Fallback
      }
      throw new Error(detail);
    }

    return response.json();
  }

  async createHandshakeSession(soapBundle: Record<string, unknown>): Promise<unknown> {
    const url = `${BFF_BASE}${ApiEndpoints.handshakeCreate}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [CSRF_HEADER]: '1',
      },
      body: JSON.stringify({ soap_bundle: soapBundle }),
    });

    if (!response.ok) {
      let detail = 'Gagal membuat sesi Doctor Handshake.';
      try {
        const json = (await response.json()) as { detail?: string };
        if (typeof json.detail === 'string') detail = json.detail;
      } catch {
        // Fallback
      }
      throw new Error(detail);
    }

    return response.json();
  }
}
