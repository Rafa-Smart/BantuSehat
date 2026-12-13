import { ApiEndpoints, BFF_BASE } from '@/core/network/api-endpoints';
import { CSRF_HEADER } from '@/core/security/csrf';

export interface ScannerClient {
  listSkinHistory(limit?: number): Promise<unknown>;
  listWoundHistory(limit?: number): Promise<unknown>;
  uploadLabDocument(file: File, gender: 'male' | 'female', patientAgeYears?: number, consultationId?: string): Promise<unknown>;
  uploadSkinLesion(
    file: File,
    notes?: string,
    evolvingSigns?: boolean | null,
    consultationId?: string,
    includeProfile?: boolean,
  ): Promise<unknown>;
  uploadWoundImage(file: File, notes?: string, consultationId?: string, includeProfile?: boolean): Promise<unknown>;
}

export class DefaultScannerClient implements ScannerClient {
  private async getHistory(endpoint: string, limit = 20): Promise<unknown> {
    const safeLimit = Math.min(50, Math.max(1, Math.trunc(limit)));
    const response = await fetch(`${BFF_BASE}${endpoint}?limit=${safeLimit}`, {
      method: 'GET',
      cache: 'no-store',
    });
    if (!response.ok) {
      let detail = 'Riwayat pemindaian sementara tidak tersedia.';
      try {
        const body = (await response.json()) as { detail?: string };
        if (typeof body.detail === 'string') detail = body.detail;
      } catch {
        // Keep safe fallback.
      }
      throw new Error(detail);
    }
    return response.json();
  }

  listSkinHistory(limit = 20): Promise<unknown> {
    return this.getHistory(ApiEndpoints.skinHistory, limit);
  }

  listWoundHistory(limit = 20): Promise<unknown> {
    return this.getHistory(ApiEndpoints.woundHistory, limit);
  }

  async uploadLabDocument(
    file: File,
    gender: 'male' | 'female',
    patientAgeYears?: number,
    consultationId?: string,
  ): Promise<unknown> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('gender', gender);
    if (patientAgeYears !== undefined) {
      formData.append('patient_age_years', String(patientAgeYears));
    }
    if (consultationId) {
      formData.append('consultation_id', consultationId);
    }

    const response = await fetch(`${BFF_BASE}${ApiEndpoints.labUploadDocument}`, {
      method: 'POST',
      headers: {
        [CSRF_HEADER]: '1',
      },
      body: formData,
    });

    if (!response.ok) {
      let errorDetail = 'Layanan ekstraksi dokumen laboratorium belum merespons.';
      try {
        const body = (await response.json()) as { detail?: string };
        if (typeof body.detail === 'string') {
          errorDetail = body.detail;
        }
      } catch {
        // Fallback default message
      }
      throw new Error(errorDetail);
    }

    return response.json();
  }

  async uploadSkinLesion(
    file: File,
    notes?: string,
    evolvingSigns?: boolean | null,
    consultationId?: string,
    includeProfile = false,
  ): Promise<unknown> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('include_profile', includeProfile ? 'true' : 'false');
    if (notes) {
      formData.append('patient_notes', notes);
    }
    if (evolvingSigns !== undefined && evolvingSigns !== null) {
      formData.append('evolving_signs', String(evolvingSigns));
    }
    if (consultationId) {
      formData.append('consultation_id', consultationId);
    }

    const response = await fetch(`${BFF_BASE}${ApiEndpoints.skinAnalyze}`, {
      method: 'POST',
      headers: {
        [CSRF_HEADER]: '1',
      },
      body: formData,
    });

    if (!response.ok) {
      let errorDetail = 'Layanan analisis lesi kulit belum merespons.';
      try {
        const body = (await response.json()) as { detail?: string };
        if (typeof body.detail === 'string') {
          errorDetail = body.detail;
        }
      } catch {
        // Fallback default message
      }
      throw new Error(errorDetail);
    }

    return response.json();
  }

  async uploadWoundImage(
    file: File,
    notes?: string,
    consultationId?: string,
    includeProfile = false,
  ): Promise<unknown> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('include_profile', includeProfile ? 'true' : 'false');
    if (notes) {
      formData.append('patient_notes', notes);
    }
    if (consultationId) {
      formData.append('consultation_id', consultationId);
    }

    const response = await fetch(`${BFF_BASE}${ApiEndpoints.woundAnalyze}`, {
      method: 'POST',
      headers: {
        [CSRF_HEADER]: '1',
      },
      body: formData,
    });

    if (!response.ok) {
      let errorDetail = 'Layanan analisis luka belum merespons.';
      try {
        const body = (await response.json()) as { detail?: string };
        if (typeof body.detail === 'string') {
          errorDetail = body.detail;
        }
      } catch {
        // Fallback default message
      }
      throw new Error(errorDetail);
    }

    return response.json();
  }
}
