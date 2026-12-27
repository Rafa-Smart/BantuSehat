enum DemoScanKind { lab, skin, wound }

class DemoScanSampleEntity {
  final String id;
  final DemoScanKind kind;
  final String title;
  final String assetPath;

  const DemoScanSampleEntity({
    required this.id,
    required this.kind,
    required this.title,
    required this.assetPath,
  });
}
