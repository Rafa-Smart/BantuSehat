import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/soap_entity.dart';
import 'package:healty_mobile/domain/entities/soap_save_entities.dart';
import 'package:healty_mobile/domain/repositories/i_soap_save_repository.dart';
import 'package:healty_mobile/presentation/controllers/save_to_soap_controller.dart';

const _emptyEvidence = SoapEvidencePreview(
  profile: SoapEvidenceProfile(),
  items: [],
  completeness: [],
);

class _FakeRepo implements ISoapSaveRepository {
  _FakeRepo({this.history = const [], this.historyFails = false, this.saveError});

  final List<SoapHistoryItemEntity> history;
  final bool historyFails;
  final Object? saveError;
  final bodies = <Map<String, dynamic>>[];

  @override
  Future<List<SoapHistoryItemEntity>> listHistory() async {
    if (historyFails) throw StateError('x');
    return history;
  }

  @override
  Future<SoapEvidencePreview> previewEvidence(SoapSources sources) async => _emptyEvidence;

  @override
  Future<SoapSavedRecord> save(Map<String, dynamic> body) async {
    bodies.add(body);
    if (saveError != null) throw saveError!;
    return const SoapSavedRecord(recordId: 'r-new', recordNumber: 'RME-9', version: 2, aiStatus: 'ai');
  }
}

const _h = SoapHistoryItemEntity(
  recordId: 'r-1',
  recordNumber: 'RME-1',
  createdAt: '2026-12-01T00:00:00Z',
  chiefComplaint: 'Demam',
  clinicalSummary: '',
);

void main() {
  const sources = SoapSources(consultationId: 'c-1', manualNote: 'awal');

  test('riwayat hari ini → default append ke catatan hari ini', () async {
    final today = SoapHistoryItemEntity(
      recordId: 'r-today',
      recordNumber: 'RME-2',
      createdAt: DateTime.now().toUtc().toIso8601String(),
      chiefComplaint: 'Demam',
      clinicalSummary: '',
    );
    final c = SaveToSoapController(repository: _FakeRepo(history: [_h, today]), sources: sources);
    await c.load();
    expect(c.mode, SoapSaveMode.append);
    expect(c.targetRecordId, 'r-today');
    expect(c.manualNote, 'awal');
    expect(c.evidence, isNotNull);
  });

  test('riwayat hanya dari hari lain → default catatan baru', () async {
    final c = SaveToSoapController(repository: _FakeRepo(history: [_h]), sources: sources);
    await c.load();
    expect(c.mode, SoapSaveMode.newRecord);
    expect(c.targetRecordId, isNull);
  });

  test('append tidak bisa dipilih tanpa riwayat', () async {
    final c = SaveToSoapController(repository: _FakeRepo(), sources: sources);
    await c.load();
    c.selectMode(SoapSaveMode.append);
    expect(c.mode, SoapSaveMode.newRecord);
  });

  test('riwayat gagal dimuat → daftar kosong, mode new', () async {
    final c = SaveToSoapController(repository: _FakeRepo(historyFails: true), sources: sources);
    await c.load();
    expect(c.history, isEmpty);
    expect(c.mode, SoapSaveMode.newRecord);
    expect(c.error, isNull);
  });

  test('append tanpa target → pesan web, tidak menyimpan', () async {
    final repo = _FakeRepo(history: [_h]);
    final c = SaveToSoapController(repository: repo, sources: sources);
    await c.load();
    c.selectMode(SoapSaveMode.append);
    c.selectTarget('');
    await c.save();
    expect(c.error, 'Pilih dokumen SOAP tujuan terlebih dahulu.');
    expect(repo.bodies, isEmpty);
  });

  test('simpan new mengirim body web dan menyimpan hasil', () async {
    final repo = _FakeRepo();
    final c = SaveToSoapController(repository: repo, sources: sources);
    await c.load();
    c.setManualNote('  baru  ');
    await c.save();
    expect(repo.bodies.single, {
      'mode': 'new',
      'sources': {'consultation_id': 'c-1', 'manual_note': 'baru'},
    });
    expect(c.saved?.recordNumber, 'RME-9');
    expect(c.saving, isFalse);
  });

  test('gagal simpan → pesan bawaan', () async {
    final c = SaveToSoapController(
      repository: _FakeRepo(saveError: StateError('x')),
      sources: sources,
    );
    await c.load();
    await c.save();
    expect(c.error, 'Dokumen SOAP belum berhasil disimpan.');
    expect(c.saved, isNull);
  });
}
