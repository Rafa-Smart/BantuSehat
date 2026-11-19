import '../../domain/entities/clinical_citation_entity.dart';

ClinicalCitationEntity mapClinicalCitation(Object? raw) {
  if (raw is! Map) {
    throw const FormatException('Format sitasi klinis tidak valid.');
  }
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
    throw const FormatException('Sitasi klinis tidak lengkap.');
  }

  final uri = Uri.tryParse(sourceUrl.trim());
  final host = uri?.host.toLowerCase() ?? '';
  final officialHost = [
    'kemkes.go.id',
    'pionas.pom.go.id',
    'who.int',
    'medlineplus.gov',
  ].any((domain) => host == domain || host.endsWith('.$domain'));
  if (uri == null ||
      uri.scheme != 'https' ||
      !officialHost ||
      uri.userInfo.isNotEmpty) {
    throw const FormatException(
      'Sumber sitasi bukan domain resmi yang diizinkan.',
    );
  }

  return ClinicalCitationEntity(
    sourceTitle: title.trim(),
    sourceChapter: chapter.trim(),
    pageNumber: page,
    sourceUrl: uri.toString(),
  );
}
