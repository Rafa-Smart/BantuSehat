import 'dart:io';

import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';

import '../../domain/repositories/i_file_share_service.dart';

/// Menulis berkas ke direktori sementara aplikasi lalu membuka menu berbagi
/// Android (simpan ke Files/Drive, kirim WhatsApp/email, cetak via aplikasi lain).
class FileShareService implements IFileShareService {
  @override
  Future<void> shareTextFile({
    required String filename,
    required String content,
    required String mimeType,
    String? subject,
  }) async {
    final safeName = filename.replaceAll(RegExp(r'[\\/]'), '_');
    final dir = await getTemporaryDirectory();
    final file = File('${dir.path}/$safeName');
    await file.writeAsString(content, flush: true);
    await SharePlus.instance.share(
      ShareParams(
        files: [XFile(file.path, mimeType: mimeType, name: safeName)],
        subject: subject,
        title: subject,
      ),
    );
  }

  @override
  Future<void> shareText({required String text, String? subject}) async {
    await SharePlus.instance.share(
      ShareParams(text: text, subject: subject, title: subject),
    );
  }
}
