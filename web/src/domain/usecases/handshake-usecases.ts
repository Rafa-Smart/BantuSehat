import {
  formatSimpusSoapSummary,
  type ClinicalQuickSheetBundle,
  type HandshakeClaimResult,
  type HandshakeCompleteResult,
  type PrescriptionItem,
} from '../entities/handshake';
import type { IHandshakeRepository } from '../repositories/handshake-repository';

export class ClaimDoctorHandshakeUseCase {
  constructor(private readonly repository: IHandshakeRepository) {}

  async execute(handshakeId: string, pin: string): Promise<HandshakeClaimResult> {
    const cleanId = (handshakeId || '').trim();
    const cleanPin = (pin || '').trim();

    if (!cleanId) {
      throw new Error('Kode sesi handshake tidak ditemukan.');
    }

    if (!/^\d{4}$/.test(cleanPin)) {
      throw new Error('PIN verifikasi harus berupa 4 digit angka.');
    }

    return this.repository.claim(cleanId, cleanPin);
  }
}

export class CompleteDoctorHandshakeUseCase {
  constructor(private readonly repository: IHandshakeRepository) {}

  async execute(
    handshakeId: string,
    sessionToken: string,
    prescriptions: PrescriptionItem[],
    notes?: string,
  ): Promise<HandshakeCompleteResult> {
    const cleanId = (handshakeId || '').trim();
    const cleanToken = (sessionToken || '').trim();

    if (!cleanId || !cleanToken) {
      throw new Error('Token sesi dokter tidak valid.');
    }

    return this.repository.complete(cleanId, cleanToken, prescriptions, notes);
  }
}

export class FormatSimpusClipboardUseCase {
  execute(bundle: ClinicalQuickSheetBundle): string {
    return formatSimpusSoapSummary(bundle);
  }
}
