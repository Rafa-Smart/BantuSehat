import '../../core/network/api_client.dart';
import '../../core/network/api_endpoints.dart';
import '../../domain/entities/soap_group_entity.dart';
import '../../domain/repositories/i_soap_delete_repository.dart';
import '../../domain/repositories/i_soap_group_repository.dart';
import '../mappers/soap_group_mapper.dart';

class SoapGroupRepositoryImpl
    implements ISoapGroupRepository, ISoapDeleteRepository {
  SoapGroupRepositoryImpl(this._client);

  final ApiClient _client;

  String get _base => '${ApiEndpoints.baseUrl}/soap';

  @override
  Future<SoapGroupListEntity> listGroups() async {
    final response = await _client.get('$_base/groups', authenticated: true);
    return parseSoapGroupList(response);
  }

  @override
  Future<({String id, String name})> createGroup(String name) async {
    final response = await _client.post(
      '$_base/groups',
      authenticated: true,
      body: {'name': name},
    );
    final id = response is Map ? response['id'] : null;
    if (id is! String || id.isEmpty) {
      throw const FormatException('Grup SOAP tidak valid.');
    }
    return (id: id, name: name);
  }

  @override
  Future<void> renameGroup(String groupId, String name) async {
    await _client.patch(
      '$_base/groups/$groupId',
      authenticated: true,
      body: {'name': name},
    );
  }

  @override
  Future<void> renameRecord(String recordId, String title) async {
    await _client.patch(
      '$_base/records/$recordId/title',
      authenticated: true,
      body: {'title': title},
    );
  }

  @override
  Future<void> deleteRecord(String recordId) async {
    await _client.delete(
      '${ApiEndpoints.baseUrl}/notes/soap/$recordId',
      authenticated: true,
    );
  }

  @override
  Future<void> deleteGroup(String groupId) async {
    await _client.delete(
      '${ApiEndpoints.baseUrl}/notes/soap-groups/$groupId',
      authenticated: true,
    );
  }

  @override
  Future<void> moveRecord(String recordId, SoapGroupTarget target) async {
    final body = switch (target) {
      SoapGroupTargetExisting(:final groupId) => {'group_id': groupId},
      SoapGroupTargetNew(:final name) => {'new_group_name': name},
      SoapGroupTargetNone() => throw ArgumentError(
        'Tanpa grup tidak memindahkan catatan. Pilih grup dulu.',
      ),
    };
    await _client.put(
      '$_base/records/$recordId/group',
      authenticated: true,
      body: body,
    );
  }
}
