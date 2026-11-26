import { describe, expect, it, vi } from 'vitest';
import {
  FALLBACK_PATIENT_CONSENT,
  PatientConsentRepositoryImpl,
} from '@/data/patient-consent/patient-consent-repository-impl';
import { AcceptPatientConsentUseCase } from '@/domain/usecases/accept-patient-consent';
import { GetPatientConsentUseCase } from '@/domain/usecases/get-patient-consent';
import { WithdrawPatientConsentUseCase } from '@/domain/usecases/withdraw-patient-consent';

describe('Patient Consent Domain & Data Layer', () => {
  it('provides official fallback consent notice when offline or backend unreachable', async () => {
    const mockFetcher = vi.fn().mockRejectedValue(new Error('Network error'));
    const repo = new PatientConsentRepositoryImpl(mockFetcher);
    const useCase = new GetPatientConsentUseCase(repo);

    const status = await useCase.execute();

    expect(status.accepted).toBe(false);
    expect(status.noticeVersion).toBe('2026-11-11-v2');
    expect(status.noticeTitle).toBe('Pemberitahuan privasi dan data kesehatan');
    expect(status.noticeSections).toHaveLength(5);
    expect(status.noticeSections[0]?.heading).toBe('Data yang diproses');
  });

  it('parses valid consent status from backend API response', async () => {
    const mockResponse = {
      accepted: true,
      notice_version: '2026-11-11-v2',
      accepted_at: '2026-11-22T10:00:00Z',
      notice: {
        version: '2026-11-11-v2',
        title: 'Pemberitahuan privasi dan data kesehatan',
        sections: [
          { heading: 'Data yang diproses', body: 'Penjelasan data' },
          { heading: 'Penyimpanan dan penghapusan', body: 'Penjelasan simpan' },
          { heading: 'Pemrosesan oleh penyedia AI', body: 'Penjelasan AI' },
          { heading: 'Pencarian fasilitas dan lokasi', body: 'Penjelasan lokasi' },
          { heading: 'Batasan kesehatan', body: 'Penjelasan non-diagnosis' },
        ],
      },
    };

    const mockFetcher = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockResponse,
    });

    const repo = new PatientConsentRepositoryImpl(mockFetcher);
    const useCase = new GetPatientConsentUseCase(repo);

    const status = await useCase.execute();

    expect(status.accepted).toBe(true);
    expect(status.noticeVersion).toBe('2026-11-11-v2');
    expect(status.acceptedAt).toBe('2026-11-22T10:00:00Z');
    expect(status.noticeSections).toHaveLength(5);
  });

  it('accepts consent and transmits payload to backend', async () => {
    const mockFetcher = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        accepted: true,
        notice_version: '2026-11-11-v2',
        accepted_at: '2026-11-22T12:00:00Z',
        notice: {
          version: '2026-11-11-v2',
          title: 'Pemberitahuan privasi dan data kesehatan',
          sections: FALLBACK_PATIENT_CONSENT.noticeSections,
        },
      }),
    });

    const repo = new PatientConsentRepositoryImpl(mockFetcher);
    const useCase = new AcceptPatientConsentUseCase(repo);

    const result = await useCase.execute('2026-11-11-v2');

    expect(result.accepted).toBe(true);
    expect(result.acceptedAt).toBe('2026-11-22T12:00:00Z');
    expect(mockFetcher).toHaveBeenCalledWith(
      '/api/healty/privacy/consent',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'content-type': 'application/json' }),
      }),
    );
  });

  it('withdraws consent successfully', async () => {
    const mockFetcher = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ status: 'withdrawn' }),
    });

    const repo = new PatientConsentRepositoryImpl(mockFetcher);
    const useCase = new WithdrawPatientConsentUseCase(repo);

    await useCase.execute();

    expect(mockFetcher).toHaveBeenCalledWith(
      '/api/healty/privacy/consent/withdraw',
      expect.objectContaining({
        method: 'POST',
      }),
    );
  });

  it('throws descriptive error when accept fails with 401 or detail message', async () => {
    const mockFetcher401 = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ detail: 'Silakan masuk untuk mengakses data pasien.' }),
    });

    const repo401 = new PatientConsentRepositoryImpl(mockFetcher401);
    await expect(repo401.accept('2026-11-11-v2')).rejects.toThrow(
      'Silakan masuk untuk mengakses data pasien.',
    );

    const mockFetcher409 = vi.fn().mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({
        detail: 'Pemberitahuan privasi sudah diperbarui. Muat ulang sebelum menyetujui.',
      }),
    });

    const repo409 = new PatientConsentRepositoryImpl(mockFetcher409);
    await expect(repo409.accept('2026-11-11-v1')).rejects.toThrow(
      'Pemberitahuan privasi sudah diperbarui. Muat ulang sebelum menyetujui.',
    );
  });
});

