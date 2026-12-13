import '../entities/clinical_quick_sheet_entity.dart';
import 'js_number_format.dart';

/// Port `parseClinicalBundle` web (`web/src/data/handshake/handshake-repository-impl.ts`).
/// Aturan JavaScript (`||`, `??`, `String()`, `Boolean()`) diikuti agar hasil sama dengan web.
ClinicalQuickSheetBundle parseClinicalBundle(Object? raw) {
  final obj = _map(raw);
  final vitalsObj = obj['vitals'] is Map ? _map(obj['vitals']) : null;
  return ClinicalQuickSheetBundle(
    patientInitials: _firstTruthyString([
      obj['patient_initials'],
      obj['patientInitials'],
    ], 'Pasien'),
    ageYears:
        _num(obj['age']) ?? _num(obj['age_years']) ?? _num(obj['patient_age']),
    gender: _str(obj['gender']),
    subjective: _str(obj['subjective']),
    chiefComplaint: _str(obj['chief_complaint']),
    durationDays: _num(obj['duration_days']),
    allergies: _strings(obj['allergies']),
    vitals: vitalsObj == null
        ? null
        : ClinicalVitalsEntity(
            bloodPressure:
                _str(vitalsObj['blood_pressure']) ??
                _str(vitalsObj['bloodPressure']),
            heartRate:
                _num(vitalsObj['heart_rate']) ?? _num(vitalsObj['heartRate']),
            temperature: _num(vitalsObj['temperature']),
            oxygenSaturation:
                _num(vitalsObj['oxygen_saturation']) ??
                _num(vitalsObj['oxygenSaturation']),
          ),
    labResults: _labResults(obj['lab_results'] ?? obj['labResults']),
    skinFindings: _strings(obj['skin_findings']),
    woundFindings: _strings(obj['wound_findings']),
    assessmentImpression:
        _str(obj['assessment']) ?? _str(obj['clinical_impression']),
    icd10Suggestions: _icd10(obj['icd10_suggestions']),
    planRecommendations: _strings(obj['plan_recommendations']),
    screeningResult: _screeningResult(
      obj['screening_result'] ?? obj['screeningResult'],
    ),
  );
}

List<LabFindingEntity> _labResults(Object? raw) {
  if (raw is! List) return const [];
  return raw.map((item) {
    final o = _map(item);
    return LabFindingEntity(
      parameter: _firstTruthyString([o['parameter'], o['name']], 'Pemeriksaan'),
      value: _jsString(o['value'] ?? '-'),
      unit: _jsTruthy(o['unit']) ? _jsString(o['unit']) : '',
      referenceRange: _firstTruthyString([
        o['reference_range'],
        o['referenceRange'],
      ], '-'),
      isAbnormal: _jsTruthy(o['is_abnormal'] ?? o['isAbnormal'] ?? false),
    );
  }).toList();
}

List<Icd10SuggestionEntity> _icd10(Object? raw) {
  if (raw is! List) return const [];
  return raw.map((item) {
    final o = _map(item);
    return Icd10SuggestionEntity(
      code: _jsTruthy(o['code']) ? _jsString(o['code']) : '',
      name: _jsTruthy(o['name']) ? _jsString(o['name']) : '',
    );
  }).toList();
}

ScreeningResultEntity? _screeningResult(Object? raw) {
  if (raw is! Map) return null;
  final obj = _map(raw);
  final rulesRaw = obj['triggered_rules'] ?? obj['triggeredRules'];
  final rules = rulesRaw is List
      ? rulesRaw.map((r) {
          final ro = _map(r);
          return ScreeningRuleEntity(
            description: _jsTruthy(ro['description'])
                ? _jsString(ro['description'])
                : '',
            scoreImpact: _num(ro['score_impact']) ?? _num(ro['scoreImpact']),
          );
        }).toList()
      : const <ScreeningRuleEntity>[];
  return ScreeningResultEntity(
    moduleTitle: _firstTruthyString([
      obj['module_title'],
      obj['moduleTitle'],
    ], 'Modul Skrining'),
    riskLevel: _firstTruthyString([obj['risk_level'], obj['riskLevel']], 'low'),
    score: _num(obj['score']),
    title: _str(obj['title']),
    summary: _str(obj['summary']),
    redFlags: _strings(obj['red_flags'] ?? obj['redFlags']),
    triggeredRules: rules,
  );
}

Map<String, dynamic> _map(Object? raw) =>
    raw is Map ? Map<String, dynamic>.from(raw) : <String, dynamic>{};

String? _str(Object? raw) => raw is String ? raw : null;

num? _num(Object? raw) => raw is num ? raw : null;

List<String> _strings(Object? raw) =>
    raw is List ? raw.map(_jsString).toList() : const [];

/// `String(x)` JavaScript untuk nilai JSON: angka memakai aturan template literal.
String _jsString(Object? v) {
  if (v == null) return 'null';
  if (v is num) return formatJsNumber(v);
  return v.toString();
}

/// Kebenaran JavaScript: string kosong, 0, null, dan false dianggap falsy.
bool _jsTruthy(Object? v) {
  if (v == null || v == false) return false;
  if (v is num) return v != 0 && !v.isNaN;
  if (v is String) return v.isNotEmpty;
  return true;
}

String _firstTruthyString(List<Object?> candidates, String fallback) {
  for (final c in candidates) {
    if (_jsTruthy(c)) return _jsString(c);
  }
  return fallback;
}
