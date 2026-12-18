import { describe, expect, it, vi } from 'vitest';
import { parseSoapGroupList } from '@/data/soap/soap-group-mappers';
import type { SoapGroupList, SoapGroupTarget } from '@/domain/entities/soap-group';
import type { ISoapGroupRepository } from '@/domain/repositories/soap-group-repository';
import {
  normalizeSoapLabel,
  toSoapGroupTarget,
  validateSoapGroupName,
  validateSoapRecordTitle,
} from '@/domain/soap/soap-group-rules';
import { ManageSoapGroupsUseCase } from '@/domain/usecases/manage-soap-groups';

const RAW_LIST = {
  groups: [
    {
      id: 'g-1',
      name: 'Luka jatuh',
      created_at: '2026-12-17T08:00:00Z',
      records: [
        { record_id: 'r-1', record_number: 'RME-1', created_at: '2026-12-17T08:00:00Z', title: 'Hari pertama' },
      ],
    },
  ],
  ungrouped: [
    { record_id: 'r-2', record_number: 'RME-2', created_at: '2026-12-18T08:00:00Z', title: '' },
    { record_number: 'tanpa-id' },
  ],
};

function fakeRepository(overrides: Partial<ISoapGroupRepository> = {}): ISoapGroupRepository {
  return {
    listGroups: vi.fn(async (): Promise<SoapGroupList> => ({ groups: [], ungrouped: [] })),
    createGroup: vi.fn(async (name: string) => ({ id: 'g-new', name })),
    renameGroup: vi.fn(async () => undefined),
    renameRecord: vi.fn(async () => undefined),
    moveRecord: vi.fn(async () => undefined),
    ...overrides,
  };
}

describe('soap group rules', () => {
  it('menormalkan spasi dan membatasi panjang nama grup', () => {
    expect(normalizeSoapLabel('  Luka   jatuh ')).toBe('Luka jatuh');
    expect(validateSoapGroupName('   ')).toBe('Nama grup tidak boleh kosong.');
    expect(validateSoapGroupName('x'.repeat(81))).toBe('Nama grup maksimal 80 karakter.');
    expect(validateSoapGroupName('Luka jatuh')).toBeNull();
  });

  it('membatasi judul rekam 120 karakter', () => {
    expect(validateSoapRecordTitle('x'.repeat(121))).toBe('Judul catatan maksimal 120 karakter.');
    expect(validateSoapRecordTitle('Hari ke-2')).toBeNull();
  });

  it('memetakan pilihan UI ke tujuan pindah', () => {
    expect(toSoapGroupTarget('', '')).toEqual({ kind: 'none' });
    expect(toSoapGroupTarget('__new__', '  Demam ')).toEqual({ kind: 'new', name: 'Demam' });
    expect(toSoapGroupTarget('g-1', '')).toEqual({ kind: 'existing', groupId: 'g-1' });
  });
});

describe('parseSoapGroupList', () => {
  it('memetakan snake_case ke entitas dan membuang data tanpa id', () => {
    const list = parseSoapGroupList(RAW_LIST);
    expect(list.groups).toHaveLength(1);
    expect(list.groups[0]).toEqual({
      id: 'g-1',
      name: 'Luka jatuh',
      createdAt: '2026-12-17T08:00:00Z',
      records: [
        { recordId: 'r-1', recordNumber: 'RME-1', createdAt: '2026-12-17T08:00:00Z', title: 'Hari pertama' },
      ],
    });
    expect(list.ungrouped).toEqual([
      { recordId: 'r-2', recordNumber: 'RME-2', createdAt: '2026-12-18T08:00:00Z', title: 'Catatan SOAP' },
    ]);
  });

  it('mengembalikan daftar kosong untuk payload tak valid', () => {
    expect(parseSoapGroupList(null)).toEqual({ groups: [], ungrouped: [] });
    expect(parseSoapGroupList({ groups: 'bukan-larik' })).toEqual({ groups: [], ungrouped: [] });
  });
});

describe('ManageSoapGroupsUseCase', () => {
  it('menolak nama kosong sebelum memanggil repositori', async () => {
    const repo = fakeRepository();
    const useCase = new ManageSoapGroupsUseCase(repo);
    await expect(useCase.createGroup('  ')).rejects.toThrow('Nama grup tidak boleh kosong.');
    expect(repo.createGroup).not.toHaveBeenCalled();
  });

  it('mengirim nama yang sudah dinormalkan', async () => {
    const repo = fakeRepository();
    await new ManageSoapGroupsUseCase(repo).renameGroup('g-1', '  Demam   tinggi ');
    expect(repo.renameGroup).toHaveBeenCalledWith('g-1', 'Demam tinggi');
  });

  it('memvalidasi nama grup baru saat memindahkan rekam', async () => {
    const repo = fakeRepository();
    const useCase = new ManageSoapGroupsUseCase(repo);
    const badTarget: SoapGroupTarget = { kind: 'new', name: '' };
    await expect(useCase.moveRecord('r-2', badTarget)).rejects.toThrow('Nama grup tidak boleh kosong.');
    await useCase.moveRecord('r-2', { kind: 'existing', groupId: 'g-1' });
    expect(repo.moveRecord).toHaveBeenCalledWith('r-2', { kind: 'existing', groupId: 'g-1' });
  });
});
