/// Satu butir penjelasan hasil scan beserta sumbernya.
class ScanExplanationItemEntity {
  const ScanExplanationItemEntity({required this.text, required this.source});

  final String text;
  final String source; // ai | aturan | pasien | profil
}

class ScanExplanationSectionEntity {
  const ScanExplanationSectionEntity({
    required this.id,
    required this.title,
    required this.items,
  });

  final String id;
  final String title;
  final List<ScanExplanationItemEntity> items;
}

/// Penjelasan hasil scan dari `explanation` backend.
class ScanExplanationEntity {
  const ScanExplanationEntity({required this.notice, required this.sections});

  final String notice;
  final List<ScanExplanationSectionEntity> sections;
}
