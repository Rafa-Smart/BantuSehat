import { ApiEndpoints, BFF_BASE } from '@/core/network/api-endpoints';
import { CSRF_HEADER } from '@/core/security/csrf';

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
}

export class DefaultSoapClient implements SoapClient {
  async fetchSoapPreview(body: {
    consultation_id?: string;
    patient_latitude?: number;
    patient_longitude?: number;
    manual_note?: string;
    lab_record_ids?: string[];
    skin_record_ids?: string[];
    wound_record_ids?: string[];
  }): Promise<unknown> {
    const response = await fetch(`${BFF_BASE}${ApiEndpoints.soapPreview}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [CSRF_HEADER]: '1',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      let errorDetail = 'Pratinjau rekam medis SOAP belum berhasil dimuat. Coba lagi nanti.';
      try {
        const json = (await response.json()) as { detail?: string };
        if (typeof json.detail === 'string') {
          errorDetail = json.detail;
        }
      } catch {
        // Fallback default message
      }
      throw new Error(errorDetail);
    }

    return response.json();
  }

  async fetchSoapExport(body: { record_id: string; format?: string }): Promise<unknown> {
    const response = await fetch(`${BFF_BASE}${ApiEndpoints.soapExport}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [CSRF_HEADER]: '1',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      let errorDetail = 'Dokumen rekam medis SOAP belum dapat diekspor. Coba lagi nanti.';
      try {
        const json = (await response.json()) as { detail?: string };
        if (typeof json.detail === 'string') {
          errorDetail = json.detail;
        }
      } catch {
        // Fallback default message
      }
      throw new Error(errorDetail);
    }

    return response.json();
  }
}
