import type {
  ScreeningEvaluation,
  ScreeningHistoryResult,
  ScreeningModule,
  ScreeningOption,
  ScreeningQuestion,
  ScreeningRecord,
  ScreeningRiskLevel,
  ScreeningTriggeredRule,
} from '@/domain/entities/screening';

export function mapScreeningOption(raw: unknown): ScreeningOption {
  const obj = (raw && typeof raw === 'object') ? (raw as Record<string, unknown>) : {};
  return {
    label: String(obj.label || ''),
    value: String(obj.value || ''),
    points: Number(obj.points ?? 0),
    redFlag: Boolean(obj.red_flag ?? obj.redFlag ?? false),
    triggersHandoff: typeof obj.handoff === 'string' ? obj.handoff : undefined,
  };
}

function mapNumberBounds(obj: Record<string, unknown>): Pick<ScreeningQuestion, 'min' | 'max' | 'unit'> {
  return {
    min: typeof obj.min === 'number' ? obj.min : undefined,
    max: typeof obj.max === 'number' ? obj.max : undefined,
    unit: typeof obj.unit === 'string' ? obj.unit : undefined,
  };
}

export function mapScreeningQuestion(raw: unknown): ScreeningQuestion | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const optionsRaw = Array.isArray(obj.options) ? obj.options : [];
  return {
    id: String(obj.id || ''),
    type: typeof obj.type === 'string' ? obj.type : 'single',
    textDoctorStyle: String(obj.text_doctor_style || obj.textDoctorStyle || ''),
    textPlain: String(obj.text_plain || obj.textPlain || ''),
    whyAsked: typeof obj.why_asked === 'string' ? obj.why_asked : (typeof obj.whyAsked === 'string' ? obj.whyAsked : undefined),
    ...mapNumberBounds(obj),
    showIf: obj.show_if && typeof obj.show_if === 'object' ? (obj.show_if as Record<string, unknown>) : undefined,
    options: optionsRaw.map(mapScreeningOption),
    isCriticalRedFlag: Boolean(obj.is_critical_red_flag ?? obj.isCriticalRedFlag ?? false),
  };
}

export function mapScreeningModule(raw: unknown): ScreeningModule {
  const obj = (raw && typeof raw === 'object') ? (raw as Record<string, unknown>) : {};
  return {
    id: String(obj.id || ''),
    title: String(obj.title || ''),
    description: String(obj.description || obj.disclaimer || ''),
    category: String(obj.category || 'Skrining Dini'),
    iconName: String(obj.icon || obj.icon_name || obj.iconName || 'medical_services'),
    targetCondition: String(obj.target_condition || obj.targetCondition || ''),
    reviewStatus: String(obj.review_status || obj.reviewStatus || 'draft_unreviewed'),
  };
}

export function mapTriggeredRule(raw: unknown): ScreeningTriggeredRule {
  const obj = (raw && typeof raw === 'object') ? (raw as Record<string, unknown>) : {};
  return {
    ruleId: String(obj.rule_id || obj.ruleId || obj.id || ''),
    description: String(obj.description || obj.explanation || ''),
    scoreImpact: Number(obj.score_impact ?? obj.scoreImpact ?? obj.points ?? 0),
  };
}

export function mapScreeningEvaluation(raw: unknown): ScreeningEvaluation {
  const obj = (raw && typeof raw === 'object') ? (raw as Record<string, unknown>) : {};
  const rulesRaw = Array.isArray(obj.triggered_rules || obj.triggeredRules) ? (obj.triggered_rules || obj.triggeredRules) as unknown[] : [];
  const redFlagsRaw = Array.isArray(obj.red_flags || obj.redFlags) ? (obj.red_flags || obj.redFlags) as unknown[] : [];
  const handoffsRaw = Array.isArray(obj.handoff_triggers || obj.handoffTriggers) ? (obj.handoff_triggers || obj.handoffTriggers) as unknown[] : [];
  const nextStepsRaw = Array.isArray(obj.next_steps || obj.nextSteps) ? (obj.next_steps || obj.nextSteps) as unknown[] : [];

  const rawRecordId = obj.record_id ?? obj.recordId;
  return {
    recordId:
      typeof rawRecordId === 'string' && rawRecordId.trim().length > 0
        ? rawRecordId.trim()
        : undefined,
    historySaved: typeof obj.history_saved === 'boolean' ? obj.history_saved : undefined,
    moduleId: String(obj.module_id || obj.moduleId || ''),
    moduleVersion: typeof (obj.module_version ?? obj.moduleVersion) === 'string' ? String(obj.module_version ?? obj.moduleVersion) : null,
    catalogSource: typeof (obj.catalog_source ?? obj.catalogSource) === 'string' ? String(obj.catalog_source ?? obj.catalogSource) : null,
    riskLevel: (obj.risk_level || obj.riskLevel || 'low') as ScreeningRiskLevel,
    score: Number(obj.score ?? 0),
    title: String(obj.title || ''),
    summary: String(obj.summary || ''),
    triggeredRules: rulesRaw.map(mapTriggeredRule),
    redFlags: redFlagsRaw.map(String),
    handoffTriggers: handoffsRaw.map(String),
    nextSteps: nextStepsRaw.map(String),
  };
}

export function mapScreeningRecord(raw: unknown): ScreeningRecord {
  const obj = (raw && typeof raw === 'object') ? (raw as Record<string, unknown>) : {};
  const rulesRaw = Array.isArray(obj.triggered_rules || obj.triggeredRules)
    ? ((obj.triggered_rules || obj.triggeredRules) as unknown[])
    : [];
  const redFlagsRaw = Array.isArray(obj.red_flags || obj.redFlags)
    ? ((obj.red_flags || obj.redFlags) as unknown[])
    : [];
  const handoffsRaw = Array.isArray(obj.handoff_triggers || obj.handoffTriggers)
    ? ((obj.handoff_triggers || obj.handoffTriggers) as unknown[])
    : [];
  const nextStepsRaw = Array.isArray(obj.next_steps || obj.nextSteps)
    ? ((obj.next_steps || obj.nextSteps) as unknown[])
    : [];

  return {
    id: String(obj.id || ''),
    userId: String(obj.user_id || obj.userId || ''),
    moduleId: String(obj.module_id || obj.moduleId || ''),
    moduleVersion: typeof (obj.module_version ?? obj.moduleVersion) === 'string' ? String(obj.module_version ?? obj.moduleVersion) : null,
    catalogSource: typeof (obj.catalog_source ?? obj.catalogSource) === 'string' ? String(obj.catalog_source ?? obj.catalogSource) : null,
    moduleTitle: String(obj.module_title || obj.moduleTitle || ''),
    category: obj.category === 'chronic' ? 'chronic' : 'mild',
    riskLevel: (obj.risk_level || obj.riskLevel || 'low') as ScreeningRiskLevel,
    score: Number(obj.score ?? 0),
    answers: (obj.answers && typeof obj.answers === 'object') ? (obj.answers as Record<string, unknown>) : {},
    triggeredRules: rulesRaw.map(mapTriggeredRule),
    redFlags: redFlagsRaw.map(String),
    handoffTriggers: handoffsRaw.map(String),
    title: String(obj.title || ''),
    summary: String(obj.summary || ''),
    nextSteps: nextStepsRaw.map(String),
    disclaimer: String(obj.disclaimer || ''),
    createdAt: String(obj.created_at || obj.createdAt || new Date().toISOString()),
    updatedAt: typeof obj.updated_at === 'string' ? obj.updated_at : (typeof obj.updatedAt === 'string' ? obj.updatedAt : undefined),
  };
}

export function mapScreeningHistoryResult(raw: unknown): ScreeningHistoryResult {
  const obj = (raw && typeof raw === 'object') ? (raw as Record<string, unknown>) : {};
  const recordsRaw = Array.isArray(obj.records) ? obj.records : [];
  const sumObj = (obj.summary && typeof obj.summary === 'object') ? (obj.summary as Record<string, unknown>) : {};

  return {
    records: recordsRaw.map(mapScreeningRecord),
    summary: {
      totalRecords: Number(sumObj.total_records ?? sumObj.totalRecords ?? recordsRaw.length),
      latestRiskLevel: (sumObj.latest_risk_level || sumObj.latestRiskLevel || null) as ScreeningRiskLevel | null,
      highOrEmergencyCount: Number(sumObj.high_or_emergency_count ?? sumObj.highOrEmergencyCount ?? 0),
      byRiskLevel: (sumObj.by_risk_level || sumObj.byRiskLevel || {}) as Record<string, number>,
      byCategory: (sumObj.by_category || sumObj.byCategory || {}) as Record<string, number>,
    },
  };
}
