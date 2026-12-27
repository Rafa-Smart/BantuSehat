import { BFF_BASE } from '@/core/network/api-endpoints';
import { CSRF_HEADER } from '@/core/security/csrf';
import { parseScreeningExplanation, type ScreeningExplanation } from '@/domain/screening/screening-explanation';

/** Minta penjelasan awam hasil wawancara (ringkasan AI + tinjauan tiap jawaban). */
export async function fetchScreeningExplanation(
  moduleId: string,
  answers: Record<string, unknown>,
): Promise<ScreeningExplanation> {
  const response = await fetch(`${BFF_BASE}/screening/${encodeURIComponent(moduleId)}/explain`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', [CSRF_HEADER]: '1' },
    body: JSON.stringify({ answers }),
  });
  if (!response.ok) throw new Error('Gagal memuat penjelasan hasil.');
  return parseScreeningExplanation(await response.json());
}
