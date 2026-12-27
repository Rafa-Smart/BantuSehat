import type { PatientScanSummary } from '@/domain/scanner/patient-summary';
import type { ScanExplanation } from '@/domain/scanner/scan-explanation';
import type { ScanTraceStep } from '@/domain/scanner/scan-trace';
import type { ClinicalCitation } from './chat';

export type { ClinicalCitation };

// --- LabScan Entities ---
export type BiomarkerStatus = 'normal' | 'low' | 'high' | 'panic';

export function parseBiomarkerStatus(val: string): BiomarkerStatus {
  switch (val.toLowerCase()) {
    case 'low':
      return 'low';
    case 'high':
      return 'high';
    case 'panic':
    case 'kritis':
      return 'panic';
    default:
      return 'normal';
  }
}

export function getBiomarkerStatusLabel(status: BiomarkerStatus): string {
  switch (status) {
    case 'normal':
      return 'NORMAL';
    case 'low':
      return 'RENDAH';
    case 'high':
      return 'TINGGI';
    case 'panic':
      return 'NILAI PANIK (KRITIS)';
  }
}

export interface LabBiomarker {
  testName: string;
  loincCode: string;
  value: number;
  unit: string;
  status: BiomarkerStatus;
  refLow?: number;
  refHigh?: number;
  panicLow?: number;
  panicHigh?: number;
  description?: string;
  referenceSource?: 'report' | 'standard';
}

export interface LabReportedPercentage {
  testName: string;
  value: number;
}

export interface LabScanResult {
  recordId: string | null;
  biomarkers: LabBiomarker[];
  hasPanicValues: boolean;
  panicAlerts: string[];
  summary: string;
  citations: ClinicalCitation[];
  citedGuidelines?: string[];
  reportedPercentages?: LabReportedPercentage[];
  explanation?: ScanExplanation;
  patientSummary?: PatientScanSummary;
  /** Baris dokumen yang terbaca tetapi belum dinilai otomatis (ditampilkan apa adanya). */
  unreadRows?: string[];
}

// --- DermaScan Entities ---
export interface AbcdeCriteria {
  asymmetry: boolean;
  borderIrregularity: boolean;
  colorVariegation: boolean;
  diameterGreaterThan6mm: boolean | null;
  evolving: boolean | null;
  positiveVisualFindings: number;
}

export function isAbcdeHighSuspicion(abcde: AbcdeCriteria): boolean {
  return abcde.positiveVisualFindings >= 3;
}

export interface HamClassProbability {
  classCode: string; // mel, nv, bcc, akiec, bkl, df, vasc
  label: string;
  probability: number;
}

export function formatHamPercentage(prob: number): string {
  return `${(prob * 100).toFixed(1)}%`;
}

export type SkinRiskCategory = 'unknown' | 'low' | 'moderate' | 'high' | 'urgent';

export interface SkinScanResult {
  recordId: string;
  predictedClass: string;
  label: string;
  confidence: number;
  abcde: AbcdeCriteria;
  classProbabilities: HamClassProbability[];
  riskCategory: SkinRiskCategory;
  visualDescription: string;
  recommendation: string;
  focusOverlayBase64?: string | null;
  citations: ClinicalCitation[];
  profileRiskFlags?: string[];
  analysisTrace?: ScanTraceStep[];
  explanation?: ScanExplanation;
  patientSummary?: PatientScanSummary;
}

export function isSkinMalignantRisk(result: SkinScanResult): boolean {
  return result.riskCategory === 'urgent' || result.riskCategory === 'high';
}

export interface SkinScanHistoryItem {
  recordId: string;
  predictedClass: string;
  confidence: number;
  riskLevel: SkinRiskCategory;
  imageUrl: string | null;
  focusOverlayUrl: string | null;
  createdAt: string | null;
}

// --- WoundScan Entities ---
export interface WoundFirstAidGuidance {
  dos: string[];
  donts: string[];
  immediateCleanInstruction: string;
}

export type WoundEmergencyLevel = 'green' | 'yellow' | 'red';

export interface WoundScanResult {
  recordId: string;
  woundType: string;
  label: string;
  burnDegree?: number | null; // 1, 2, 3
  healingPhase?: string | null;
  estimatedHealingMinDays?: number | null;
  estimatedHealingMaxDays?: number | null;
  estimatedHealingDays?: number | null;
  isInfected: boolean;
  tetanusRisk: boolean;
  emergencyLevel: WoundEmergencyLevel;
  firstAid: WoundFirstAidGuidance;
  recommendation: string;
  citations: ClinicalCitation[];
  profileRiskFlags?: string[];
  analysisTrace?: ScanTraceStep[];
  explanation?: ScanExplanation;
  patientSummary?: PatientScanSummary;
}

export function isWoundSevere(result: WoundScanResult): boolean {
  return result.emergencyLevel !== 'green';
}

export interface WoundScanHistoryItem {
  recordId: string;
  woundType: string;
  infectionSigns: boolean;
  tetanusRisk: boolean | null;
  emergencyLevel: WoundEmergencyLevel | null;
  clinicalSummary: string | null;
  imageUrl: string | null;
  createdAt: string | null;
}
