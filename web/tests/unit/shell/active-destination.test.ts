import { describe, expect, it } from 'vitest';
import { findActiveDestinationIndex, resolveNavPath } from '@/presentation/shell/active-destination';

const DOCTOR_PATHS = ['/app/dokter', '/app/dokter/permintaan', '/app/dokter/jadwal', '/komunitas', '/app/chats'];

describe('findActiveDestinationIndex', () => {
  it('memilih kecocokan persis sebelum awalan', () => {
    expect(findActiveDestinationIndex(DOCTOR_PATHS, '/app/dokter/permintaan')).toBe(1);
    expect(findActiveDestinationIndex(DOCTOR_PATHS, '/app/dokter/jadwal')).toBe(2);
    expect(findActiveDestinationIndex(DOCTOR_PATHS, '/app/dokter')).toBe(0);
  });

  it('memakai awalan terpanjang untuk sub-rute', () => {
    expect(findActiveDestinationIndex(DOCTOR_PATHS, '/komunitas/anggota/u-1')).toBe(3);
    expect(findActiveDestinationIndex(DOCTOR_PATHS, '/app/dokter/permintaan/x')).toBe(1);
  });

  it('kembali ke menu pertama bila tidak ada yang cocok', () => {
    expect(findActiveDestinationIndex(DOCTOR_PATHS, '/lain')).toBe(0);
  });
});

describe('resolveNavPath', () => {
  it('menandai Permintaan Konsultasi saat dokter berada di ruang video', () => {
    expect(resolveNavPath('/app/konsultasi/abc', true)).toBe('/app/dokter/permintaan');
    expect(resolveNavPath('/app/konsultasi', true)).toBe('/app/dokter/permintaan');
  });

  it('tidak mengubah rute pasien atau rute lain', () => {
    expect(resolveNavPath('/app/konsultasi/abc', false)).toBe('/app/konsultasi/abc');
    expect(resolveNavPath('/app/dokter/jadwal', true)).toBe('/app/dokter/jadwal');
  });
});
