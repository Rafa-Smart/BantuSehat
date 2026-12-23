import type { ChatThinkingStep } from '@/domain/entities/chat';

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

export function mapThinkingStep(raw: unknown): ChatThinkingStep | null {
  if (!isRecord(raw)) return null;
  const { id, label, status, detail } = raw;
  if (typeof id !== 'string' || !id.trim() || typeof label !== 'string' || !label.trim()) {
    return null;
  }
  const parsedStatus =
    status === 'pending' || status === 'active' || status === 'done' ? status : 'done';
  return {
    id: id.trim(),
    label: label.trim(),
    status: parsedStatus,
    detail: typeof detail === 'string' && detail.trim().length > 0 ? detail.trim() : undefined,
  };
}
