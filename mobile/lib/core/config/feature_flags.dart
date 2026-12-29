/// Rekomendasi obat dari chat. Mati secara default; aktifkan dengan
/// `--dart-define=MEDICINE_RECOMMENDATION_ENABLED=true` untuk mengaktifkan.
const bool kMedicineRecommendationEnabled = bool.fromEnvironment(
  'MEDICINE_RECOMMENDATION_ENABLED',
  defaultValue: false,
);

/// Masuk/daftar dengan Google. Dinonaktifkan selama masa demo; juri melihat
/// alurnya di video demo. Aktifkan dengan `--dart-define=GOOGLE_SIGNIN_ENABLED=true`.
const bool kGoogleSignInEnabled = bool.fromEnvironment(
  'GOOGLE_SIGNIN_ENABLED',
  defaultValue: false,
);
