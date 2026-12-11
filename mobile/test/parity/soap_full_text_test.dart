import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/soap_entity.dart';
import 'package:healty_mobile/domain/services/soap_text_formatter.dart';

import 'parity_fixtures.dart';

List<String> _strings(Object? v) => List<String>.from(v as List? ?? const []);

SoapRecordEntity _record(Map<String, dynamic> r) {
  final p = r['patient'] as Map<String, dynamic>;
  final s = r['subjective'] as Map<String, dynamic>;
  final o = r['objective'] as Map<String, dynamic>;
  final a = r['assessment'] as Map<String, dynamic>;
  final plan = r['plan'] as Map<String, dynamic>;
  return SoapRecordEntity(
    recordId: r['recordId'] as String,
    recordNumber: r['recordNumber'] as String,
    createdAt: r['createdAt'] as String,
    patient: PatientProfileEntity(
      fullName: p['fullName'] as String,
      maskedNik: p['maskedNik'] as String,
      gender: p['gender'] as String,
      ageYears: p['ageYears'] as int?,
    ),
    subjective: SoapSubjectiveEntity(
      chiefComplaint: s['chiefComplaint'] as String,
      durationDays: s['durationDays'] as int?,
      painScale: s['painScale'] as int?,
      consultationSummary: s['consultationSummary'] as String?,
    ),
    objective: SoapObjectiveEntity(
      labFindings: _strings(o['labFindings']),
      skinFindings: _strings(o['skinFindings']),
      woundFindings: _strings(o['woundFindings']),
      summary: o['summary'] as String,
    ),
    assessment: SoapAssessmentEntity(
      primaryDiagnoses: _strings(a['primaryDiagnoses']),
      icd10Codes: _strings(a['icd10Codes']),
      clinicalImpression: a['clinicalImpression'] as String,
    ),
    plan: SoapPlanEntity(
      referralRecommendation: plan['referralRecommendation'] as String,
      nearestReferralFacility: plan['nearestReferralFacility'] as String?,
      suggestedMedications: _strings(plan['suggestedMedications']),
      firstAidAction: plan['firstAidAction'] as String,
    ),
    digitalSignatureSha256: r['digitalSignatureSha256'] as String,
    verificationQrUrl: r['verificationQrUrl'] as String,
    permenkesStandard: r['legalDisclaimer'] as String,
    regularMedications: _strings(r['regularMedications']),
    unifiedSummary: r['unifiedSummary'] as String? ?? '',
    version: r['version'] as num? ?? 1,
    aiStatus: r['aiStatus'] as String? ?? 'template',
    entries: [
      for (final e in (r['entries'] as List? ?? const []).cast<Map<String, dynamic>>())
        SoapEntryEntity(
          entryId: e['entryId'] as String,
          createdAt: e['createdAt'] as String,
          subjectiveNarrative: e['subjectiveNarrative'] as String,
          objectiveNarrative: e['objectiveNarrative'] as String,
          assessmentNarrative: e['assessmentNarrative'] as String,
          planNarrative: e['planNarrative'] as String,
          aiStatus: e['aiStatus'] as String,
        ),
    ],
  );
}

void main() {
  group('paritas teks lengkap SOAP', () {
    for (final c in loadParityCases('soap_full_text')) {
      test('${c.file}: ${c.description}', () {
        final input = c.input as Map<String, dynamic>;
        expect(input['timezone'], 'UTC');
        expect(
          formatSoapFullText(
            _record(input['record'] as Map<String, dynamic>),
            toZone: (d) => d.toUtc(),
          ),
          c.expected,
        );
      });
    }
  });

  test('isSha256Valid', () {
    expect(isSha256Valid(' ${'a' * 64} '), isTrue);
    expect(isSha256Valid('a' * 63), isFalse);
    expect(isSha256Valid(''), isFalse);
  });
}
