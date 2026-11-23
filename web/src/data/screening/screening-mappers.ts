import type {
  ScreeningEvaluation,
  ScreeningModule,
  ScreeningOption,
  ScreeningQuestion,
  ScreeningRiskLevel,
  ScreeningTriggeredRule,
} from '@/domain/entities/screening';

export function mapScreeningOption(raw: unknown): ScreeningOption {
  const obj = (raw && typeof raw === 'object') ? (raw as Record<string, unknown>) : {};
  return {
    label: String(obj.label || ''),
    value: String(obj.value || ''),
    score: Number(obj.score ?? 0),
    redFlag: Boolean(obj.red_flag ?? obj.redFlag ?? false),
    triggersHandoff: typeof obj.triggers_handoff === 'string' ? obj.triggers_handoff : (typeof obj.triggersHandoff === 'string' ? obj.triggersHandoff : undefined),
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
    whyAsked: typeof obj.why_asked === 'string' ? obj.why_asked : (typeof obj.whyAsked === 'string' ? obj.whyAsked : undefined),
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

  return {
    moduleId: String(obj.module_id || obj.moduleId || ''),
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
