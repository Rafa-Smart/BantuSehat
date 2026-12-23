import type { MedicineRecommendationResult } from '../entities/medicine-recommendation';

export interface IMedicineRecommendationRepository {
  recommend(question: string): Promise<MedicineRecommendationResult>;
}
