import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/clinical_journey.dart';
import 'package:healty_mobile/domain/services/screening_chat_facts.dart';

void main() {
  group(
    'extractScreeningFactsForChat (paritas extractScreeningFactsForChat web)',
    () {
      test('mengubah jawaban menjadi fakta dengan label dan ringkasan', () {
        final facts = extractScreeningFactsForChat(
          {
            'q_hasil': ['Demam', 'Batuk'],
            'q_nyeri_kepala': true,
            'q_kosong': '',
          },
          questionLabels: {'q_hasil': 'Keluhan utama'},
        );
        expect(facts.answeredFacts.length, 2);
        expect(facts.answeredFacts[0].questionId, 'q_hasil');
        expect(facts.answeredFacts[0].label, 'Keluhan utama');
        expect(facts.answeredFacts[0].answerSummary, 'Demam, Batuk');
        expect(facts.answeredFacts[1].answerSummary, 'Ya');
        expect(facts.answeredFacts[1].label, isNull);
      });

      test('durasi dari kunci dan teks sesuai pola web', () {
        expect(
          extractScreeningFactsForChat({'durasi_gejala': 'lebih dari 1 minggu'})
              .knownDurationDays,
          7,
        );
        expect(
          extractScreeningFactsForChat({'durasi_gejala': '2 - 3 hari'})
              .knownDurationDays,
          2,
        );
        expect(
          extractScreeningFactsForChat({'lama_sakit': 5}).knownDurationDays,
          5,
        );
        expect(
          extractScreeningFactsForChat({'lainnya': 'Baru hari ini'})
              .knownDurationDays,
          0,
        );
      });

      test('skala nyeri hanya dari kunci nyeri, rentang 0-10', () {
        expect(
          extractScreeningFactsForChat({'skala_nyeri': 6}).knownPainScale,
          6,
        );
        expect(
          extractScreeningFactsForChat({'skala_nyeri': '8'}).knownPainScale,
          8,
        );
        expect(
          extractScreeningFactsForChat({'skala_nyeri': 12}).knownPainScale,
          isNull,
        );
        expect(
          extractScreeningFactsForChat({'pain_level': 4}).knownPainScale,
          4,
        );
        expect(
          extractScreeningFactsForChat({'suhu': 39}).knownPainScale,
          isNull,
        );
      });
    },
  );

  group('payload konteks chat', () {
    test('skrining menyertakan fakta, red flags, durasi, dan tab scan', () {
      final journey = ClinicalJourney(
        id: 'j1',
        updatedAt: DateTime.now(),
        screening: JourneyScreeningContext(
          moduleId: 'dengue',
          moduleTitle: 'Demam Berdarah',
          riskLevel: 'high',
          score: 8,
          summaryHighlight: 'Perlu pemeriksaan darah',
          redFlags: const ['Perdarahan gusi'],
          handoffTriggers: const ['lab', 'wound'],
          answeredFacts: const [
            JourneyAnsweredFact(
              questionId: 'q1',
              label: 'Demam',
              answerSummary: 'Ya',
            ),
          ],
          knownDurationDays: 3,
          knownPainScale: 5,
        ),
      );

      final payload = journey.toScreeningContextPayload()!;
      expect(payload['context_type'], 'screening');
      expect(payload['module_id'], 'dengue');
      expect(payload['red_flags'], ['Perdarahan gusi']);
      expect(payload['recommended_scan_tab'], 'lab');
      expect(payload['known_duration_days'], 3);
      expect(payload['known_pain_scale'], 5);
      expect(payload['answered_facts'], [
        {'question_id': 'q1', 'label': 'Demam', 'answer_summary': 'Ya'},
      ]);
    });

    test('konteks scan saja tetap mengirim daftar scan', () {
      final journey = ClinicalJourney(
        id: 'j2',
        updatedAt: DateTime.now(),
        scans: [
          JourneyScanItem(
            tab: 'derma',
            label: 'Ruam ringan',
            recordedAt: DateTime.now(),
          ),
        ],
      );
      final payload = journey.toScreeningContextPayload()!;
      expect(payload['context_type'], 'scanner');
      expect(payload['scans'], [
        {'tab': 'derma', 'label': 'Ruam ringan'},
      ]);
    });
  });

  group('penyimpanan perjalanan', () {
    test('JSON bolak-balik mempertahankan konteks skrining dan scan', () {
      final original = ClinicalJourney(
        id: 'j3',
        updatedAt: DateTime.utc(2026, 12, 10, 8),
        screening: const JourneyScreeningContext(
          moduleId: 'tbc',
          moduleTitle: 'TBC',
          riskLevel: 'medium',
          score: 4,
          summaryHighlight: 'Waspada',
          recordId: 'rec-9',
          answeredFacts: [
            JourneyAnsweredFact(questionId: 'batuk', answerSummary: 'Ya'),
          ],
          knownDurationDays: 14,
        ),
        scans: [
          JourneyScanItem(
            tab: 'lab',
            label: 'Hb rendah',
            urgency: 'urgent',
            recordedAt: DateTime.utc(2026, 12, 10, 9),
          ),
        ],
      );

      final restored = ClinicalJourney.fromJson(original.toJson());
      expect(restored.id, 'j3');
      expect(restored.screening!.recordId, 'rec-9');
      expect(restored.screening!.answeredFacts.single.answerSummary, 'Ya');
      expect(restored.screening!.knownDurationDays, 14);
      expect(restored.scans.single.urgency, 'urgent');
      expect(restored.updatedAt, original.updatedAt);
    });

    test('perjalanan lewat 48 jam dianggap kedaluwarsa', () {
      final now = DateTime.utc(2026, 12, 12, 12);
      final fresh = ClinicalJourney(
        id: 'a',
        updatedAt: now.subtract(const Duration(hours: 47)),
      );
      final stale = ClinicalJourney(
        id: 'b',
        updatedAt: now.subtract(const Duration(hours: 48)),
      );
      expect(fresh.isExpired(now: now), isFalse);
      expect(stale.isExpired(now: now), isTrue);
    });

    test('pemilihan tab rekomendasi mengikuti urutan lab, derma, luka', () {
      expect(pickRecommendedScanTab(const ['wound', 'derma']), 'derma');
      expect(pickRecommendedScanTab(const ['wound', 'lab', 'derma']), 'lab');
      expect(pickRecommendedScanTab(const []), isNull);
    });
  });
}
