import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/mappers/soap_section_extras_mapper.dart';
import 'package:healty_mobile/domain/entities/soap_entity.dart';
import 'package:healty_mobile/domain/repositories/i_soap_edit_repository.dart';
import 'package:healty_mobile/presentation/controllers/soap_edit_controller.dart';
import 'package:healty_mobile/presentation/widgets/soap/soap_source_blocks.dart';

SoapRecordEntity _record() => const SoapRecordEntity(
  recordId: 'r1',
  createdAt: '2026-12-01T10:00:00Z',
  patient: PatientProfileEntity(
    fullName: 'Budi',
    maskedNik: 'x',
    gender: 'L',
    ageYears: 30,
  ),
  subjective: SoapSubjectiveEntity(
    chiefComplaint: 'Pusing',
    durationDays: null,
    painScale: null,
  ),
  objective: SoapObjectiveEntity(
    labFindings: [],
    skinFindings: [],
    woundFindings: [],
    summary: '',
  ),
  assessment: SoapAssessmentEntity(
    primaryDiagnoses: [],
    icd10Codes: [],
    clinicalImpression: '',
  ),
  plan: SoapPlanEntity(
    referralRecommendation: '',
    suggestedMedications: [],
    firstAidAction: '',
  ),
  digitalSignatureSha256: '',
  verificationQrUrl: '',
  permenkesStandard: '',
);

class _FakeRepo implements ISoapEditRepository {
  _FakeRepo({this.fail = false});
  final bool fail;
  int regenerated = 0;

  @override
  Future<SoapRecordEntity> editSections(String id, SoapSectionEdits e) async {
    if (fail) throw Exception('x');
    return _record();
  }

  @override
  Future<SoapRecordEntity> regenerateAssessment(String id) async {
    regenerated++;
    if (fail) throw Exception('x');
    return _record();
  }
}

void main() {
  test('mapper membaca tanya-jawab dan pemeriksaan terstruktur', () {
    final qa = mapSoapQa([
      {'question': 'Demam?', 'answer': 'Ya'},
      {'question': '', 'answer': 'x'},
    ]);
    expect(qa.length, 1);
    final exams = mapSoapExams([
      {
        'title': 'Tensi',
        'status': 'perhatian',
        'lines': ['120/80'],
        'metrics': [
          {'label': 'Sistolik', 'value': '120'},
        ],
      },
      {'title': ''},
    ]);
    expect(exams.single.status, 'perhatian');
    expect(exams.single.metrics.single.value, '120');
    expect(mapSoapQa(null), isEmpty);
  });

  testWidgets('QA dan kartu pemeriksaan tampil', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: Column(
            children: const [
              SoapQaList(
                items: [SoapQaEntity(question: 'Demam?', answer: 'Ya')],
              ),
              SoapExamCards(
                exams: [
                  SoapExamEntity(title: 'Detak Jantung', status: 'normal'),
                ],
              ),
            ],
          ),
        ),
      ),
    );
    expect(find.text('1. Demam?'), findsOneWidget);
    expect(find.text('Detak Jantung'), findsOneWidget);
    expect(find.text('Normal'), findsOneWidget);
  });

  test('controller: sukses memanggil onUpdated, gagal memberi pesan', () async {
    SoapRecordEntity? got;
    final ok = SoapEditController(
      repository: _FakeRepo(),
      onUpdated: (r) => got = r,
    );
    expect(await ok.regenerate('r1'), isTrue);
    expect(got?.recordId, 'r1');
    final bad = SoapEditController(
      repository: _FakeRepo(fail: true),
      onUpdated: (_) {},
    );
    expect(
      await bad.save('r1', const SoapSectionEdits(clinicalSummary: 'a')),
      isFalse,
    );
    expect(bad.error, SoapEditController.failedMessage);
  });
}
