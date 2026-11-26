import { ApiEndpoints, BFF_BASE } from '@/core/network/api-endpoints';
import { CSRF_HEADER } from '@/core/security/csrf';

export interface ScreeningContextPayload {
  readonly module_id: string;
  readonly module_title: string;
  readonly risk_level: string;
  readonly score: number;
  readonly summary_highlight: string;
  readonly recommended_scan_tab?: string;
  readonly known_duration_days?: number;
  readonly known_pain_scale?: number;
  readonly red_flags: readonly string[];
  readonly triggered_rules: readonly string[];
  readonly answered_facts: readonly {
    readonly question_id: string;
    readonly label?: string;
    readonly answer_summary: string;
  }[];
}

export interface PostChatMessagePayload {
  readonly message: string;
  readonly consultation_id?: string;
  readonly duration_days?: number;
  readonly pain_scale?: number;
  readonly screening_context?: ScreeningContextPayload;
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
