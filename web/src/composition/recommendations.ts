// Titik rakit rekomendasi obat: presentasi memakai kelas ini tanpa mengenal detail HTTP.
export { MedicineRecommendationRepositoryImpl } from '@/data/recommendations/medicine-recommendation-repository-impl';

/** Aktif hanya bila NEXT_PUBLIC_MEDICINE_RECOMMENDATION_ENABLED=true dan server juga mengaktifkannya. */
export const MEDICINE_RECOMMENDATION_ENABLED = process.env.NEXT_PUBLIC_MEDICINE_RECOMMENDATION_ENABLED === 'true';
