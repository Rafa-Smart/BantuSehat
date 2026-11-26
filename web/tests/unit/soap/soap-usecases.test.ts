import { describe, expect, it, vi } from 'vitest';
import { GetSoapPreviewUseCase } from '@/domain/usecases/get-soap-preview';
import { ExportSoapDocumentUseCase } from '@/domain/usecases/export-soap-document';
import type { ISoapRepository } from '@/domain/repositories/soap-repository';
import type { SoapRecord } from '@/domain/entities/soap';

describe('SOAP & RME Use Cases', () => {
  const dummyRecord: SoapRecord = {
    recordId: 'rec-soap-100',
    recordNumber: 'RME-20261123-001',
    createdAt: '2026-11-23T08:30:00Z',
    patient: {
      fullName: 'Siti Aminah',
      maskedNik: '3201**********05',
      gender: 'Perempuan',
      ageYears: 28,
    },
    subjective: {
      chiefComplaint: 'Batuk berdahak dan pilek 4 hari',
      durationDays: 4,
      painScale: 2,
    },
    objective: {
      labFindings: [],
      skinFindings: [],
      woundFindings: [],
      summary: 'Faring hiperemis ringan.',
    },
    assessment: {
      primaryDiagnoses: ['Infeksi Saluran Pernapasan Akut (ISPA)'],
      icd10Codes: ['J06.9'],
      clinicalImpression: 'Common cold / nasofaringitis akut.',
    },
    plan: {
      referralRecommendation: 'Istirahat dan evaluasi bila memburuk.',
      suggestedMedications: ['Paracetamol 500mg bila demam'],
      firstAidAction: 'Istirahat cukup, perbanyak minum air hangat.',
    },
    digitalSignatureSha256: 'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90',
    verificationQrUrl: 'https://bantusehat.id/verify/rec-soap-100',
    legalDisclaimer: 'Pratinjau otomatis Permenkes No. 24/2022.',
  };

  const createMockRepo = (): ISoapRepository => ({
    getSoapPreview: vi.fn().mockResolvedValue(dummyRecord),
    exportSoapDocument: vi.fn().mockResolvedValue({
      recordId: 'rec-soap-100',
      content: '<!doctype html><html><body>SOAP RME</body></html>',
      mimeType: 'text/html',
      filename: 'RME-20261123-001.html',
    }),
  });

  describe('GetSoapPreviewUseCase', () => {
    it('executes without query parameters and returns soap record', async () => {
      const repo = createMockRepo();
      const useCase = new GetSoapPreviewUseCase(repo);

      const res = await useCase.execute();
      expect(repo.getSoapPreview).toHaveBeenCalledWith(undefined);
      expect(res.recordId).toBe('rec-soap-100');
    });

    it('passes valid coordinate pairs to repository', async () => {
      const repo = createMockRepo();
      const useCase = new GetSoapPreviewUseCase(repo);

      const res = await useCase.execute({
        latitude: -6.175,
        longitude: 106.827,
        consultationId: 'cons-123',
      });
      expect(repo.getSoapPreview).toHaveBeenCalledWith({
        latitude: -6.175,
        longitude: 106.827,
        consultationId: 'cons-123',
      });
      expect(res.recordNumber).toBe('RME-20261123-001');
    });

    it('rejects incomplete coordinate pairs', async () => {
      const repo = createMockRepo();
      const useCase = new GetSoapPreviewUseCase(repo);

      await expect(
        useCase.execute({ latitude: -6.175 }),
      ).rejects.toThrow('Koordinat latitude dan longitude harus dikirim bersamaan.');

      await expect(
        useCase.execute({ longitude: 106.827 }),
      ).rejects.toThrow('Koordinat latitude dan longitude harus dikirim bersamaan.');
    });

    it('rejects invalid latitude and longitude ranges', async () => {
      const repo = createMockRepo();
      const useCase = new GetSoapPreviewUseCase(repo);

      await expect(
        useCase.execute({ latitude: 95, longitude: 106.827 }),
      ).rejects.toThrow('Koordinat latitude tidak valid (-90 hingga 90).');

      await expect(
        useCase.execute({ latitude: -6.175, longitude: 190 }),
      ).rejects.toThrow('Koordinat longitude tidak valid (-180 hingga 180).');
    });
  });

  describe('ExportSoapDocumentUseCase', () => {
    it('executes export and defaults format to html', async () => {
      const repo = createMockRepo();
      const useCase = new ExportSoapDocumentUseCase(repo);

      const res = await useCase.execute({ recordId: '  rec-soap-100  ' });
      expect(repo.exportSoapDocument).toHaveBeenCalledWith({
        recordId: 'rec-soap-100',
        format: 'html',
      });
      expect(res.filename).toBe('RME-20261123-001.html');
      expect(res.content).toContain('<!doctype html>');
    });

    it('rejects empty or whitespace recordId', async () => {
      const repo = createMockRepo();
      const useCase = new ExportSoapDocumentUseCase(repo);

      await expect(useCase.execute({ recordId: '' })).rejects.toThrow(
        'ID rekam medis tidak boleh kosong untuk ekspor dokumen.',
      );
      await expect(useCase.execute({ recordId: '   ' })).rejects.toThrow(
        'ID rekam medis tidak boleh kosong untuk ekspor dokumen.',
      );
    });

    it('rejects unsupported export format', async () => {
      const repo = createMockRepo();
      const useCase = new ExportSoapDocumentUseCase(repo);

      // @ts-expect-error Testing invalid runtime format
      await expect(useCase.execute({ recordId: 'rec-1', format: 'pdf' })).rejects.toThrow(
        'Format ekspor yang didukung saat ini adalah HTML.',
      );
    });
  });
});
