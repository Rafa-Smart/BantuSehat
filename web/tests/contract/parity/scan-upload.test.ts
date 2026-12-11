import { describe, expect, it } from 'vitest';
import {
  ScanLabDocumentUseCase,
  ScanSkinLesionUseCase,
  ScanWoundUseCase,
} from '@/domain/usecases/scan-medical-document';
import type { IScannerRepository } from '@/domain/repositories/scanner-repository';
import { loadParityCases } from './parity-fixtures';

function makeFile(name: string, size: number): File {
  // Ukuran besar dipalsukan agar tes tidak mengalokasikan 10 MB.
  const file = new File([new Uint8Array(Math.min(size, 16))], name);
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

function recordingRepository() {
  const calls: Array<Record<string, unknown>> = [];
  const repo = {
    uploadAndAnalyzeLabDocument: async (p: Record<string, unknown>) => { calls.push(p); return {} as never; },
    uploadAndAnalyzeSkinLesion: async (p: Record<string, unknown>) => { calls.push(p); return {} as never; },
    uploadAndAnalyzeWound: async (p: Record<string, unknown>) => { calls.push(p); return {} as never; },
  } as unknown as IScannerRepository;
  return { repo, calls };
}

describe('paritas validasi unggah scan', () => {
  for (const c of loadParityCases('scan_upload')) {
    it(`${c.file}: ${c.description}`, async () => {
      const { repo, calls } = recordingRepository();
      const file = makeFile(c.input.file_name, c.input.size_bytes);
      let error: string | null = null;
      try {
        if (c.input.kind === 'lab') {
          await new ScanLabDocumentUseCase(repo).execute({
            file,
            gender: c.input.gender,
            patientAgeYears: c.input.patient_age_years ?? undefined,
          });
        } else if (c.input.kind === 'skin') {
          await new ScanSkinLesionUseCase(repo).execute({ file, patientNotes: c.input.notes });
        } else {
          await new ScanWoundUseCase(repo).execute({ file, patientNotes: c.input.notes });
        }
      } catch (err) {
        error = (err as Error).message;
      }
      const notes = (calls[0]?.patientNotes as string | undefined) ?? null;
      expect({ error, notes }).toEqual(c.expected);
    });
  }
});
