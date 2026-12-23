import { ApiEndpoints, BFF_BASE } from '@/core/network/api-endpoints';
import { CSRF_HEADER } from '@/core/security/csrf';
import { mapMedicineRecommendationResponse } from '@/domain/chat/chat-recommendation-mapper';
import type { MedicineRecommendationResult } from '@/domain/entities/medicine-recommendation';
import type { IMedicineRecommendationRepository } from '@/domain/repositories/medicine-recommendation-repository';

export class MedicineRecommendationRepositoryImpl implements IMedicineRecommendationRepository {
  async recommend(question: string): Promise<MedicineRecommendationResult> {
    const response = await fetch(`${BFF_BASE}${ApiEndpoints.pharmacyRecommendations}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', [CSRF_HEADER]: '1' },
      body: JSON.stringify({ question }),
    });
    if (!response.ok) {
      let detail = 'Rekomendasi obat belum dapat dimuat. Coba lagi nanti.';
      try {
        const body = (await response.json()) as { detail?: unknown };
        if (typeof body.detail === 'string') detail = body.detail;
      } catch {
        // Pakai pesan default bila badan respons bukan JSON.
      }
      throw new Error(detail);
    }
    return mapMedicineRecommendationResponse(await response.json());
  }
}
