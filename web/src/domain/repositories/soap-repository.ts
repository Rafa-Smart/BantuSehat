import type { ExportedDocument, SoapRecord } from '../entities/soap';

export interface SoapPreviewQuery {
  consultationId?: string;
  latitude?: number;
  longitude?: number;
  manualNote?: string;
  labRecordIds?: string[];
  skinRecordIds?: string[];
  woundRecordIds?: string[];
}

export interface SoapExportQuery {
  recordId: string;
  format?: 'html';
}

export interface ISoapRepository {
  getSoapPreview(query?: SoapPreviewQuery): Promise<SoapRecord>;
  exportSoapDocument(query: SoapExportQuery): Promise<ExportedDocument>;
}
