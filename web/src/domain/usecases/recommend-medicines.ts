import type { MedicineRecommendationResult } from '../entities/medicine-recommendation';
import type { IMedicineRecommendationRepository } from '../repositories/medicine-recommendation-repository';

export class RecommendMedicinesUseCase {
  constructor(private readonly repository: IMedicineRecommendationRepository) {}

  async execute(question: string): Promise<MedicineRecommendationResult> {
    const trimmed = question.trim();
    if (trimmed.length < 3) {
      return { status: 'no_evidence', recommendations: [] };
    }
    return this.repository.recommend(trimmed.slice(0, 1000));
  }
}
