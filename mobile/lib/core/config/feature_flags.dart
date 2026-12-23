/// Rekomendasi obat dari chat. Mati secara default; aktifkan dengan
/// `--dart-define=MEDICINE_RECOMMENDATION_ENABLED=true` untuk mengaktifkan.
const bool kMedicineRecommendationEnabled = bool.fromEnvironment(
  'MEDICINE_RECOMMENDATION_ENABLED',
  defaultValue: false,
);
