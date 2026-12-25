import { ApiEndpoints, BFF_BASE } from '@/core/network/api-endpoints';
import { CSRF_HEADER } from '@/core/security/csrf';
import type { ChatThinkingStep } from '@/domain/entities/chat';

export interface ScreeningContextPayload {
  readonly context_type?: 'screening' | 'early_detection' | 'scanner' | 'mixed';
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
  readonly scans?: readonly {
    readonly tab: string;
    readonly label: string;
  }[];
}

export interface ClarificationAnswerPayload {
  readonly question_id: string;
  readonly question?: string;
  readonly answer: string;
}

export interface ResultSourcesPayload {
  readonly screening_record_id?: string;
  readonly measurement_record_ids?: readonly string[];
  readonly lab_record_ids?: readonly string[];
  readonly skin_record_ids?: readonly string[];
  readonly wound_record_ids?: readonly string[];
}

export interface PostChatMessagePayload {
  readonly message: string;
  readonly consultation_id?: string;
  readonly duration_days?: number;
  readonly pain_scale?: number;
  readonly screening_context?: ScreeningContextPayload;
  readonly soap_record_id?: string;
  readonly soap_group_ids?: readonly string[];
  readonly soap_record_ids?: readonly string[];
  readonly result_sources?: ResultSourcesPayload;
  readonly mode?: 'standard' | 'deepen';
  readonly deepen_round?: number;
  readonly clarification_answers?: readonly ClarificationAnswerPayload[];
  readonly include_profile?: boolean;
}

export interface ChatClient {
  postChatMessage(payload: PostChatMessagePayload): Promise<unknown>;
  postChatMessageStream?(
    payload: PostChatMessagePayload,
    onThinkingStep: (step: ChatThinkingStep) => void,
  ): Promise<unknown>;
  getLatestChatHistory(): Promise<unknown>;
  listChatHistory?(): Promise<unknown>;
  getChatHistoryById?(consultationId: string): Promise<unknown>;
}

function parseThinkingStepEvent(raw: unknown): ChatThinkingStep | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || typeof r.label !== 'string') return null;
  const status =
    r.status === 'pending' || r.status === 'active' || r.status === 'done'
      ? r.status
      : 'done';
  return {
    id: r.id,
    label: r.label,
    status,
    detail: typeof r.detail === 'string' && r.detail.trim().length > 0 ? r.detail.trim() : undefined,
  };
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
      let errorDetail = 'Layanan Chat BantuSehat belum merespons.';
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

  async postChatMessageStream(
    payload: PostChatMessagePayload,
    onThinkingStep: (step: ChatThinkingStep) => void,
  ): Promise<unknown> {
    const response = await fetch(`${BFF_BASE}${ApiEndpoints.triageChat}/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/x-ndjson, application/json',
        [CSRF_HEADER]: '1',
      },
      body: JSON.stringify(payload),
    });

    if (response.status === 404 || response.status === 405) {
      return this.postChatMessage(payload);
    }

    if (!response.ok) {
      let errorDetail = 'Layanan Chat BantuSehat belum merespons.';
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

    if (!response.body) {
      return response.json();
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let finalPayload: unknown = null;

    const processLine = (line: string) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      const event = JSON.parse(trimmed) as { type?: string; step?: unknown; data?: unknown; detail?: string };
      if (event.type === 'step') {
        const step = parseThinkingStepEvent(event.step);
        if (step) onThinkingStep(step);
      } else if (event.type === 'final') {
        finalPayload = event.data;
      } else if (event.type === 'error') {
        throw new Error(event.detail || 'Layanan AI sementara tidak tersedia.');
      }
    };

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        processLine(line);
      }
    }

    if (buffer.trim().length > 0) {
      processLine(buffer);
    }

    if (finalPayload === null) {
      throw new Error('Respons streaming selesai tanpa data akhir.');
    }

    return finalPayload;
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

  async listChatHistory(): Promise<unknown> {
    const response = await fetch(`${BFF_BASE}${ApiEndpoints.triageChat}/history`, {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      throw new Error('Riwayat percakapan belum dapat dimuat.');
    }
    return response.json();
  }

  async getChatHistoryById(consultationId: string): Promise<unknown> {
    const response = await fetch(
      `${BFF_BASE}${ApiEndpoints.triageChat}/history/${encodeURIComponent(consultationId)}`,
      {
        method: 'GET',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      },
    );
    if (!response.ok) {
      throw new Error('Percakapan ini tidak dapat dimuat.');
    }
    return response.json();
  }
}
