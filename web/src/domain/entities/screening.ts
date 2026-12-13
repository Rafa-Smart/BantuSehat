export type ScreeningRiskLevel = 'low' | 'medium' | 'high' | 'emergency';

export interface ScreeningOption {
  label: string;
  value: string;
  /** Poin dari backend (`points`). */
  points: number;
  redFlag?: boolean;
  triggersHandoff?: string;
}

export interface ScreeningQuestion {
  id: string;
  type?: string;
  textDoctorStyle: string;
  textPlain: string;
  whyAsked?: string;
  /** Batas pertanyaan angka (opsional). */
  min?: number;
  max?: number;
  unit?: string;
  showIf?: Record<string, unknown>;
  options: ScreeningOption[];
  isCriticalRedFlag?: boolean;
}

export interface ScreeningModule {
  id: string;
  title: string;
  description: string;
  category: string;
  iconName: string;
  targetCondition: string;
  reviewStatus?: string;
}

export interface ScreeningTriggeredRule {
  ruleId: string;
  description: string;
  scoreImpact: number;
}

export interface ScreeningEvaluation {
  readonly recordId?: string;
  readonly historySaved?: boolean;
  moduleId: string;
  moduleVersion?: string | null;
  catalogSource?: string | null;
  riskLevel: ScreeningRiskLevel;
  score: number;
  title: string;
  summary: string;
  triggeredRules: ScreeningTriggeredRule[];
  redFlags: string[];
  handoffTriggers: string[];
  nextSteps: string[];
}

export interface ScreeningRecord {
  id: string;
  userId: string;
  moduleId: string;
  moduleVersion?: string | null;
  catalogSource?: string | null;
  moduleTitle: string;
  category: 'mild' | 'chronic';
  riskLevel: ScreeningRiskLevel;
  score: number;
  answers: Record<string, unknown>;
  triggeredRules: ScreeningTriggeredRule[];
  redFlags: string[];
  handoffTriggers: string[];
  title: string;
  summary: string;
  nextSteps: string[];
  disclaimer: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ScreeningHistorySummary {
  totalRecords: number;
  latestRiskLevel?: ScreeningRiskLevel | null;
  highOrEmergencyCount: number;
  byRiskLevel: Record<string, number>;
  byCategory: Record<string, number>;
}

export interface ScreeningHistoryResult {
  records: ScreeningRecord[];
  summary: ScreeningHistorySummary;
}
