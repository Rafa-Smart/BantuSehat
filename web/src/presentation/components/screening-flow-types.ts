import type { JourneyScanTab } from '@/domain/entities/clinical-journey';

export type ScreeningStage = 'prepare' | 'practice' | 'active' | 'result';
export type IndicativeStatus = 'normal' | 'monitor' | 'consult';
export type ReliabilityGrade = 'high' | 'medium' | 'low';

export interface MethodologyReference {
  title: string;
  protocolSummary: string;
  metricNotes: string;
  validationStatus?: string;
  citations: readonly string[];
  limitations: string;
}

export interface ScreeningMetricTile {
  label: string;
  value: string;
  sublabel?: string;
  tone?: 'navy' | 'green' | 'amber' | 'rose';
}

export interface EarlyDetectionChatHandoffProp {
  instrumentTab: JourneyScanTab;
  instrumentLabel: string;
  summary: string;
  measurementId?: string | null;
}
