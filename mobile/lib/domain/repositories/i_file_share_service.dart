/// Membagikan berkas teks (mis. dokumen SOAP HTML) lewat menu berbagi sistem,
/// atau pesan teks biasa (mis. undangan kontak darurat Telegram).
abstract interface class IFileShareService {
  Future<void> shareTextFile({
    required String filename,
    required String content,
    required String mimeType,
    String? subject,
  });

  Future<void> shareText({required String text, String? subject});
}
