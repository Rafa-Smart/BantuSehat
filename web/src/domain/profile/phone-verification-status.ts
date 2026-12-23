/** Status verifikasi nomor HP pada wizard profil (sumber: POST /sos/validate-phone). */

export type PhoneVerificationState = 'idle' | 'verified' | 'unverified' | 'error';

/** Pemeriksaan hanya dijalankan bila nomor cukup panjang (minimal 8 digit). */
export function isPhoneCandidate(phone: string): boolean {
  return phone.replace(/\D/g, '').length >= 8;
}

export function phoneVerificationCopy(state: PhoneVerificationState): string {
  switch (state) {
    case 'verified':
      return '✅ Nomor ini sudah terverifikasi lewat Telegram di BantuSehat.';
    case 'unverified':
      return '⚠️ Nomor ini belum terverifikasi. Hubungkan Telegram di Pengaturan, lalu tekan "Verifikasi nomor" di bot.';
    case 'error':
      return 'Nomor belum bisa diperiksa sekarang. Coba lagi sebentar.';
    default:
      return '';
  }
}
