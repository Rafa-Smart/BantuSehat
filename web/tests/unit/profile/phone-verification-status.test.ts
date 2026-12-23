import { describe, expect, it } from 'vitest';
import { isPhoneCandidate, phoneVerificationCopy } from '@/domain/profile/phone-verification-status';

describe('phone verification status', () => {
  it('memeriksa nomor hanya setelah 8 digit', () => {
    expect(isPhoneCandidate('0812345')).toBe(false);
    expect(isPhoneCandidate('08123456')).toBe(true);
    expect(isPhoneCandidate('+62 812-3456')).toBe(true);
  });

  it('menampilkan teks berbeda untuk setiap status', () => {
    expect(phoneVerificationCopy('verified')).toContain('sudah terverifikasi');
    expect(phoneVerificationCopy('unverified')).toContain('belum terverifikasi');
    expect(phoneVerificationCopy('error')).toContain('belum bisa diperiksa');
    expect(phoneVerificationCopy('idle')).toBe('');
  });
});
