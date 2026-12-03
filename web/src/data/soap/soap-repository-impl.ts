import type { ExportedDocument, SoapRecord } from '@/domain/entities/soap';
import type {
  ISoapRepository,
  SoapExportQuery,
  SoapPreviewQuery,
} from '@/domain/repositories/soap-repository';
import { DefaultSoapClient, type SoapClient } from './soap-client';
import { parseSoapExportResponse, parseSoapPreviewResponse } from './soap-mappers';

export class SoapRepositoryImpl implements ISoapRepository {
  constructor(private readonly client: SoapClient = new DefaultSoapClient()) {}

  async getSoapPreview(query?: SoapPreviewQuery): Promise<SoapRecord> {
    const raw = await this.client.fetchSoapPreview({
      consultation_id: query?.consultationId,
      patient_latitude: query?.latitude,
      patient_longitude: query?.longitude,
      manual_note: query?.manualNote,
      lab_record_ids: query?.labRecordIds,
      skin_record_ids: query?.skinRecordIds,
      wound_record_ids: query?.woundRecordIds,
    });
    return parseSoapPreviewResponse(raw);
  }

  async exportSoapDocument(query: SoapExportQuery): Promise<ExportedDocument> {
    const raw = await this.client.fetchSoapExport({
      record_id: query.recordId,
      format: query.format ?? 'html',
    });
    return parseSoapExportResponse(raw, query.recordId);
  }
}
