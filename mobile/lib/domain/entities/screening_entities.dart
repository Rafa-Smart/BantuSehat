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
      sources: (json['sources'] as List<dynamic>?)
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

  const ScreeningOptionEntity({
    required this.value,
    required this.label,
    this.points = 0,
    this.handoff,
  });

  factory ScreeningOptionEntity.fromJson(Map<String, dynamic> json) {
    return ScreeningOptionEntity(
      value: json['value']?.toString() ?? '',
      label: json['label']?.toString() ?? '',
      points: (json['points'] as num?)?.toInt() ?? 0,
      handoff: json['handoff']?.toString(),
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

  const ScreeningQuestionEntity({
    required this.id,
    required this.textDoctorStyle,
    required this.textPlain,
    required this.whyAsked,
    required this.type,
    required this.options,
    this.handoff,
    this.showIf,
  });

  factory ScreeningQuestionEntity.fromJson(Map<String, dynamic> json) {
    final opts = (json['options'] as List<dynamic>?)
            ?.map((e) => ScreeningOptionEntity.fromJson(e as Map<String, dynamic>))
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
}

class ScreeningEvaluationEntity {
  final String moduleId;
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
    required this.moduleId,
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
    final rules = (json['triggered_rules'] as List<dynamic>?)
            ?.map((e) =>
                ScreeningTriggeredRuleEntity.fromJson(e as Map<String, dynamic>))
            .toList() ??
        const [];
    final rf = (json['red_flags'] as List<dynamic>?)
            ?.map((e) => e.toString())
            .toList() ??
        const [];
    final ht = (json['handoff_triggers'] as List<dynamic>?)
            ?.map((e) => e.toString())
            .toList() ??
        const [];
    final ns = (json['next_steps'] as List<dynamic>?)
            ?.map((e) => e.toString())
            .toList() ??
        const [];

    return ScreeningEvaluationEntity(
      moduleId: json['module_id']?.toString() ?? '',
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
