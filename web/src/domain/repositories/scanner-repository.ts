import type {
  LabScanResult,
  SkinScanResult,
  WoundScanResult,
} from '../entities/scanner';

export interface IScannerRepository {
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
  }): Promise<SkinScanResult>;

  uploadAndAnalyzeWound(params: {
    file: File;
    patientNotes?: string;
    consultationId?: string;
  }): Promise<WoundScanResult>;
}
