/// Teks galat kirim chat; port 1:1 `web/src/domain/chat/chat-send.ts`.
const chatSendFallbackError =
    'Pesan belum terkirim. Terjadi gangguan pada koneksi atau server.';
const chatConsentRequiredError =
    'Persetujuan privasi aktif diperlukan sebelum fitur kesehatan digunakan. Silakan buka halaman /consent untuk menyetujui pemrosesan data medis.';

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
