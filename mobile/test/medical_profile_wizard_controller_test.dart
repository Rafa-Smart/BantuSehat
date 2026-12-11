import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/medical_profile_entity.dart';
import 'package:healty_mobile/domain/repositories/i_medical_profile_repository.dart';
import 'package:healty_mobile/presentation/controllers/medical_profile_wizard_controller.dart';

class _Repo implements IMedicalProfileRepository {
  _Repo({this.needs = true, this.updateError});
  final bool needs;
  final Object? updateError;
  final updates = <Map<String, dynamic>>[];
  int skips = 0;

  @override
  Future<MedicalProfileEntity> get() async => MedicalProfileEntity(
    fullName: 'Budi',
    gender: 'male',
    allergies: const ['Debu'],
    nik: '3201',
    needsOnboarding: needs,
  );

  @override
  Future<void> skip() async => skips++;

  @override
  Future<List<String>> suggest(String kind, {String query = '', int limit = 12}) async => const [];

  @override
  Future<MedicalProfileEntity> update(Map<String, dynamic> payload) async {
    updates.add(payload);
    if (updateError != null) throw updateError!;
    return const MedicalProfileEntity(needsOnboarding: false);
  }
}

void main() {
  test('load: needs_onboarding false → false', () async {
    final c = MedicalProfileWizardController(repository: _Repo(needs: false));
    expect(await c.load(), isFalse);
  });

  test('load mengisi draft dari profil', () async {
    final c = MedicalProfileWizardController(repository: _Repo());
    expect(await c.load(), isTrue);
    expect(c.draft.fullName, 'Budi');
    expect(c.draft.gender, 'male');
    expect(c.draft.allergies, ['Debu']);
    expect(c.loading, isFalse);
  });

  test('next/back dibatasi 0..6, judul dari web', () async {
    final c = MedicalProfileWizardController(repository: _Repo());
    await c.load();
    c.back();
    expect(c.step, 0);
    for (var i = 0; i < 6; i++) {
      c.next();
    }
    expect(c.step, 6);
    expect(MedicalProfileWizardController.stepMeta[6].title, 'Obat yang rutin dikonsumsi?');
  });

  test('finish dengan isian → update dengan nik awal', () async {
    final repo = _Repo();
    final c = MedicalProfileWizardController(repository: repo);
    await c.load();
    expect(await c.finish(), isTrue);
    expect(repo.updates.single['nik'], '3201');
    expect(repo.updates.single['full_name'], 'Budi');
    expect(repo.skips, 0);
  });

  test('finish tanpa isian → skip', () async {
    final repo = _Repo();
    final c = MedicalProfileWizardController(repository: repo);
    await c.load();
    c.updateDraft((d) => d.copyWith(fullName: '', gender: '', allergies: const []));
    expect(await c.finish(), isTrue);
    expect(repo.skips, 1);
    expect(repo.updates, isEmpty);
  });

  test('finish gagal → error, tetap di wizard', () async {
    final c = MedicalProfileWizardController(repository: _Repo(updateError: StateError('x')));
    await c.load();
    expect(await c.finish(), isFalse);
    expect(c.error, 'Gagal menyimpan profil medis.');
    expect(c.busy, isFalse);
  });

  test('skipAll memanggil skip', () async {
    final repo = _Repo();
    final c = MedicalProfileWizardController(repository: repo);
    await c.load();
    await c.skipAll();
    expect(repo.skips, 1);
  });
}
