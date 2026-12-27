import 'patient_scan_summary_entity.dart';

/// Satu jawaban pasien beserta analisisnya: pertanyaan, jawaban, pengaruh pada hasil, dan alasan ditanyakan.
class ScreeningAnswerReviewEntity {
  const ScreeningAnswerReviewEntity({
    required this.question,
    required this.answer,
    required this.raisesRisk,
    required this.note,
  });

  final String question;
  final String answer;
  final bool raisesRisk;
  final String note;
}

class ScreeningExplanationEntity {
  const ScreeningExplanationEntity({this.summary, this.review = const []});

  final PatientScanSummaryEntity? summary;
  final List<ScreeningAnswerReviewEntity> review;

  bool get isEmpty => summary == null && review.isEmpty;
}
