import 'soap_save_entities.dart';

/// Masa berlaku perjalanan klinis sejak pembaruan terakhir (paritas `JOURNEY_TTL_MS` web: 48 jam).
const Duration clinicalJourneyTtl = Duration(hours: 48);

class JourneyScanItem {
  final String tab; // 'lab' | 'derma' | 'wound'
  final String label;
  final String? urgency;
  final DateTime recordedAt;

  /// Id rekam pemindaian di server; dipakai untuk menyimpan data asli ke SOAP.
  final String? recordId;

  const JourneyScanItem({
    required this.tab,
    required this.label,
    this.urgency,
    required this.recordedAt,
    this.recordId,
  });

  Map<String, dynamic> toPayload() => {
    'tab': tab,
    'label': label,
    if (urgency != null && urgency!.isNotEmpty) 'urgency': urgency,
  };

  Map<String, dynamic> toJson() => {
    'tab': tab,
    'label': label,
    'urgency': urgency,
    'recorded_at': recordedAt.toUtc().toIso8601String(),
    'record_id': recordId,
  };

  factory JourneyScanItem.fromJson(Map<String, dynamic> json) =>
      JourneyScanItem(
        tab: json['tab']?.toString() ?? '',
        label: json['label']?.toString() ?? '',
        urgency: json['urgency']?.toString(),
        recordedAt:
            DateTime.tryParse(json['recorded_at']?.toString() ?? '') ??
            DateTime.now(),
        recordId: json['record_id']?.toString(),
      );
}

/// Satu jawaban skrining yang dikirim sebagai fakta ke chat (paritas `ScreeningAnsweredFact` web).
class JourneyAnsweredFact {
  final String questionId;
  final String? label;
  final String answerSummary;

  const JourneyAnsweredFact({
    required this.questionId,
    this.label,
    required this.answerSummary,
  });

  Map<String, dynamic> toPayload() => {
    'question_id': questionId,
    if (label != null && label!.isNotEmpty) 'label': label,
    'answer_summary': answerSummary,
  };

  Map<String, dynamic> toJson() => toPayload();

  factory JourneyAnsweredFact.fromJson(Map<String, dynamic> json) =>
      JourneyAnsweredFact(
        questionId: json['question_id']?.toString() ?? '',
        label: json['label']?.toString(),
        answerSummary: json['answer_summary']?.toString() ?? '',
      );
}

class JourneyScreeningContext {
  final String moduleId;
  final String moduleTitle;
  final String riskLevel;
  final int score;
  final String summaryHighlight;
  final List<String> triggeredRules;
  final String? recordId;
  final List<String> redFlags;
  final List<String> handoffTriggers;
  final List<JourneyAnsweredFact> answeredFacts;
  final int? knownDurationDays;
  final int? knownPainScale;

  const JourneyScreeningContext({
    required this.moduleId,
    required this.moduleTitle,
    required this.riskLevel,
    required this.score,
    required this.summaryHighlight,
    this.triggeredRules = const [],
    this.recordId,
    this.redFlags = const [],
    this.handoffTriggers = const [],
    this.answeredFacts = const [],
    this.knownDurationDays,
    this.knownPainScale,
  });

  Map<String, dynamic> toJson() => {
    'module_id': moduleId,
    'module_title': moduleTitle,
    'risk_level': riskLevel,
    'score': score,
    'summary_highlight': summaryHighlight,
    'triggered_rules': triggeredRules,
    'record_id': recordId,
    'red_flags': redFlags,
    'handoff_triggers': handoffTriggers,
    'answered_facts': answeredFacts.map((f) => f.toJson()).toList(),
    'known_duration_days': knownDurationDays,
    'known_pain_scale': knownPainScale,
  };

  factory JourneyScreeningContext.fromJson(Map<String, dynamic> json) {
    List<String> strings(String key) =>
        (json[key] as List<dynamic>? ?? const [])
            .map((e) => e.toString())
            .toList(growable: false);
    return JourneyScreeningContext(
      moduleId: json['module_id']?.toString() ?? '',
      moduleTitle: json['module_title']?.toString() ?? '',
      riskLevel: json['risk_level']?.toString() ?? '',
      score: (json['score'] as num?)?.toInt() ?? 0,
      summaryHighlight: json['summary_highlight']?.toString() ?? '',
      triggeredRules: strings('triggered_rules'),
      recordId: json['record_id']?.toString(),
      redFlags: strings('red_flags'),
      handoffTriggers: strings('handoff_triggers'),
      answeredFacts: (json['answered_facts'] as List<dynamic>? ?? const [])
          .whereType<Map<String, dynamic>>()
          .map(JourneyAnsweredFact.fromJson)
          .toList(growable: false),
      knownDurationDays: (json['known_duration_days'] as num?)?.toInt(),
      knownPainScale: (json['known_pain_scale'] as num?)?.toInt(),
    );
  }

  /// Tab scan yang direkomendasikan dari pemicu handoff (paritas `pickRecommendedScanTab` web).
  String? get recommendedScanTab => pickRecommendedScanTab(handoffTriggers);
}

class ClinicalJourney {
  final String id;
  final String status; // 'active' | 'completed'
  final JourneyScreeningContext? screening;
  final List<JourneyScanItem> scans;
  final String? chatConsultationId;

  /// Rekam SOAP harian yang memuat hasil sesi ini.
  final String? soapRecordId;
  final DateTime updatedAt;

  const ClinicalJourney({
    required this.id,
    this.status = 'active',
    this.screening,
    this.scans = const [],
    this.chatConsultationId,
    this.soapRecordId,
    required this.updatedAt,
  });

  bool get hasContext =>
      status == 'active' && (screening != null || scans.isNotEmpty);

  /// Perjalanan dianggap kedaluwarsa 48 jam setelah pembaruan terakhir (paritas `isJourneyExpired`).
  /// Sumber SOAP dari rekam asli yang tersimpan di server (bukan ringkasan).
  SoapSources toSoapSources() {
    List<String> idsFor(String tab) => [
      for (final item in scans)
        if (item.tab == tab && item.recordId != null) item.recordId!,
    ];
    return SoapSources(
      screeningRecordId: screening?.recordId,
      labRecordIds: idsFor('lab'),
      skinRecordIds: idsFor('derma'),
      woundRecordIds: idsFor('wound'),
    );
  }

  bool isExpired({DateTime? now}) =>
      (now ?? DateTime.now()).difference(updatedAt) >= clinicalJourneyTtl;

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

  /// Konteks yang ikut dikirim ke chat (paritas `buildScreeningContextForChat` web).
  Map<String, dynamic>? toScreeningContextPayload() {
    if (!hasContext) return null;
    final s = screening;
    final isScannerOnly =
        scans.isNotEmpty &&
        scans.every(
          (item) =>
              item.tab == 'lab' || item.tab == 'derma' || item.tab == 'wound',
        );
    final contextType = s != null
        ? (scans.isNotEmpty ? 'mixed' : 'screening')
        : (isScannerOnly ? 'scanner' : 'early_detection');
    return {
      'context_type': contextType,
      if (s != null) ...{
        'module_id': s.moduleId,
        'module_title': s.moduleTitle,
        'risk_level': s.riskLevel,
        'score': s.score,
        'summary_highlight': s.summaryHighlight,
        if (s.recommendedScanTab != null)
          'recommended_scan_tab': s.recommendedScanTab,
        if (s.knownDurationDays != null)
          'known_duration_days': s.knownDurationDays,
        if (s.knownPainScale != null) 'known_pain_scale': s.knownPainScale,
        'red_flags': s.redFlags,
        'triggered_rules': s.triggeredRules,
        'answered_facts': s.answeredFacts
            .map((f) => f.toPayload())
            .toList(growable: false),
      } else ...{
        'module_id': scans.isNotEmpty ? scans.last.tab : 'early_detection',
        'module_title': isScannerOnly
            ? 'Hasil Pemindaian Klinis'
            : 'Hasil Deteksi Dini Mandiri',
        'risk_level': 'indicative',
        'score': 0,
        'summary_highlight': buildSummaryText(),
        'red_flags': const <String>[],
        'triggered_rules': const <String>[],
        'answered_facts': const <Map<String, dynamic>>[],
      },
      if (scans.isNotEmpty)
        'scans': scans.map((item) => item.toPayload()).toList(growable: false),
    };
  }

  Map<String, dynamic> toJson() => {
    'id': id,
    'status': status,
    'screening': screening?.toJson(),
    'scans': scans.map((s) => s.toJson()).toList(),
    'chat_consultation_id': chatConsultationId,
    'soap_record_id': soapRecordId,
    'updated_at': updatedAt.toUtc().toIso8601String(),
  };

  factory ClinicalJourney.fromJson(Map<String, dynamic> json) {
    final screeningJson = json['screening'];
    return ClinicalJourney(
      id: json['id']?.toString() ?? '',
      status: json['status']?.toString() ?? 'active',
      screening: screeningJson is Map<String, dynamic>
          ? JourneyScreeningContext.fromJson(screeningJson)
          : null,
      scans: (json['scans'] as List<dynamic>? ?? const [])
          .whereType<Map<String, dynamic>>()
          .map(JourneyScanItem.fromJson)
          .toList(growable: false),
      chatConsultationId: json['chat_consultation_id']?.toString(),
      soapRecordId: json['soap_record_id']?.toString(),
      updatedAt:
          DateTime.tryParse(json['updated_at']?.toString() ?? '') ??
          DateTime.fromMillisecondsSinceEpoch(0),
    );
  }

  ClinicalJourney copyWith({
    String? id,
    String? status,
    JourneyScreeningContext? screening,
    List<JourneyScanItem>? scans,
    String? chatConsultationId,
    String? soapRecordId,
    DateTime? updatedAt,
  }) {
    return ClinicalJourney(
      id: id ?? this.id,
      status: status ?? this.status,
      screening: screening ?? this.screening,
      scans: scans ?? this.scans,
      chatConsultationId: chatConsultationId ?? this.chatConsultationId,
      soapRecordId: soapRecordId ?? this.soapRecordId,
      updatedAt: updatedAt ?? this.updatedAt,
    );
  }
}

/// Prioritas tab scan dari pemicu handoff: lab, lalu derma, lalu luka (paritas `pickRecommendedScanTab` web).
String? pickRecommendedScanTab(List<String> handoffTriggers) {
  if (handoffTriggers.contains('lab')) return 'lab';
  if (handoffTriggers.contains('derma')) return 'derma';
  if (handoffTriggers.contains('wound')) return 'wound';
  return null;
}
