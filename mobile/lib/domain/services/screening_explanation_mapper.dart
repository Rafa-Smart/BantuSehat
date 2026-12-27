import '../entities/screening_explanation_entity.dart';
import 'patient_scan_summary_mapper.dart';

/// Memetakan respons `/screening/{id}/explain`; data tidak valid dibuang, tidak pernah dikarang.
ScreeningExplanationEntity mapScreeningExplanation(Object? raw) {
  if (raw is! Map) return const ScreeningExplanationEntity();
  final list = raw['answer_review'];
  final review = <ScreeningAnswerReviewEntity>[];
  if (list is List) {
    for (final item in list) {
      if (item is! Map) continue;
      final question = item['question'];
      final answer = item['answer'];
      if (question is! String || answer is! String) continue;
      final note = item['note'];
      review.add(
        ScreeningAnswerReviewEntity(
          question: question,
          answer: answer,
          raisesRisk: item['effect'] == 'naik',
          note: note is String ? note : '',
        ),
      );
    }
  }
  return ScreeningExplanationEntity(
    summary: mapPatientScanSummary(raw['patient_summary']),
    review: review,
  );
}
