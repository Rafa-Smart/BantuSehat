import { TtlMemo } from '../shared/ttl-memo';

const memo = new TtlMemo<unknown>(10 * 60 * 1000, 1);

/** Katalog modul jarang berubah: pakai hasil terakhir (dan permintaan yang sedang berjalan) selama 10 menit. */
export function cachedScreeningModules(load: () => Promise<unknown>): Promise<unknown> {
  return memo.get('modules', load);
}
