/// Teks galat kirim chat; port 1:1 `web/src/domain/chat/chat-send.ts`.
const chatSendFallbackError =
    'Pesan belum terkirim karena ada gangguan koneksi atau server. Silakan coba lagi.';
const chatConsentRequiredError =
    'Anda perlu menyetujui kebijakan privasi sebelum memakai fitur kesehatan. Buka halaman /consent untuk memberi persetujuan pengolahan data kesehatan Anda.';

/// [rawMessage] adalah pesan galat yang bisa ditampilkan (mis. `ApiException.message`),
/// atau null bila galat tidak membawa pesan; galat persetujuan/403 diganti teks persetujuan.
String resolveChatSendErrorText(String? rawMessage) {
  final message = (rawMessage == null || rawMessage.isEmpty)
      ? chatSendFallbackError
      : rawMessage;
  final lower = message.toLowerCase();
  final isConsent =
      lower.contains('persetujuan') ||
      lower.contains('privasi') ||
      lower.contains('403') ||
      lower.contains('forbidden');
  return isConsent ? chatConsentRequiredError : message;
}
