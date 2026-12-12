import '../../domain/entities/scan_explanation_entity.dart';

const _maxSections = 10;
const _maxItems = 12;
const _maxTextChars = 500;
const _sources = {'ai', 'aturan', 'pasien', 'profil'};

/// Mengubah `explanation` dari backend; data tidak valid dibuang, tidak pernah dikarang.
ScanExplanationEntity? mapScanExplanation(Object? raw) {
  if (raw is! Map) return null;
  final rawSections = raw['sections'];
  if (rawSections is! List) return null;
  final sections = <ScanExplanationSectionEntity>[];
  for (final sec in rawSections.take(_maxSections)) {
    if (sec is! Map) continue;
    final id = sec['id'];
    final title = sec['title'];
    final items = _mapItems(sec['items']);
    if (id is! String || title is! String || items.isEmpty) continue;
    sections.add(
      ScanExplanationSectionEntity(id: id, title: title, items: items),
    );
  }
  if (sections.isEmpty) return null;
  final notice = raw['notice'];
  return ScanExplanationEntity(
    notice: notice is String ? notice : '',
    sections: List.unmodifiable(sections),
  );
}

List<ScanExplanationItemEntity> _mapItems(Object? raw) {
  if (raw is! List) return const [];
  final items = <ScanExplanationItemEntity>[];
  for (final item in raw.take(_maxItems)) {
    if (item is! Map) continue;
    final text = item['text'];
    final source = item['source'];
    if (text is! String || text.trim().isEmpty) continue;
    if (source is! String || !_sources.contains(source)) continue;
    items.add(
      ScanExplanationItemEntity(
        text: text.length > _maxTextChars
            ? text.substring(0, _maxTextChars)
            : text,
        source: source,
      ),
    );
  }
  return items;
}
