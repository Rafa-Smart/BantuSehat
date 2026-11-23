import { describe, expect, it } from 'vitest';
import {
  ClaimDoctorHandshakeUseCase,
  CompleteDoctorHandshakeUseCase,
  FormatSimpusClipboardUseCase,
} from '@/domain/usecases/handshake-usecases';
import type { IHandshakeRepository } from '@/domain/repositories/handshake-repository';
import type {
  HandshakeClaimResult,
  HandshakeCompleteResult,
  PrescriptionItem,
} from '@/domain/entities/handshake';

class FakeHandshakeRepository implements IHandshakeRepository {
  public claimedSessionId?: string;
  public claimedPin?: string;
  public completedSessionToken?: string;
  public completedPrescriptions: PrescriptionItem[] = [];

  async claim(handshakeId: string, pin: string): Promise<HandshakeClaimResult> {
    this.claimedSessionId = handshakeId;
    this.claimedPin = pin;
    if (pin === '0000') {
      throw new Error('PIN salah. Sisa percobaan: 4 kali.');
    }
    return {
      handshakeId,
      sessionToken: `token-${handshakeId}`,
      soapBundle: {
        patientInitials: 'B. S.',
        gender: 'Laki-laki',
        ageYears: 32,
        chiefComplaint: 'Demam 3 hari',
      },
      expiresAt: '2026-11-23T12:00:00Z',
    };
  }

  async complete(
    handshakeId: string,
    sessionToken: string,
    prescriptions: PrescriptionItem[],
    notes?: string,
  ): Promise<HandshakeCompleteResult> {
    this.completedSessionToken = sessionToken;
    this.completedPrescriptions = prescriptions;
    return {
      handshakeId,
      status: 'completed',
      completedAt: '2026-11-23T12:05:00Z',
    };
  }

  async getStatus(handshakeId: string): Promise<{ status: string; isExpired: boolean }> {
    return { status: 'claimed', isExpired: false };
  }
}

describe('Doctor Handshake Use Cases', () => {
  it('rejects claim if handshake ID is empty', async () => {
    const repo = new FakeHandshakeRepository();
    const useCase = new ClaimDoctorHandshakeUseCase(repo);

    await expect(useCase.execute('', '1234')).rejects.toThrow('Kode sesi handshake tidak ditemukan');
  });

  it('rejects claim if PIN is not exactly 4 digits', async () => {
    const repo = new FakeHandshakeRepository();
    const useCase = new ClaimDoctorHandshakeUseCase(repo);

    await expect(useCase.execute('session-1', '12')).rejects.toThrow('PIN verifikasi harus berupa 4 digit angka');
    await expect(useCase.execute('session-1', 'abcd')).rejects.toThrow('PIN verifikasi harus berupa 4 digit angka');
    await expect(useCase.execute('session-1', '12345')).rejects.toThrow('PIN verifikasi harus berupa 4 digit angka');
  });

  it('successfully claims session with valid 4-digit PIN', async () => {
    const repo = new FakeHandshakeRepository();
    const useCase = new ClaimDoctorHandshakeUseCase(repo);

    const result = await useCase.execute('session-uuid-1', '8251');
    expect(repo.claimedSessionId).toBe('session-uuid-1');
    expect(repo.claimedPin).toBe('8251');
    expect(result.sessionToken).toBe('token-session-uuid-1');
    expect(result.soapBundle.patientInitials).toBe('B. S.');
  });

  it('rejects complete if session token or handshake ID is empty', async () => {
    const repo = new FakeHandshakeRepository();
    const useCase = new CompleteDoctorHandshakeUseCase(repo);

    await expect(useCase.execute('session-1', '', [])).rejects.toThrow('Token sesi dokter tidak valid');
    await expect(useCase.execute('', 'token-1', [])).rejects.toThrow('Token sesi dokter tidak valid');
  });

  it('successfully completes session with doctor prescriptions', async () => {
    const repo = new FakeHandshakeRepository();
    const useCase = new CompleteDoctorHandshakeUseCase(repo);

    const meds: PrescriptionItem[] = [
      {
        medicineName: 'Paracetamol 500mg',
        dosage: '500 mg',
        frequency: '3x1 tablet',
        scheduledTimes: ['08:00', '14:00', '20:00'],
        durationDays: 3,
      },
    ];

    const result = await useCase.execute('session-uuid-2', 'token-session-uuid-2', meds, 'Catatan kontrol');
    expect(repo.completedSessionToken).toBe('token-session-uuid-2');
    expect(repo.completedPrescriptions).toEqual(meds);
    expect(result.status).toBe('completed');
  });

  it('formats SIMPUS clipboard bundle using FormatSimpusClipboardUseCase', () => {
    const useCase = new FormatSimpusClipboardUseCase();
    const formatted = useCase.execute({
      patientInitials: 'Ny. A. W.',
      chiefComplaint: 'Batuk berdahak',
    });
    expect(formatted).toContain('=== REKAM MEDIS ELEKTRONIK SOAP');
    expect(formatted).toContain('Pasien: Ny. A. W.');
  });
});
