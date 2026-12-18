import '../entities/soap_group_entity.dart';
import '../repositories/i_soap_group_repository.dart';
import '../services/soap_group_rules.dart';

/// Kesalahan input yang bisa langsung ditampilkan ke pasien.
class SoapGroupValidationException implements Exception {
  const SoapGroupValidationException(this.message);

  final String message;

  @override
  String toString() => message;
}

/// Validasi di sisi domain sebelum permintaan dikirim. Server tetap memvalidasi ulang.
class ManageSoapGroupsUseCase {
  const ManageSoapGroupsUseCase(this._groups);

  final ISoapGroupRepository _groups;

  Future<SoapGroupListEntity> listGroups() => _groups.listGroups();

  Future<({String id, String name})> createGroup(String name) {
    _requireValidName(name);
    return _groups.createGroup(normalizeSoapLabel(name));
  }

  Future<void> renameGroup(String groupId, String name) {
    _requireValidName(name);
    return _groups.renameGroup(groupId, normalizeSoapLabel(name));
  }

  Future<void> renameRecord(String recordId, String title) {
    final error = validateSoapRecordTitle(title);
    if (error != null) throw SoapGroupValidationException(error);
    return _groups.renameRecord(recordId, normalizeSoapLabel(title));
  }

  Future<void> moveRecord(String recordId, SoapGroupTarget target) {
    if (target is SoapGroupTargetNew) {
      _requireValidName(target.name);
      return _groups.moveRecord(
        recordId,
        SoapGroupTargetNew(normalizeSoapLabel(target.name)),
      );
    }
    return _groups.moveRecord(recordId, target);
  }

  void _requireValidName(String name) {
    final error = validateSoapGroupName(name);
    if (error != null) throw SoapGroupValidationException(error);
  }
}
