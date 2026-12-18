import '../entities/soap_group_entity.dart';

/// Kontrak grup SOAP. Implementasi ada di lapisan data.
abstract interface class ISoapGroupRepository {
  Future<SoapGroupListEntity> listGroups();

  Future<({String id, String name})> createGroup(String name);

  Future<void> renameGroup(String groupId, String name);

  Future<void> renameRecord(String recordId, String title);

  Future<void> moveRecord(String recordId, SoapGroupTarget target);
}
