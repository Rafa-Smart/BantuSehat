class ClinicalCitationEntity {
  final String sourceTitle;
  final String sourceChapter;
  final int pageNumber;
  final String sourceUrl;

  const ClinicalCitationEntity({
    required this.sourceTitle,
    required this.sourceChapter,
    required this.pageNumber,
    required this.sourceUrl,
  });

  String get formatted => sourceChapter.isEmpty
      ? '$sourceTitle (Hal. $pageNumber)'
      : '$sourceTitle ($sourceChapter, Hal. $pageNumber)';
}
