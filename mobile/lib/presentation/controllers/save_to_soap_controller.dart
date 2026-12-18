import 'package:flutter/foundation.dart';

import '../../domain/services/soap_timeline.dart';
import '../../core/network/api_client.dart';
import '../../domain/entities/soap_entity.dart';
import '../../domain/entities/soap_save_entities.dart';
import '../../domain/repositories/i_soap_save_repository.dart';

/// Logika dialog "Simpan ke Catatan SOAP" web, satu instance per sheet.
class SaveToSoapController extends ChangeNotifier {
  SaveToSoapController({
    required this.repository,
    required this.sources,
    this.onSaved,
  }) : _manualNote = sources.manualNote ?? '';

  static const missingTargetMessage =
      'Pilih dokumen SOAP tujuan terlebih dahulu.';
  static const loadFallbackMessage = 'Gagal memuat pratinjau data klinis.';
  static const saveFallbackMessage = 'Dokumen SOAP belum berhasil disimpan.';

  final ISoapSaveRepository repository;
  final SoapSources sources;

  /// Dipanggil setelah rekam tersimpan, untuk menautkannya ke jurnal aktif.
  final void Function(String recordId)? onSaved;

  SoapSaveMode _mode = SoapSaveMode.newRecord;
  String? _targetRecordId;
  String _manualNote;
  bool _loading = false;
  bool _saving = false;
  String? _error;
  SoapSavedRecord? _saved;
  SoapEvidencePreview? _evidence;
  List<SoapHistoryItemEntity> _history = const [];
  bool _disposed = false;

  SoapSaveMode get mode => _mode;
  String? get targetRecordId => _targetRecordId;
  String get manualNote => _manualNote;
  bool get loading => _loading;
  bool get saving => _saving;
  String? get error => _error;
  SoapSavedRecord? get saved => _saved;
  SoapEvidencePreview? get evidence => _evidence;
  List<SoapHistoryItemEntity> get history => _history;

  Future<void> load() async {
    _loading = true;
    _error = null;
    _saved = null;
    _manualNote = sources.manualNote ?? '';
    _notify();
    try {
      final results = await Future.wait<Object>([
        repository.listHistory().catchError(
          (_) => const <SoapHistoryItemEntity>[],
        ),
        repository.previewEvidence(sources),
      ]);
      _history = results[0] as List<SoapHistoryItemEntity>;
      _evidence = results[1] as SoapEvidencePreview;
      final sameDay = findSameDayRecord(_history, DateTime.now());
      if (sameDay != null) {
        _mode = SoapSaveMode.append;
        _targetRecordId = sameDay.recordId;
      } else {
        _mode = SoapSaveMode.newRecord;
        _targetRecordId = null;
      }
    } catch (error) {
      _error = _messageOf(error, loadFallbackMessage);
    } finally {
      _loading = false;
      _notify();
    }
  }

  void selectMode(SoapSaveMode mode) {
    if (mode == SoapSaveMode.append && _history.isEmpty) return;
    _mode = mode;
    _notify();
  }

  void selectTarget(String id) {
    _targetRecordId = id;
    _notify();
  }

  void setManualNote(String value) {
    _manualNote = value;
  }

  Future<void> save() async {
    if (_saving) return;
    if (_mode == SoapSaveMode.append &&
        (_targetRecordId == null || _targetRecordId!.isEmpty)) {
      _error = missingTargetMessage;
      _notify();
      return;
    }
    _saving = true;
    _error = null;
    _notify();
    try {
      _saved = await repository.save(
        buildSoapSaveBody(
          mode: _mode,
          targetRecordId: _targetRecordId,
          sources: sources,
          manualNote: _manualNote,
        ),
      );
      final savedId = _saved?.recordId;
      if (savedId != null && savedId.isNotEmpty) onSaved?.call(savedId);
    } catch (error) {
      _error = _messageOf(error, saveFallbackMessage);
    } finally {
      _saving = false;
      _notify();
    }
  }

  String _messageOf(Object error, String fallback) => switch (error) {
    ApiException(:final message) when message.trim().isNotEmpty => message,
    FormatException(:final message) when message.trim().isNotEmpty => message,
    _ => fallback,
  };

  void _notify() {
    if (!_disposed) notifyListeners();
  }

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }
}
