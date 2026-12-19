import { ApiEndpoints, BFF_BASE } from '@/core/network/api-endpoints';
import { CSRF_HEADER } from '@/core/security/csrf';
import type { SoapSourcesPayload } from '@/domain/entities/soap';

async function postSoapJson(
  endpoint: string,
  body: unknown,
  fallbackMessage: string,
): Promise<unknown> {
  const response = await fetch(`${BFF_BASE}${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      [CSRF_HEADER]: '1',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    let errorDetail = fallbackMessage;
    try {
      const json = (await response.json()) as { detail?: string };
      if (typeof json.detail === 'string' && json.detail.trim()) {
        errorDetail = json.detail;
      }
    } catch {
      // Fallback default message
    }
    throw new Error(errorDetail);
  }

  return response.json();
}

export interface SoapClient {
  fetchSoapPreview(body: {
    consultation_id?: string;
    patient_latitude?: number;
    patient_longitude?: number;
    manual_note?: string;
    lab_record_ids?: string[];
    skin_record_ids?: string[];
    wound_record_ids?: string[];
  }): Promise<unknown>;

  fetchSoapExport(body: { record_id: string; format?: string }): Promise<unknown>;

  previewSoapEvidence?(sources: SoapSourcesPayload): Promise<unknown>;

  saveToSoap?(body: {
    mode: 'new' | 'append';
    target_record_id?: string;
    sources: SoapSourcesPayload;
  }): Promise<unknown>;
}

export class DefaultSoapClient implements SoapClient {
  fetchSoapPreview(body: {
    consultation_id?: string;
    patient_latitude?: number;
    patient_longitude?: number;
    manual_note?: string;
    lab_record_ids?: string[];
    skin_record_ids?: string[];
    wound_record_ids?: string[];
  }): Promise<unknown> {
    return postSoapJson(
      ApiEndpoints.soapPreview,
      body,
      'Pratinjau rekam medis SOAP belum berhasil dimuat. Coba lagi nanti.',
    );
  }

  fetchSoapExport(body: { record_id: string; format?: string }): Promise<unknown> {
    return postSoapJson(
      ApiEndpoints.soapExport,
      body,
      'Dokumen rekam medis SOAP belum dapat diekspor. Coba lagi nanti.',
    );
  }

  previewSoapEvidence(sources: SoapSourcesPayload): Promise<unknown> {
    return postSoapJson(
      ApiEndpoints.soapEvidencePreview,
      sources,
      'Data klinis belum berhasil dimuat. Coba lagi nanti.',
    );
  }

  saveToSoap(body: {
    mode: 'new' | 'append';
    target_record_id?: string;
    sources: SoapSourcesPayload;
    group_id?: string;
    new_group_name?: string;
  }): Promise<unknown> {
    return postSoapJson(
      ApiEndpoints.soapSave,
      body,
      'Dokumen SOAP belum berhasil disimpan. Coba lagi nanti.',
    );
  }
}

export const defaultSoapClient = new DefaultSoapClient();
