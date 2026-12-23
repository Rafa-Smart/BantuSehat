/// Status verifikasi nomor HP pada wizard profil (sumber: POST /sos/validate-phone).
/// Teks harus sama dengan web/src/domain/profile/phone-verification-status.ts.
enum PhoneVerificationState { idle, verified, unverified, error }

/// Pemeriksaan hanya dijalankan bila nomor cukup panjang (minimal 8 digit).
bool isPhoneCandidate(String phone) =>
    phone.replaceAll(RegExp(r'\D'), '').length >= 8;

String phoneVerificationCopy(PhoneVerificationState state) {
  switch (state) {
    case PhoneVerificationState.verified:
      return '✅ Nomor ini sudah terverifikasi lewat Telegram di BantuSehat.';
    case PhoneVerificationState.unverified:
      return '⚠️ Nomor ini belum terverifikasi. Hubungkan Telegram di Pengaturan, lalu tekan "Verifikasi nomor" di bot.';
    case PhoneVerificationState.error:
      return 'Nomor belum bisa diperiksa sekarang. Coba lagi sebentar.';
    case PhoneVerificationState.idle:
      return '';
  }
}
