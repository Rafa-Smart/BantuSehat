/// Preferensi pengguna: sertakan data profil medis pada scan (default nonaktif).
abstract interface class IScanProfilePreferenceRepository {
  Future<bool> getIncludeProfile();
  Future<void> setIncludeProfile(bool value);
}
