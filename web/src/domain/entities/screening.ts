export type ScreeningRiskLevel = 'low' | 'medium' | 'high' | 'emergency';

export interface ScreeningOption {
  label: string;
  value: string;
  score: number;
  redFlag?: boolean;
  triggersHandoff?: string;
}

export interface ScreeningQuestion {
  id: string;
  type?: string;
  textDoctorStyle: string;
  whyAsked?: string;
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
}

export interface ScreeningTriggeredRule {
  ruleId: string;
  description: string;
  scoreImpact: number;
}

export interface ScreeningEvaluation {
  moduleId: string;
  riskLevel: ScreeningRiskLevel;
  score: number;
  title: string;
  summary: string;
  triggeredRules: ScreeningTriggeredRule[];
  redFlags: string[];
  handoffTriggers: string[];
  nextSteps: string[];
}
