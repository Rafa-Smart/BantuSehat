class JourneyScanItem {
  final String tab; // 'lab' | 'derma' | 'wound'
  final String label;
  final String? urgency;
  final DateTime recordedAt;

  const JourneyScanItem({
    required this.tab,
    required this.label,
    this.urgency,
    required this.recordedAt,
  });

  Map<String, dynamic> toPayload() => {
        'tab': tab,
        'label': label,
        if (urgency != null && urgency!.isNotEmpty) 'urgency': urgency,
      };
}

class JourneyScreeningContext {
  final String moduleId;
  final String moduleTitle;
  final String riskLevel;
  final int score;
  final String summaryHighlight;
  final List<String> triggeredRules;
  final String? recordId;

  const JourneyScreeningContext({
    required this.moduleId,
    required this.moduleTitle,
    required this.riskLevel,
    required this.score,
    required this.summaryHighlight,
    this.triggeredRules = const [],
    this.recordId,
  });
}

class ClinicalJourney {
  final String id;
  final String status; // 'active' | 'completed'
  final JourneyScreeningContext? screening;
  final List<JourneyScanItem> scans;
  final DateTime updatedAt;

  const ClinicalJourney({
    required this.id,
    this.status = 'active',
    this.screening,
    this.scans = const [],
    required this.updatedAt,
  });

  bool get hasContext =>
      status == 'active' && (screening != null || scans.isNotEmpty);

  String buildSummaryText() {
    final parts = <String>[];
    final s = screening;
    if (s != null) {
      parts.add(
        'Skrining ${s.moduleTitle}: ${s.riskLevel.toUpperCase()} (Skor ${s.score}) — ${s.summaryHighlight}',
      );
    }
    if (scans.isNotEmpty) {
      final scanText = scans
          .map((item) => '${item.tab.toUpperCase()}: ${item.label}')
          .join('; ');
      parts.add('Pemindaian: $scanText');
    }
    return parts.join(' | ');
  }

  Map<String, dynamic>? toScreeningContextPayload() {
    if (!hasContext) return null;
    final s = screening;
    return {
      if (s != null) ...{
        'module_id': s.moduleId,
        'module_title': s.moduleTitle,
        'risk_level': s.riskLevel,
        'score': s.score,
        'summary_highlight': s.summaryHighlight,
        'triggered_rules': s.triggeredRules,
      } else ...{
        'module_id': 'scanner_journey',
        'module_title': 'Hasil Pemindaian Klinis',
        'risk_level': 'moderate',
        'score': 0,
        'summary_highlight': buildSummaryText(),
        'triggered_rules': const <String>[],
      },
      if (scans.isNotEmpty)
        'scans': scans.map((item) => item.toPayload()).toList(growable: false),
    };
  }

  ClinicalJourney copyWith({
    String? id,
    String? status,
    JourneyScreeningContext? screening,
    List<JourneyScanItem>? scans,
    DateTime? updatedAt,
  }) {
    return ClinicalJourney(
      id: id ?? this.id,
      status: status ?? this.status,
      screening: screening ?? this.screening,
      scans: scans ?? this.scans,
      updatedAt: updatedAt ?? this.updatedAt,
    );
  }
}
