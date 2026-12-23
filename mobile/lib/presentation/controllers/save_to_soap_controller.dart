import 'package:flutter/foundation.dart';

import '../../domain/services/soap_timeline.dart';
import '../../core/network/api_client.dart';
import '../../domain/entities/soap_entity.dart';
import '../../domain/entities/soap_save_entities.dart';
import '../../domain/entities/soap_group_entity.dart';
import '../../domain/repositories/i_soap_group_repository.dart';
import '../../domain/repositories/i_soap_save_repository.dart';
import '../../domain/services/soap_group_rules.dart';

/// Logika dialog "Simpan ke Catatan SOAP" web, satu instance per sheet.
class SaveToSoapController extends ChangeNotifier {
  SaveToSoapController({
    required this.repository,
    required this.sources,
    this.onSaved,
    this.groupRepository,
  }) : _manualNote = sources.manualNote ?? '';

  static const missingTargetMessage =
      'Pilih dokumen SOAP tujuan terlebih dahulu.';
  static const loadFallbackMessage = 'Gagal memuat pratinjau data klinis.';
  static const saveFallbackMessage = 'Dokumen SOAP belum berhasil disimpan.';

  final ISoapSaveRepository repository;
  final SoapSources sources;

  /// Sumber daftar grup untuk pilihan "Grup Catatan". Null berarti tanpa pilihan grup.
  final ISoapGroupRepository? groupRepository;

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
  List<SoapGroupEntity> _groups = const [];

  /// Null = default (otomatis dari keluhan, atau tetap di grup sekarang saat menambah SOAP lama).
  SoapGroupTarget? _groupTarget;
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
  List<SoapGroupEntity> get groups => _groups;
  SoapGroupTarget? get groupTarget => _groupTarget;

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
      _groups = await _loadGroups();
      _groupTarget = null;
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

  /// Pilihan grup dari dropdown: null = default, grup yang ada, atau grup baru (nama diisi lewat [setNewGroupName]).
  void selectGroup(SoapGroupTarget? target) {
    _groupTarget = target;
    _notify();
  }

  void setNewGroupName(String name) {
    _groupTarget = SoapGroupTargetNew(name);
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
    final target = _groupTarget;
    if (target is SoapGroupTargetNew) {
      final groupError = validateSoapGroupName(target.name);
      if (groupError != null) {
        _error = groupError;
        _notify();
        return;
      }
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
          groupTarget: target is SoapGroupTargetNew
              ? SoapGroupTargetNew(normalizeSoapLabel(target.name))
              : target,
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

  Future<List<SoapGroupEntity>> _loadGroups() async {
    final repo = groupRepository;
    if (repo == null) return const [];
    try {
      return (await repo.listGroups()).groups;
    } catch (_) {
      // Pilihan grup cukup kosong bila gagal dimuat; simpan SOAP tetap berjalan.
      return const [];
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
