import '../entities/screening_explanation_entity.dart';

/// Penjelasan awam hasil wawancara; dipisah dari IScreeningRepository agar kontrak lama tetap.
abstract class IScreeningExplainer {
  Future<ScreeningExplanationEntity> explainScreening(
    String moduleId,
    Map<String, dynamic> answers,
  );
}
