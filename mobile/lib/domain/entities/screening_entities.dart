class ScreeningModuleEntity {
  final String id;
  final String title;
  final String category;
  final String icon;
  final String version;
  final String reviewStatus;
  final List<String> sources;
  final String disclaimer;
  final int questionCount;

  const ScreeningModuleEntity({
    required this.id,
    required this.title,
    required this.category,
    required this.icon,
    required this.version,
    required this.reviewStatus,
    required this.sources,
    required this.disclaimer,
    required this.questionCount,
  });

  factory ScreeningModuleEntity.fromJson(Map<String, dynamic> json) {
    return ScreeningModuleEntity(
      id: json['id']?.toString() ?? '',
      title: json['title']?.toString() ?? '',
      category: json['category']?.toString() ?? '',
      icon: json['icon']?.toString() ?? 'medical_services_outlined',
      version: json['version']?.toString() ?? '1.0.0',
      reviewStatus: json['review_status']?.toString() ?? 'draft_unreviewed',
      sources:
          (json['sources'] as List<dynamic>?)
              ?.map((e) => e.toString())
              .toList() ??
          const [],
      disclaimer: json['disclaimer']?.toString() ?? '',
      questionCount: (json['question_count'] as num?)?.toInt() ?? 0,
    );
  }
}

class ScreeningOptionEntity {
  final String value;
  final String label;
  final int points;
  final String? handoff;
  final bool redFlag;

  const ScreeningOptionEntity({
    required this.value,
    required this.label,
    this.points = 0,
    this.handoff,
    this.redFlag = false,
  });

  factory ScreeningOptionEntity.fromJson(Map<String, dynamic> json) {
    return ScreeningOptionEntity(
      value: json['value']?.toString() ?? '',
      label: json['label']?.toString() ?? '',
      points: (json['points'] as num?)?.toInt() ?? 0,
      handoff: json['handoff']?.toString(),
      redFlag: json['red_flag'] == true,
    );
  }
}

class ScreeningQuestionEntity {
  final String id;
  final String textDoctorStyle;
  final String textPlain;
  final String whyAsked;
  final String type; // 'single' | 'multi' | 'number'
  final List<ScreeningOptionEntity> options;
  final String? handoff;
  final Map<String, dynamic>? showIf;

  /// Batas pertanyaan angka (opsional): nilai terkecil, terbesar, dan satuan.
  final int? minValue;
  final int? maxValue;
  final String? unit;

  const ScreeningQuestionEntity({
    required this.id,
    required this.textDoctorStyle,
    required this.textPlain,
    required this.whyAsked,
    required this.type,
    required this.options,
    this.handoff,
    this.showIf,
    this.minValue,
    this.maxValue,
    this.unit,
  });

  /// Kalimat utama untuk pasien: bahasa awam bila ada, istilah dokter sebagai cadangan.
  String get headline =>
      textPlain.trim().isNotEmpty ? textPlain.trim() : textDoctorStyle;

  /// True bila ada versi awam yang berbeda sehingga istilah medis layak ditampilkan terpisah.
  bool get hasPlainRewrite {
    final plain = textPlain.trim();
    return plain.isNotEmpty && plain != textDoctorStyle.trim();
  }

  factory ScreeningQuestionEntity.fromJson(Map<String, dynamic> json) {
    final opts =
        (json['options'] as List<dynamic>?)
            ?.map(
              (e) => ScreeningOptionEntity.fromJson(e as Map<String, dynamic>),
            )
            .toList() ??
        const [];

    return ScreeningQuestionEntity(
      id: json['id']?.toString() ?? '',
      textDoctorStyle: json['text_doctor_style']?.toString() ?? '',
      textPlain: json['text_plain']?.toString() ?? '',
      whyAsked: json['why_asked']?.toString() ?? '',
      type: json['type']?.toString() ?? 'single',
      options: opts,
      handoff: json['handoff']?.toString(),
      showIf: json['show_if'] as Map<String, dynamic>?,
      minValue: (json['min'] as num?)?.toInt(),
      maxValue: (json['max'] as num?)?.toInt(),
      unit: json['unit']?.toString(),
    );
  }
}

class ScreeningTriggeredRuleEntity {
  final String id;
  final String explanation;
  final int points;
  final String? riskLevel;
  final bool redFlag;

  const ScreeningTriggeredRuleEntity({
    required this.id,
    required this.explanation,
    required this.points,
    this.riskLevel,
    this.redFlag = false,
  });

  factory ScreeningTriggeredRuleEntity.fromJson(Map<String, dynamic> json) {
    return ScreeningTriggeredRuleEntity(
      id: json['id']?.toString() ?? '',
      explanation: json['explanation']?.toString() ?? '',
      points: (json['points'] as num?)?.toInt() ?? 0,
      riskLevel: json['risk_level']?.toString(),
      redFlag: json['red_flag'] == true,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'explanation': explanation,
      'points': points,
      'risk_level': riskLevel,
      'red_flag': redFlag,
    };
  }
}

class ScreeningEvaluationEntity {
  /// ID rekaman skrining tersimpan (untuk "Simpan ke SOAP"), seperti web.
  final String? recordId;
  final bool? historySaved;
  final String moduleId;
  final String? moduleVersion;
  final String riskLevel; // 'low' | 'medium' | 'high' | 'emergency'
  final int score;
  final List<ScreeningTriggeredRuleEntity> triggeredRules;
  final List<String> redFlags;
  final List<String> handoffTriggers;
  final String title;
  final String summary;
  final List<String> nextSteps;
  final String disclaimer;

  const ScreeningEvaluationEntity({
    this.historySaved,
    this.recordId,
    required this.moduleId,
    this.moduleVersion,
    required this.riskLevel,
    required this.score,
    required this.triggeredRules,
    required this.redFlags,
    required this.handoffTriggers,
    required this.title,
    required this.summary,
    required this.nextSteps,
    required this.disclaimer,
  });

  factory ScreeningEvaluationEntity.fromJson(Map<String, dynamic> json) {
    final rules =
        (json['triggered_rules'] as List<dynamic>?)
            ?.map(
              (e) => ScreeningTriggeredRuleEntity.fromJson(
                e as Map<String, dynamic>,
              ),
            )
            .toList() ??
        const [];
    final rf =
        (json['red_flags'] as List<dynamic>?)
            ?.map((e) => e.toString())
            .toList() ??
        const [];
    final ht =
        (json['handoff_triggers'] as List<dynamic>?)
            ?.map((e) => e.toString())
            .toList() ??
        const [];
    final ns =
        (json['next_steps'] as List<dynamic>?)
            ?.map((e) => e.toString())
            .toList() ??
        const [];

    final rawRecordId = json['record_id'] ?? json['recordId'];
    return ScreeningEvaluationEntity(
      recordId: rawRecordId is String && rawRecordId.trim().isNotEmpty
          ? rawRecordId.trim()
          : null,
      historySaved: json['history_saved'] is bool
          ? json['history_saved'] as bool
          : null,
      moduleId: json['module_id']?.toString() ?? '',
      moduleVersion: json['module_version']?.toString(),
      riskLevel: json['risk_level']?.toString() ?? 'low',
      score: (json['score'] as num?)?.toInt() ?? 0,
      triggeredRules: rules,
      redFlags: rf,
      handoffTriggers: ht,
      title: json['title']?.toString() ?? '',
      summary: json['summary']?.toString() ?? '',
      nextSteps: ns,
      disclaimer: json['disclaimer']?.toString() ?? '',
    );
  }
}

class ScreeningRecordEntity {
  final String id;
  final String userId;
  final String moduleId;
  final String? moduleVersion;
  final String? catalogSource;
  final String moduleTitle;
  final String category; // 'mild' | 'chronic'
  final String riskLevel; // 'low' | 'medium' | 'high' | 'emergency'
  final int score;
  final Map<String, dynamic> answers;
  final List<ScreeningTriggeredRuleEntity> triggeredRules;
  final List<String> redFlags;
  final List<String> handoffTriggers;
  final String title;
  final String summary;
  final List<String> nextSteps;
  final String disclaimer;
  final String createdAt;
  final String? updatedAt;

  const ScreeningRecordEntity({
    required this.id,
    required this.userId,
    required this.moduleId,
    this.moduleVersion,
    this.catalogSource,
    required this.moduleTitle,
    required this.category,
    required this.riskLevel,
    required this.score,
    required this.answers,
    required this.triggeredRules,
    required this.redFlags,
    required this.handoffTriggers,
    required this.title,
    required this.summary,
    required this.nextSteps,
    required this.disclaimer,
    required this.createdAt,
    this.updatedAt,
  });

  factory ScreeningRecordEntity.fromJson(Map<String, dynamic> json) {
    final rules =
        (json['triggered_rules'] as List<dynamic>?)
            ?.map(
              (e) => ScreeningTriggeredRuleEntity.fromJson(
                e as Map<String, dynamic>,
              ),
            )
            .toList() ??
        const [];
    final rf =
        (json['red_flags'] as List<dynamic>?)
            ?.map((e) => e.toString())
            .toList() ??
        const [];
    final ht =
        (json['handoff_triggers'] as List<dynamic>?)
            ?.map((e) => e.toString())
            .toList() ??
        const [];
    final ns =
        (json['next_steps'] as List<dynamic>?)
            ?.map((e) => e.toString())
            .toList() ??
        const [];

    final rawAnswers = json['answers'];
    final answersMap = rawAnswers is Map
        ? rawAnswers.map((k, v) => MapEntry(k.toString(), v))
        : const <String, dynamic>{};

    return ScreeningRecordEntity(
      id: json['id']?.toString() ?? '',
      userId: json['user_id']?.toString() ?? '',
      moduleId: json['module_id']?.toString() ?? '',
      moduleVersion: json['module_version']?.toString(),
      catalogSource: json['catalog_source']?.toString(),
      moduleTitle: json['module_title']?.toString() ?? '',
      category: json['category']?.toString() ?? 'mild',
      riskLevel: json['risk_level']?.toString() ?? 'low',
      score: (json['score'] as num?)?.toInt() ?? 0,
      answers: answersMap,
      triggeredRules: rules,
      redFlags: rf,
      handoffTriggers: ht,
      title: json['title']?.toString() ?? '',
      summary: json['summary']?.toString() ?? '',
      nextSteps: ns,
      disclaimer: json['disclaimer']?.toString() ?? '',
      createdAt:
          json['created_at']?.toString() ?? DateTime.now().toIso8601String(),
      updatedAt: json['updated_at']?.toString(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'user_id': userId,
      'module_id': moduleId,
      if (moduleVersion != null) 'module_version': moduleVersion,
      if (catalogSource != null) 'catalog_source': catalogSource,
      'module_title': moduleTitle,
      'category': category,
      'risk_level': riskLevel,
      'score': score,
      'answers': answers,
      'triggered_rules': triggeredRules.map((r) => r.toJson()).toList(),
      'red_flags': redFlags,
      'handoff_triggers': handoffTriggers,
      'title': title,
      'summary': summary,
      'next_steps': nextSteps,
      'disclaimer': disclaimer,
      'created_at': createdAt,
      if (updatedAt != null) 'updated_at': updatedAt,
    };
  }
}

class ScreeningHistorySummaryEntity {
  final int totalRecords;
  final String? latestRiskLevel;
  final int highOrEmergencyCount;
  final Map<String, int> byRiskLevel;
  final Map<String, int> byCategory;

  const ScreeningHistorySummaryEntity({
    this.totalRecords = 0,
    this.latestRiskLevel,
    this.highOrEmergencyCount = 0,
    this.byRiskLevel = const {},
    this.byCategory = const {},
  });

  factory ScreeningHistorySummaryEntity.fromJson(Map<String, dynamic> json) {
    final byRisk =
        (json['by_risk_level'] as Map<String, dynamic>?)?.map(
          (k, v) => MapEntry(k, (v as num).toInt()),
        ) ??
        const {};
    final byCat =
        (json['by_category'] as Map<String, dynamic>?)?.map(
          (k, v) => MapEntry(k, (v as num).toInt()),
        ) ??
        const {};

    return ScreeningHistorySummaryEntity(
      totalRecords: (json['total_records'] as num?)?.toInt() ?? 0,
      latestRiskLevel: json['latest_risk_level']?.toString(),
      highOrEmergencyCount:
          (json['high_or_emergency_count'] as num?)?.toInt() ?? 0,
      byRiskLevel: byRisk,
      byCategory: byCat,
    );
  }
}

/// Mengubah rekam tersimpan menjadi hasil evaluasi untuk layar hasil.
extension ScreeningRecordToEvaluation on ScreeningRecordEntity {
  ScreeningEvaluationEntity toEvaluation() => ScreeningEvaluationEntity(
    moduleId: moduleId,
    moduleVersion: moduleVersion,
    riskLevel: riskLevel,
    score: score,
    triggeredRules: triggeredRules,
    redFlags: redFlags,
    handoffTriggers: handoffTriggers,
    title: title,
    summary: summary,
    nextSteps: nextSteps,
    disclaimer: disclaimer,
  );
}
