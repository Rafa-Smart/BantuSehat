import type {
  LabScanResult,
  SkinScanResult,
  WoundScanResult,
  SkinScanHistoryItem,
  WoundScanHistoryItem,
} from '../entities/scanner';

export interface IScannerRepository {
  listSkinScanHistory(limit?: number): Promise<SkinScanHistoryItem[]>;

  listWoundScanHistory(limit?: number): Promise<WoundScanHistoryItem[]>;

  uploadAndAnalyzeLabDocument(params: {
    file: File;
    gender: 'male' | 'female';
    patientAgeYears?: number;
    consultationId?: string;
  }): Promise<LabScanResult>;

  uploadAndAnalyzeSkinLesion(params: {
    file: File;
    patientNotes?: string;
    evolvingSigns?: boolean | null;
    consultationId?: string;
    includeProfile?: boolean;
  }): Promise<SkinScanResult>;

  uploadAndAnalyzeWound(params: {
    file: File;
    patientNotes?: string;
    consultationId?: string;
    includeProfile?: boolean;
  }): Promise<WoundScanResult>;
}
