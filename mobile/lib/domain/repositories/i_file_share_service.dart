/// Membagikan berkas teks (mis. dokumen SOAP HTML) lewat menu berbagi sistem.
abstract interface class IFileShareService {
  Future<void> shareTextFile({
    required String filename,
    required String content,
    required String mimeType,
    String? subject,
  });
}
