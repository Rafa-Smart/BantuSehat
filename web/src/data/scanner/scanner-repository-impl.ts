import type {
  LabScanResult,
  SkinScanResult,
  WoundScanResult,
  SkinScanHistoryItem,
  WoundScanHistoryItem,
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
  parseSkinScanHistory,
  parseWoundScanHistory,
} from './scanner-mappers';

export class ScannerRepositoryImpl implements IScannerRepository {
  private readonly client: ScannerClient;

  constructor(client?: ScannerClient) {
    this.client = client ?? new DefaultScannerClient();
  }

  async listSkinScanHistory(limit = 20): Promise<SkinScanHistoryItem[]> {
    return parseSkinScanHistory(await this.client.listSkinHistory(limit));
  }

  async listWoundScanHistory(limit = 20): Promise<WoundScanHistoryItem[]> {
    return parseWoundScanHistory(await this.client.listWoundHistory(limit));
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
    includeProfile?: boolean;
  }): Promise<SkinScanResult> {
    const raw = await this.client.uploadSkinLesion(
      params.file,
      params.patientNotes,
      params.evolvingSigns,
      params.consultationId,
      params.includeProfile ?? false,
    );
    return parseSkinScanResponse(raw);
  }

  async uploadAndAnalyzeWound(params: {
    file: File;
    patientNotes?: string;
    consultationId?: string;
    includeProfile?: boolean;
  }): Promise<WoundScanResult> {
    const raw = await this.client.uploadWoundImage(
      params.file,
      params.patientNotes,
      params.consultationId,
      params.includeProfile ?? false,
    );
    return parseWoundScanResponse(raw);
  }
}
