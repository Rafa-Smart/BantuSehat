import { describe, expect, it, vi } from 'vitest';
import { isMedicineRef, medicineRefFromSourceUrl } from '@/domain/entities/radar';
import { GetBpomMedicineDetailUseCase } from '@/domain/usecases/get-bpom-medicine-detail';
import type { IRadarRepository } from '@/domain/repositories/radar-repository';

describe('medicine ref helpers', () => {
  it('accepts only the PRODUCT_ID.APPLICATION_ID shape', () => {
    expect(isMedicineRef('EREG10019512600019.05')).toBe(true);
    expect(isMedicineRef('../admin')).toBe(false);
    expect(isMedicineRef('EREG1.05/../x')).toBe(false);
    expect(isMedicineRef('EREG1.abc')).toBe(false);
  });

  it('derives the ref from the official detail link only', () => {
    expect(
      medicineRefFromSourceUrl('https://cekbpom.pom.go.id/produk/EREG10019512600019/05/detail'),
    ).toBe('EREG10019512600019.05');
    expect(medicineRefFromSourceUrl('https://example.com/produk/EREG1/05/detail')).toBeNull();
    expect(medicineRefFromSourceUrl('https://cekbpom.pom.go.id.evil.test/produk/EREG1/05/detail')).toBeNull();
    expect(medicineRefFromSourceUrl('http://cekbpom.pom.go.id/produk/EREG1/05/detail')).toBeNull();
    expect(medicineRefFromSourceUrl(null)).toBeNull();
  });
});

describe('GetBpomMedicineDetailUseCase', () => {
  it('rejects malformed refs before touching the repository', async () => {
    const getMedicineDetail = vi.fn();
    const repo = { getMedicineDetail } as unknown as IRadarRepository;
    await expect(new GetBpomMedicineDetailUseCase(repo).execute('bad ref')).rejects.toThrow(
      'Tautan produk obat tidak valid.',
    );
    expect(getMedicineDetail).not.toHaveBeenCalled();
  });

  it('trims a valid ref and forwards it', async () => {
    const getMedicineDetail = vi.fn().mockResolvedValue({ genericName: 'Paracetamol' });
    const repo = { getMedicineDetail } as unknown as IRadarRepository;
    await new GetBpomMedicineDetailUseCase(repo).execute('  EREG1.05 ');
    expect(getMedicineDetail).toHaveBeenCalledWith('EREG1.05');
  });
});
