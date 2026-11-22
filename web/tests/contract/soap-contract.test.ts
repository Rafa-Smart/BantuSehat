import { describe, expect, it, vi } from 'vitest';
import type { SoapClient } from '@/data/soap/soap-client';
import { SoapRepositoryImpl } from '@/data/soap/soap-repository-impl';

describe('SOAP RME Contract Tests', () => {
  const sampleHash = 'a'.repeat(64);

  it('calls client.fetchSoapPreview with query and returns parsed SoapRecord', async () => {
    const mockClient: SoapClient = {
      fetchSoapPreview: vi.fn().mockResolvedValue({
        record_id: 'rec-rme-001',
        record_number: 'RME-202611-0001',
        created_at: '2026-11-23T08:00:00Z',
        patient_name: 'Siti Rahma',
        patient_nik_masked: '3201**********09',
        patient_age: 28,
        patient_gender: 'Perempuan',
        subjective: {
          chief_complaint: 'Luka lecet pada lengan kanan bawah dan perih',
          duration_days: 1,
          pain_scale: 3,
          consultation_summary: 'Luka lecet akibat terjatuh dari sepeda motor ringan.',
        },
        objective: {
          lab_findings: [],
          skin_findings: null,
          wound_findings: {
            wound_type: 'Luka Lecet Ekskoriasi',
            healing_phase: 'Inflamasi',
            estimated_days: '3-5 hari',
            infection_signs: false,
            tetanus_risk: false,
          },
          summary: 'Tekanan darah 120/80 mmHg, Nadi 76x/menit',
        },
        assessment: {
          primary_diagnosis: {
            name: 'Abrasion of forearm',
            icd10: 'S50.811A',
          },
          clinical_impression: 'Ekskoriasi superfisial tanpa tanda infeksi aktif.',
        },
        plan: {
          referral_recommendation: 'Perawatan mandiri di rumah jika tidak muncul nanah atau demam.',
          nearest_referral_facility: {
            facility_name: 'Puskesmas Gambir',
          },
          suggested_medications: ['Povidone Iodine 10% larutan antiseptik', 'Kassa steril dan plester hipoalergenik'],
          first_aid_action: 'Cuci luka dengan air mengalir atau NaCl 0.9%, oleskan antiseptik tipis, tutup kassa.',
        },
        integrity_hash_sha256: sampleHash,
        verification_url: 'https://satusehat.kemkes.go.id/verify/rec-rme-001',
        legal_disclaimer: 'Dokumen RME ini terdaftar secara sah sesuai regulasi Kemenkes.',
      }),
      fetchSoapExport: vi.fn(),
    };

    const repo = new SoapRepositoryImpl(mockClient);
    const result = await repo.getSoapPreview({
      consultationId: 'c-100',
      latitude: -6.175,
      longitude: 106.827,
    });

    expect(mockClient.fetchSoapPreview).toHaveBeenCalledWith({
      consultation_id: 'c-100',
      patient_latitude: -6.175,
      patient_longitude: 106.827,
    });
    expect(result.recordId).toBe('rec-rme-001');
    expect(result.patient.fullName).toBe('Siti Rahma');
    expect(result.patient.maskedNik).toBe('3201**********09');
    expect(result.digitalSignatureSha256).toBe(sampleHash);
    expect(result.assessment.primaryDiagnoses[0]).toBe('Abrasion of forearm');
    expect(result.assessment.icd10Codes[0]).toBe('S50.811A');
  });

  it('calls client.fetchSoapExport and returns parsed ExportedDocument', async () => {
    const mockClient: SoapClient = {
      fetchSoapPreview: vi.fn(),
      fetchSoapExport: vi.fn().mockResolvedValue({
        record_id: 'rec-rme-001',
        content: '<!DOCTYPE html><html><head><title>RME Resmi</title></head><body><h1>RME</h1></body></html>',
        mime_type: 'text/html; charset=utf-8',
        filename: 'RME-SitiRahma-20261123.html',
      }),
    };

    const repo = new SoapRepositoryImpl(mockClient);
    const result = await repo.exportSoapDocument({
      recordId: 'rec-rme-001',
      format: 'html',
    });

    expect(mockClient.fetchSoapExport).toHaveBeenCalledWith({
      record_id: 'rec-rme-001',
      format: 'html',
    });
    expect(result.recordId).toBe('rec-rme-001');
    expect(result.filename).toBe('RME-SitiRahma-20261123.html');
    expect(result.content).toContain('<!DOCTYPE html>');
  });

  it('propagates client errors correctly', async () => {
    const mockClient: SoapClient = {
      fetchSoapPreview: vi.fn().mockRejectedValue(new Error('Koneksi jaringan terputus')),
      fetchSoapExport: vi.fn(),
    };

    const repo = new SoapRepositoryImpl(mockClient);
    await expect(repo.getSoapPreview()).rejects.toThrow('Koneksi jaringan terputus');
  });
});
