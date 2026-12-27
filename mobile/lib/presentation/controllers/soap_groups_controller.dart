import 'package:flutter/foundation.dart';

import '../../core/network/api_client.dart';
import '../../domain/entities/soap_group_entity.dart';
import '../../domain/usecases/delete_soap_notes_usecase.dart';
import '../../domain/usecases/manage_soap_groups_usecase.dart';

/// State layar grup SOAP. Setiap perubahan memuat ulang daftar dari server.
class SoapGroupsController extends ChangeNotifier {
  SoapGroupsController({required this.useCase, this.deleteNotes});

  static const loadFailedMessage = 'Grup SOAP belum dapat dimuat.';
  static const actionFailedMessage = 'Permintaan grup SOAP gagal. Coba lagi.';

  final ManageSoapGroupsUseCase useCase;

  /// Hapus catatan/grup; null bila belum dipasang (tombol hapus tidak berfungsi).
  final DeleteSoapNotesUseCase? deleteNotes;

  SoapGroupListEntity _list = SoapGroupListEntity.empty;
  bool _loading = true;
  bool _busy = false;
  String? _error;

  List<SoapGroupEntity> get groups => _list.groups;
  List<SoapGroupRecordEntity> get ungrouped => _list.ungrouped;
  bool get loading => _loading;
  bool get busy => _busy;
  String? get error => _error;

  Future<void> load() async {
    _loading = true;
    notifyListeners();
    try {
      _list = await useCase.listGroups();
      _error = null;
    } catch (e) {
      _error = _messageOf(e, loadFailedMessage);
    } finally {
      _loading = false;
      notifyListeners();
    }
  }

  Future<bool> createGroup(String name) =>
      _runAction(() async => useCase.createGroup(name));

  Future<bool> renameGroup(String groupId, String name) =>
      _runAction(() => useCase.renameGroup(groupId, name));

  Future<bool> renameRecord(String recordId, String title) =>
      _runAction(() => useCase.renameRecord(recordId, title));

  Future<bool> moveRecord(String recordId, SoapGroupTarget target) =>
      _runAction(() => useCase.moveRecord(recordId, target));

  Future<bool> deleteRecord(String recordId) {
    final deleter = deleteNotes;
    if (deleter == null) return Future.value(false);
    return _runAction(() => deleter.deleteRecord(recordId));
  }

  Future<bool> deleteGroup(String groupId) {
    final deleter = deleteNotes;
    if (deleter == null) return Future.value(false);
    return _runAction(() => deleter.deleteGroup(groupId));
  }

  void dismissError() {
    _error = null;
    notifyListeners();
  }

  /// Menjalankan aksi lalu memuat ulang. Mengembalikan false bila gagal.
  Future<bool> _runAction(Future<Object?> Function() action) async {
    if (_busy) return false;
    _busy = true;
    _error = null;
    notifyListeners();
    try {
      await action();
      _list = await useCase.listGroups();
      return true;
    } catch (e) {
      _error = _messageOf(e, actionFailedMessage);
      return false;
    } finally {
      _busy = false;
      notifyListeners();
    }
  }

  static String _messageOf(Object error, String fallback) {
    if (error is SoapGroupValidationException) return error.message;
    if (error is ApiException && error.message.trim().isNotEmpty) {
      return error.message;
    }
    return fallback;
  }
}
