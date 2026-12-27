import { ApiEndpoints, BFF_BASE } from '@/core/network/api-endpoints';
import { CSRF_HEADER } from '@/core/security/csrf';
import { cachedScreeningModules } from './screening-modules-cache';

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
  getHistory(
    moduleId?: string,
    category?: string,
  ): Promise<unknown>;
  getRecordDetail(
    recordId: string,
  ): Promise<unknown>;
  saveRecord(
    payload: Record<string, unknown>,
  ): Promise<unknown>;
  deleteRecord(
    recordId: string,
  ): Promise<unknown>;
}

async function parseScreeningError(response: Response, fallbackMessage: string): Promise<Error> {
  let detail = fallbackMessage;
  try {
    const json = (await response.json()) as { detail?: string | { message?: string } };
    if (typeof json.detail === 'string' && json.detail.trim()) {
      detail = json.detail.trim();
    } else if (json.detail && typeof json.detail === 'object' && typeof json.detail.message === 'string') {
      detail = json.detail.message;
    }
  } catch {
    // Fallback to default message
  }

  if (response.status === 404 && (detail.toLowerCase() === 'not found' || detail === fallbackMessage)) {
    detail =
      'Layanan Skrining Kesehatan Terpandu belum tersedia di server backend aktif (404). Pastikan backend lokal berjalan atau server produksi telah diperbarui.';
  }

  return new Error(detail);
}

export class DefaultScreeningClient implements ScreeningClient {
  getModules(): Promise<unknown> {
    return cachedScreeningModules(() => this.fetchModules());
  }

  private async fetchModules(): Promise<unknown> {
    const response = await fetch(`${BFF_BASE}${ApiEndpoints.screeningModules}`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      throw await parseScreeningError(response, 'Gagal memuat modul skrining.');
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
      throw await parseScreeningError(response, 'Gagal memuat pertanyaan berikutnya.');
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
      throw await parseScreeningError(response, 'Gagal mengevaluasi skrining.');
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
      throw await parseScreeningError(response, 'Gagal membuat sesi Doctor Handshake.');
    }

    return response.json();
  }

  async getHistory(
    moduleId?: string,
    category?: string,
  ): Promise<unknown> {
    const params = new URLSearchParams();
    if (moduleId) params.append('module_id', moduleId);
    if (category) params.append('category', category);
    const query = params.toString() ? `?${params.toString()}` : '';
    const url = `${BFF_BASE}${ApiEndpoints.screeningHistory}${query}`;

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      throw await parseScreeningError(response, 'Gagal memuat riwayat skrining.');
    }

    return response.json();
  }

  async getRecordDetail(recordId: string): Promise<unknown> {
    const url = `${BFF_BASE}${ApiEndpoints.screeningHistory}/${encodeURIComponent(recordId)}`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      throw await parseScreeningError(response, 'Gagal memuat detail rekam skrining.');
    }

    return response.json();
  }

  async saveRecord(payload: Record<string, unknown>): Promise<unknown> {
    const url = `${BFF_BASE}${ApiEndpoints.screeningHistory}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [CSRF_HEADER]: '1',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw await parseScreeningError(response, 'Gagal menyimpan rekam skrining.');
    }

    return response.json();
  }

  async deleteRecord(recordId: string): Promise<unknown> {
    const url = `${BFF_BASE}${ApiEndpoints.screeningHistory}/${encodeURIComponent(recordId)}`;
    const response = await fetch(url, {
      method: 'DELETE',
      headers: {
        [CSRF_HEADER]: '1',
      },
    });

    if (!response.ok) {
      throw await parseScreeningError(response, 'Gagal menghapus rekam riwayat skrining.');
    }

    return response.json();
  }
}
