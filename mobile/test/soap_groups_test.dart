import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/mappers/soap_group_mapper.dart';
import 'package:healty_mobile/domain/entities/soap_group_entity.dart';
import 'package:healty_mobile/domain/repositories/i_soap_group_repository.dart';
import 'package:healty_mobile/domain/services/soap_group_rules.dart';
import 'package:healty_mobile/domain/usecases/manage_soap_groups_usecase.dart';
import 'package:healty_mobile/presentation/controllers/soap_groups_controller.dart';

Map<String, dynamic> rawList() => {
  'groups': [
    {
      'id': 'g-1',
      'name': 'Luka jatuh',
      'created_at': '2026-12-17T08:00:00Z',
      'records': [
        {
          'record_id': 'r-1',
          'record_number': 'RME-1',
          'created_at': '2026-12-17T08:00:00Z',
          'title': 'Hari pertama',
        },
      ],
    },
  ],
  'ungrouped': [
    {'record_id': 'r-2', 'record_number': 'RME-2', 'title': ''},
    {'record_number': 'tanpa-id'},
  ],
};

class _FakeGroups implements ISoapGroupRepository {
  final List<String> calls = [];
  SoapGroupListEntity list = SoapGroupListEntity.empty;
  Object? failWith;

  void _maybeFail() {
    if (failWith != null) throw failWith!;
  }

  @override
  Future<SoapGroupListEntity> listGroups() async {
    calls.add('list');
    _maybeFail();
    return list;
  }

  @override
  Future<({String id, String name})> createGroup(String name) async {
    calls.add('create:$name');
    _maybeFail();
    return (id: 'g-new', name: name);
  }

  @override
  Future<void> renameGroup(String groupId, String name) async {
    calls.add('rename-group:$groupId:$name');
    _maybeFail();
  }

  @override
  Future<void> renameRecord(String recordId, String title) async {
    calls.add('rename-record:$recordId:$title');
    _maybeFail();
  }

  @override
  Future<void> moveRecord(String recordId, SoapGroupTarget target) async {
    calls.add('move:$recordId:${target.runtimeType}');
    _maybeFail();
  }
}

void main() {
  group('soap group rules', () {
    test('normalizes spacing and enforces the name limit', () {
      expect(normalizeSoapLabel('  Luka   jatuh '), 'Luka jatuh');
      expect(validateSoapGroupName('   '), 'Nama grup tidak boleh kosong.');
      expect(
        validateSoapGroupName('x' * 81),
        'Nama grup maksimal 80 karakter.',
      );
      expect(validateSoapGroupName('Luka jatuh'), isNull);
    });

    test('enforces the record title limit', () {
      expect(
        validateSoapRecordTitle('x' * 121),
        'Judul catatan maksimal 120 karakter.',
      );
      expect(validateSoapRecordTitle('Hari ke-2'), isNull);
    });
  });

  group('parseSoapGroupList', () {
    test('maps snake_case payload and drops records without id', () {
      final list = parseSoapGroupList(rawList());
      expect(list.groups, hasLength(1));
      expect(list.groups.single.name, 'Luka jatuh');
      expect(list.groups.single.records.single.title, 'Hari pertama');
      expect(list.ungrouped, hasLength(1));
      expect(list.ungrouped.single.title, 'Catatan SOAP');
    });

    test('returns an empty list for invalid payloads', () {
      final empty = parseSoapGroupList(null);
      expect(empty.groups, isEmpty);
      expect(empty.ungrouped, isEmpty);
      expect(parseSoapGroupList({'groups': 'bukan-daftar'}).groups, isEmpty);
    });
  });

  group('ManageSoapGroupsUseCase', () {
    test('rejects an empty group name before calling the repository', () {
      final repo = _FakeGroups();
      final useCase = ManageSoapGroupsUseCase(repo);
      expect(
        () => useCase.createGroup('   '),
        throwsA(isA<SoapGroupValidationException>()),
      );
      expect(repo.calls, isEmpty);
    });

    test('sends the normalized name when renaming a group', () async {
      final repo = _FakeGroups();
      await ManageSoapGroupsUseCase(repo).renameGroup('g-1', '  Demam   tinggi ');
      expect(repo.calls, ['rename-group:g-1:Demam tinggi']);
    });

    test('validates a new target name when moving a record', () {
      final repo = _FakeGroups();
      final useCase = ManageSoapGroupsUseCase(repo);
      expect(
        () => useCase.moveRecord('r-2', const SoapGroupTargetNew('')),
        throwsA(isA<SoapGroupValidationException>()),
      );
    });
  });

  group('SoapGroupsController', () {
    test('load fills groups and reports no error', () async {
      final repo = _FakeGroups()..list = parseSoapGroupList(rawList());
      final controller = SoapGroupsController(
        useCase: ManageSoapGroupsUseCase(repo),
      );
      await controller.load();
      expect(controller.loading, isFalse);
      expect(controller.groups, hasLength(1));
      expect(controller.error, isNull);
    });

    test('a failed action keeps the message and returns false', () async {
      final repo = _FakeGroups()..failWith = StateError('boom');
      final controller = SoapGroupsController(
        useCase: ManageSoapGroupsUseCase(repo),
      );
      final ok = await controller.createGroup('Demam');
      expect(ok, isFalse);
      expect(controller.error, SoapGroupsController.actionFailedMessage);
      expect(controller.busy, isFalse);
    });

    test('a successful action reloads the list', () async {
      final repo = _FakeGroups();
      final controller = SoapGroupsController(
        useCase: ManageSoapGroupsUseCase(repo),
      );
      final ok = await controller.renameRecord('r-1', 'Hari kedua');
      expect(ok, isTrue);
      expect(repo.calls, ['rename-record:r-1:Hari kedua', 'list']);
    });
  });
}
