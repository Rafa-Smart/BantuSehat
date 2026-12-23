/** Rekomendasi obat dari chat. Tanpa dosis; setiap butir punya kutipan bukti dan produk BPOM yang berlaku. */

export type MedicineRecommendationStatus = 'ok' | 'blocked' | 'no_evidence' | 'catalog_unavailable';

export interface RecommendedProduct {
  readonly bpomRef: string;
  readonly name: string;
  readonly sourceUrl: string;
  readonly registrationExpiresAt: string | null;
}

export interface RecommendedMedicine {
  readonly ingredient: string;
  readonly matchedName: string;
  readonly requiresPrescription: boolean;
  readonly rationale: string;
  readonly evidenceQuote: string;
  readonly evidenceSourceTitle: string;
  readonly evidenceSourceUrl: string;
  readonly products: readonly RecommendedProduct[];
}

export interface MedicineRecommendationResult {
  readonly status: MedicineRecommendationStatus;
  readonly recommendations: readonly RecommendedMedicine[];
}
