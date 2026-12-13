import { describe, expect, it, vi } from 'vitest';
import {
  ScanLabDocumentUseCase,
  ScanSkinLesionUseCase,
  ScanWoundUseCase,
} from '@/domain/usecases/scan-medical-document';
import type { IScannerRepository } from '@/domain/repositories/scanner-repository';
import type {
  LabScanResult,
  SkinScanResult,
  WoundScanResult,
} from '@/domain/entities/scanner';

function createMockRepository(): IScannerRepository {
  return {
    listSkinScanHistory: vi.fn().mockResolvedValue([]),
    listWoundScanHistory: vi.fn().mockResolvedValue([]),
    uploadAndAnalyzeLabDocument: vi.fn().mockResolvedValue({
      recordId: 'lab-1',
      biomarkers: [],
      hasPanicValues: false,
      panicAlerts: [],
      summary: 'Ringkasan lab normal.',
      citations: [],
    } satisfies LabScanResult),
    uploadAndAnalyzeSkinLesion: vi.fn().mockResolvedValue({
      recordId: 'skin-1',
      predictedClass: 'nv',
      label: 'Nevus',
      confidence: 0.95,
      abcde: {
        asymmetry: false,
        borderIrregularity: false,
        colorVariegation: false,
        diameterGreaterThan6mm: null,
        evolving: null,
        positiveVisualFindings: 0,
      },
      classProbabilities: [],
      riskCategory: 'low',
      visualDescription: 'Tampak lesi berwarna cokelat dengan tepi relatif teratur.',
      recommendation: 'Observasi berkala.',
      citations: [],
    } satisfies SkinScanResult),
    uploadAndAnalyzeWound: vi.fn().mockResolvedValue({
      recordId: 'wound-1',
      woundType: 'Luka Sayat',
      label: 'Luka Sayat Ringan',
      healingPhase: 'inflammatory',
      estimatedHealingMinDays: 3,
      estimatedHealingMaxDays: 7,
      estimatedHealingDays: 3,
      isInfected: false,
      tetanusRisk: false,
      emergencyLevel: 'green',
      firstAid: {
        dos: ['Bersihkan dengan air bersih'],
        donts: ['Jangan taburi bubuk kopi'],
        immediateCleanInstruction: 'Bersihkan dengan air bersih',
      },
      recommendation: 'Rawat luka tetap bersih.',
      citations: [],
    } satisfies WoundScanResult),
  };
}

describe('Scanner Fat Use Cases', () => {
  describe('ScanLabDocumentUseCase', () => {
    it('throws when gender is not selected', async () => {
      const repo = createMockRepository();
      const usecase = new ScanLabDocumentUseCase(repo);
      const file = new File(['dummy content'], 'report.pdf', { type: 'application/pdf' });

      // @ts-expect-error testing invalid gender runtime check
      await expect(usecase.execute({ file, gender: '' })).rejects.toThrow(
        'Pilih jenis acuan laboratorium sebelum memindai.',
      );
    });

    it('throws when file size exceeds 10 MB', async () => {
      const repo = createMockRepository();
      const usecase = new ScanLabDocumentUseCase(repo);
      const largeFile = new File([''], 'huge.pdf', { type: 'application/pdf' });
      Object.defineProperty(largeFile, 'size', { value: 11 * 1024 * 1024 });

      await expect(usecase.execute({ file: largeFile, gender: 'male' })).rejects.toThrow(
        'Ukuran file maksimal 10 MB. Pilih file yang lebih kecil atau kompres dokumen terlebih dahulu.',
      );
    });

    it('throws when file format is unsupported', async () => {
      const repo = createMockRepository();
      const usecase = new ScanLabDocumentUseCase(repo);
      const invalidFile = new File(['data'], 'test.exe', { type: 'application/octet-stream' });

      await expect(usecase.execute({ file: invalidFile, gender: 'female' })).rejects.toThrow(
        'Format file tidak didukung. Pilih PDF, DOCX, XLSX, PNG, atau JPG yang tersimpan di perangkat.',
      );
    });

    it('calls repository when inputs are valid', async () => {
      const repo = createMockRepository();
      const usecase = new ScanLabDocumentUseCase(repo);
      const validFile = new File(['valid pdf content'], 'lab_result.pdf', {
        type: 'application/pdf',
      });

      const result = await usecase.execute({ file: validFile, gender: 'male' });
      expect(result.summary).toBe('Ringkasan lab normal.');
      expect(repo.uploadAndAnalyzeLabDocument).toHaveBeenCalledWith({
        file: validFile,
        gender: 'male',
        consultationId: undefined,
      });
    });
  });

  describe('ScanSkinLesionUseCase', () => {
    it('throws when file format is not an image', async () => {
      const repo = createMockRepository();
      const usecase = new ScanSkinLesionUseCase(repo);
      const nonImageFile = new File(['content'], 'document.pdf', { type: 'application/pdf' });

      await expect(usecase.execute({ file: nonImageFile })).rejects.toThrow(
        'Format gambar tidak didukung. Pilih foto JPG, PNG, atau WEBP yang jelas dan fokus.',
      );
    });

    it('sanitizes notes and calls repository', async () => {
      const repo = createMockRepository();
      const usecase = new ScanSkinLesionUseCase(repo);
      const validImage = new File(['image bytes'], 'mole.jpg', { type: 'image/jpeg' });

      const result = await usecase.execute({
        file: validImage,
        patientNotes: '  Lesi mulai membesar sejak 2 minggu lalu.  ',
        evolvingSigns: true,
      });

      expect(result.label).toBe('Nevus');
      expect(repo.uploadAndAnalyzeSkinLesion).toHaveBeenCalledWith({
        file: validImage,
        patientNotes: 'Lesi mulai membesar sejak 2 minggu lalu.',
        evolvingSigns: true,
        consultationId: undefined,
        includeProfile: false,
      });
    });
  });

  describe('ScanWoundUseCase', () => {
    it('throws when file size is 0 bytes', async () => {
      const repo = createMockRepository();
      const usecase = new ScanWoundUseCase(repo);
      const emptyFile = new File([], 'wound.png', { type: 'image/png' });

      await expect(usecase.execute({ file: emptyFile })).rejects.toThrow(
        'File kosong atau tidak dapat dibaca. Pilih file lain.',
      );
    });

    it('calls repository when image is valid', async () => {
      const repo = createMockRepository();
      const usecase = new ScanWoundUseCase(repo);
      const validImage = new File(['wound bytes'], 'cut.png', { type: 'image/png' });

      const result = await usecase.execute({
        file: validImage,
        patientNotes: 'Terkena pisau dapur saat memotong sayur.',
      });

      expect(result.emergencyLevel).toBe('green');
      expect(repo.uploadAndAnalyzeWound).toHaveBeenCalledWith({
        file: validImage,
        patientNotes: 'Terkena pisau dapur saat memotong sayur.',
        consultationId: undefined,
        includeProfile: false,
      });
    });

    it('forwards the profile opt-in to the repository', async () => {
      const repo = createMockRepository();
      const usecase = new ScanWoundUseCase(repo);
      const validImage = new File(['wound bytes'], 'cut.png', { type: 'image/png' });

      await usecase.execute({ file: validImage, includeProfile: true });

      expect(repo.uploadAndAnalyzeWound).toHaveBeenCalledWith(expect.objectContaining({ includeProfile: true }));
    });
  });
});
