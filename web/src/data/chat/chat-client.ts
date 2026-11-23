import { ApiEndpoints, BFF_BASE } from '@/core/network/api-endpoints';
import { CSRF_HEADER } from '@/core/security/csrf';

export interface PostChatMessagePayload {
  readonly message: string;
  readonly consultation_id?: string;
  readonly duration_days?: number;
  readonly pain_scale?: number;
}

export interface ChatClient {
  postChatMessage(payload: PostChatMessagePayload): Promise<unknown>;
  getLatestChatHistory(): Promise<unknown>;
}

export class DefaultChatClient implements ChatClient {
  async postChatMessage(payload: PostChatMessagePayload): Promise<unknown> {
    const response = await fetch(`${BFF_BASE}${ApiEndpoints.triageChat}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        [CSRF_HEADER]: '1',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      let errorDetail = 'Layanan Chat HEALTY belum merespons.';
      try {
        const body = (await response.json()) as { detail?: string };
        if (typeof body.detail === 'string') {
          errorDetail = body.detail;
        }
      } catch {
        // Fallback default detail
      }
      throw new Error(errorDetail);
    }

    return response.json();
  }

  async getLatestChatHistory(): Promise<unknown> {
    const response = await fetch(`${BFF_BASE}${ApiEndpoints.triageChat}/history/latest`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
    });

    if (response.status === 404) {
      return { consultation_id: null, messages: [] };
    }

    if (!response.ok) {
      let errorDetail = 'Riwayat percakapan belum dapat dimuat saat ini.';
      try {
        const body = (await response.json()) as { detail?: string };
        if (typeof body.detail === 'string') {
          errorDetail = body.detail;
        }
      } catch {
        // Fallback default detail
      }
      throw new Error(errorDetail);
    }

    return response.json();
  }
}
