import 'package:flutter/foundation.dart';

import '../../domain/repositories/i_file_share_service.dart';
import '../../domain/usecases/export_soap_record_usecase.dart';

/// "Ekspor Dokumen Resmi": backend hanya mengekspor HTML, jadi di Android
/// berkas .html dibagikan lewat menu berbagi (simpan, kirim, atau cetak).
class SoapDocumentController extends ChangeNotifier {
  SoapDocumentController({required this.exportUseCase, required this.share});

  static const exportFailedMessage = 'Gagal mengekspor dokumen rekam medis.';

  final ExportSoapRecordUseCase exportUseCase;
  final IFileShareService share;

  bool _busy = false;
  String? _error;

  bool get busy => _busy;
  String? get error => _error;

  Future<void> shareExport(String recordId) async {
    if (_busy) return;
    _busy = true;
    _error = null;
    notifyListeners();
    try {
      final exported = await exportUseCase.execute(recordId: recordId);
      final mime = (exported['mime_type'] as String? ?? 'text/html')
          .split(';')
          .first
          .trim();
      await share.shareTextFile(
        filename: exported['filename'] as String,
        content: exported['content'] as String,
        mimeType: mime.isEmpty ? 'text/html' : mime,
        subject: 'Dokumen Rekam Medis SOAP',
      );
    } catch (_) {
      _error = exportFailedMessage;
    } finally {
      _busy = false;
      notifyListeners();
    }
  }
}
