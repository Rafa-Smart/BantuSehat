import type {
  LabScanResult,
  SkinScanResult,
  WoundScanResult,
} from '../entities/scanner';
import type { IScannerRepository } from '../repositories/scanner-repository';

export const MAX_MEDICAL_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

const LAB_ALLOWED_EXTENSIONS = ['.pdf', '.docx', '.xlsx', '.png', '.jpg', '.jpeg'];
const IMAGE_ALLOWED_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp'];

function getFileExtension(filename: string): string {
  const lastDot = filename.lastIndexOf('.');
  return lastDot !== -1 ? filename.slice(lastDot).toLowerCase() : '';
}

export class ScanLabDocumentUseCase {
  constructor(private readonly repository: IScannerRepository) {}

  async execute(params: {
    file: File;
    gender: 'male' | 'female';
    patientAgeYears?: number;
    consultationId?: string;
  }): Promise<LabScanResult> {
    const { file, gender, patientAgeYears, consultationId } = params;

    if (!gender || (gender !== 'male' && gender !== 'female')) {
      throw new Error('Pilih jenis acuan laboratorium sebelum memindai.');
    }
    if (patientAgeYears !== undefined && (!Number.isInteger(patientAgeYears) || patientAgeYears < 0 || patientAgeYears > 120)) {
      throw new Error('Umur pasien harus berupa bilangan bulat antara 0 dan 120 tahun.');
    }

    if (!file || file.size <= 0) {
      throw new Error('File kosong atau tidak dapat dibaca. Pilih file lain.');
    }

    if (file.size > MAX_MEDICAL_UPLOAD_BYTES) {
      throw new Error(
        'Ukuran file maksimal 10 MB. Pilih file yang lebih kecil atau kompres dokumen terlebih dahulu.',
      );
    }

    const ext = getFileExtension(file.name);
    if (!LAB_ALLOWED_EXTENSIONS.includes(ext)) {
      throw new Error(
        'Format file tidak didukung. Pilih PDF, DOCX, XLSX, PNG, atau JPG yang tersimpan di perangkat.',
      );
    }

    return this.repository.uploadAndAnalyzeLabDocument({
      file,
      gender,
      patientAgeYears,
      consultationId,
    });
  }
}

export class ScanSkinLesionUseCase {
  constructor(private readonly repository: IScannerRepository) {}

  async execute(params: {
    file: File;
    patientNotes?: string;
    evolvingSigns?: boolean | null;
    consultationId?: string;
    includeProfile?: boolean;
  }): Promise<SkinScanResult> {
    const { file, patientNotes, evolvingSigns, consultationId, includeProfile } = params;

    if (!file || file.size <= 0) {
      throw new Error('File kosong atau tidak dapat dibaca. Pilih file lain.');
    }

    if (file.size > MAX_MEDICAL_UPLOAD_BYTES) {
      throw new Error(
        'Ukuran file maksimal 10 MB. Pilih file yang lebih kecil atau kompres dokumen terlebih dahulu.',
      );
    }

    const ext = getFileExtension(file.name);
    if (!IMAGE_ALLOWED_EXTENSIONS.includes(ext)) {
      throw new Error(
        'Format gambar tidak didukung. Pilih foto JPG, PNG, atau WEBP yang jelas dan fokus.',
      );
    }

    const sanitizedNotes = patientNotes?.trim().slice(0, 2000) || undefined;

    return this.repository.uploadAndAnalyzeSkinLesion({
      file,
      patientNotes: sanitizedNotes,
      evolvingSigns: evolvingSigns ?? null,
      consultationId,
      includeProfile: includeProfile ?? false,
    });
  }
}

export class ScanWoundUseCase {
  constructor(private readonly repository: IScannerRepository) {}

  async execute(params: {
    file: File;
    patientNotes?: string;
    consultationId?: string;
    includeProfile?: boolean;
  }): Promise<WoundScanResult> {
    const { file, patientNotes, consultationId, includeProfile } = params;

    if (!file || file.size <= 0) {
      throw new Error('File kosong atau tidak dapat dibaca. Pilih file lain.');
    }

    if (file.size > MAX_MEDICAL_UPLOAD_BYTES) {
      throw new Error(
        'Ukuran file maksimal 10 MB. Pilih file yang lebih kecil atau kompres dokumen terlebih dahulu.',
      );
    }

    const ext = getFileExtension(file.name);
    if (!IMAGE_ALLOWED_EXTENSIONS.includes(ext)) {
      throw new Error(
        'Format gambar tidak didukung. Pilih foto JPG, PNG, atau WEBP yang jelas dan fokus.',
      );
    }

    const sanitizedNotes = patientNotes?.trim().slice(0, 2000) || undefined;

    return this.repository.uploadAndAnalyzeWound({
      file,
      patientNotes: sanitizedNotes,
      consultationId,
      includeProfile: includeProfile ?? false,
    });
  }
}
