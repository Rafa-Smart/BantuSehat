import '../../domain/entities/clinical_citation_entity.dart';
import '../../domain/services/citation_policy.dart';

const _invalidCitation = 'Format rujukan klinis tidak valid.';

/// Setara `mapClinicalCitation` web: format wajib lengkap dan domain resmi.
ClinicalCitationEntity mapClinicalCitation(Object? raw) {
  if (raw is! Map) throw const FormatException(_invalidCitation);
  final title = raw['source_title'];
  final chapter = raw['source_chapter'];
  final page = raw['page_number'];
  final sourceUrl = raw['source_url'];
  if (title is! String ||
      title.trim().isEmpty ||
      chapter is! String ||
      page is! int ||
      page < 1 ||
      sourceUrl is! String ||
      sourceUrl.trim().isEmpty) {
    throw const FormatException(_invalidCitation);
  }
  if (!isAllowedCitationUrl(sourceUrl.trim())) {
    throw const FormatException(
      'Sumber sitasi bukan domain resmi yang diizinkan.',
    );
  }
  return ClinicalCitationEntity(
    sourceTitle: title.trim(),
    sourceChapter: chapter.trim(),
    pageNumber: page,
    sourceUrl: sourceUrl.trim(),
  );
}
