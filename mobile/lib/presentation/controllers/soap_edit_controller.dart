import 'package:flutter/foundation.dart';

import '../../domain/entities/soap_entity.dart';
import '../../domain/repositories/i_soap_edit_repository.dart';

/// Edit isi catatan SOAP dan kesimpulan ulang untuk satu catatan.
/// [onUpdated] menerima catatan hasil server (versi dan segel sudah baru).
class SoapEditController extends ChangeNotifier {
  SoapEditController({required this.repository, required this.onUpdated});

  static const failedMessage = 'Catatan belum berhasil diperbarui. Coba lagi.';

  final ISoapEditRepository repository;
  final ValueChanged<SoapRecordEntity> onUpdated;

  bool _busy = false;
  String? _error;

  bool get busy => _busy;
  String? get error => _error;

  void dismissError() {
    _error = null;
    notifyListeners();
  }

  Future<bool> save(String recordId, SoapSectionEdits edits) =>
      _run(() => repository.editSections(recordId, edits));

  Future<bool> regenerate(String recordId) =>
      _run(() => repository.regenerateAssessment(recordId));

  Future<bool> _run(Future<SoapRecordEntity> Function() action) async {
    if (_busy) return false;
    _busy = true;
    _error = null;
    notifyListeners();
    try {
      onUpdated(await action());
      return true;
    } catch (e) {
      _error = failedMessage;
      return false;
    } finally {
      _busy = false;
      notifyListeners();
    }
  }
}
