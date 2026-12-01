import type {
  LabScanResult,
  SkinScanResult,
  WoundScanResult,
} from '@/domain/entities/scanner';
import type { IScannerRepository } from '@/domain/repositories/scanner-repository';
import {
  DefaultScannerClient,
  type ScannerClient,
} from './scanner-client';
import {
  parseLabScanResponse,
  parseSkinScanResponse,
  parseWoundScanResponse,
} from './scanner-mappers';

export class ScannerRepositoryImpl implements IScannerRepository {
  private readonly client: ScannerClient;

  constructor(client?: ScannerClient) {
    this.client = client ?? new DefaultScannerClient();
  }

  async uploadAndAnalyzeLabDocument(params: {
    file: File;
    gender: 'male' | 'female';
    patientAgeYears?: number;
    consultationId?: string;
  }): Promise<LabScanResult> {
    const raw = await this.client.uploadLabDocument(
      params.file,
      params.gender,
      params.patientAgeYears,
      params.consultationId,
    );
    return parseLabScanResponse(raw);
  }

  async uploadAndAnalyzeSkinLesion(params: {
    file: File;
    patientNotes?: string;
    evolvingSigns?: boolean | null;
    consultationId?: string;
  }): Promise<SkinScanResult> {
    const raw = await this.client.uploadSkinLesion(
      params.file,
      params.patientNotes,
      params.evolvingSigns,
      params.consultationId,
    );
    return parseSkinScanResponse(raw);
  }

  async uploadAndAnalyzeWound(params: {
    file: File;
    patientNotes?: string;
    consultationId?: string;
  }): Promise<WoundScanResult> {
    const raw = await this.client.uploadWoundImage(
      params.file,
      params.patientNotes,
      params.consultationId,
    );
    return parseWoundScanResponse(raw);
  }
}
