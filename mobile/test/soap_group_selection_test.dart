import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/soap_entity.dart';
import 'package:healty_mobile/domain/entities/soap_group_entity.dart';
import 'package:healty_mobile/domain/entities/soap_save_entities.dart';
import 'package:healty_mobile/domain/repositories/i_soap_group_repository.dart';
import 'package:healty_mobile/domain/repositories/i_soap_save_repository.dart';
import 'package:healty_mobile/domain/services/soap_group_rules.dart';
import 'package:healty_mobile/presentation/controllers/save_to_soap_controller.dart';

const _sources = SoapSources();

const _emptyEvidence = SoapEvidencePreview(
  profile: SoapEvidenceProfile(),
  items: [],
  completeness: [],
);

class _SaveRepo implements ISoapSaveRepository {
  final bodies = <Map<String, dynamic>>[];

  @override
  Future<SoapEvidencePreview> previewEvidence(SoapSources sources) async =>
      _emptyEvidence;

  @override
  Future<List<SoapHistoryItemEntity>> listHistory() async => const [];

  @override
  Future<SoapSavedRecord> save(Map<String, dynamic> body) async {
    bodies.add(body);
    throw StateError('tidak dipakai di tes ini');
  }
}

class _GroupRepo implements ISoapGroupRepository {
  _GroupRepo(this.groups);

  final List<SoapGroupEntity> groups;

  @override
  Future<SoapGroupListEntity> listGroups() async =>
      SoapGroupListEntity(groups: groups, ungrouped: const []);

  @override
  Future<({String id, String name})> createGroup(String name) async =>
      (id: 'new', name: name);

  @override
  Future<void> renameGroup(String groupId, String name) async {}

  @override
  Future<void> renameRecord(String recordId, String title) async {}

  @override
  Future<void> moveRecord(String recordId, SoapGroupTarget target) async {}
}

void main() {
  test('toggle menambah lalu melepas dan berhenti di batas chat', () {
    expect(toggleSoapGroupSelection(const [], 'g-1'), ['g-1']);
    expect(toggleSoapGroupSelection(const ['g-1', 'g-2'], 'g-1'), ['g-2']);
    final full = [for (var i = 0; i < soapGroupsChatLimit; i++) 'g-$i'];
    expect(toggleSoapGroupSelection(full, 'extra'), hasLength(soapGroupsChatLimit));
  });

  test('body simpan tanpa pilihan grup tidak membawa field grup', () {
    final body = buildSoapSaveBody(
      mode: SoapSaveMode.newRecord,
      sources: _sources,
      manualNote: '',
    );
    expect(body.containsKey('group_id'), isFalse);
    expect(body.containsKey('new_group_name'), isFalse);
  });

  test('body simpan membawa group_id atau new_group_name sesuai pilihan', () {
    final existing = buildSoapSaveBody(
      mode: SoapSaveMode.newRecord,
      sources: _sources,
      manualNote: '',
      groupTarget: const SoapGroupTargetExisting('g-1'),
    );
    expect(existing['group_id'], 'g-1');

    final created = buildSoapSaveBody(
      mode: SoapSaveMode.newRecord,
      sources: _sources,
      manualNote: '',
      groupTarget: const SoapGroupTargetNew('Luka jatuh'),
    );
    expect(created['new_group_name'], 'Luka jatuh');
  });

  test('controller memuat grup dan menolak nama grup baru yang kosong', () async {
    final repo = _SaveRepo();
    final controller = SaveToSoapController(
      repository: repo,
      sources: _sources,
      groupRepository: _GroupRepo(const [
        SoapGroupEntity(id: 'g-1', name: 'Luka jatuh', createdAt: '', records: []),
      ]),
    );
    await controller.load();
    expect(controller.groups.single.name, 'Luka jatuh');

    controller.selectGroup(const SoapGroupTargetNew('   '));
    await controller.save();
    expect(controller.error, 'Nama grup tidak boleh kosong.');
    expect(repo.bodies, isEmpty);
  });

  test('controller mengirim grup yang dipilih ke body simpan', () async {
    final repo = _SaveRepo();
    final controller = SaveToSoapController(
      repository: repo,
      sources: _sources,
      groupRepository: _GroupRepo(const []),
    );
    await controller.load();
    controller.selectGroup(const SoapGroupTargetNew('  Demam  tinggi '));
    await controller.save();
    expect(repo.bodies.single['new_group_name'], 'Demam tinggi');
  });
}
