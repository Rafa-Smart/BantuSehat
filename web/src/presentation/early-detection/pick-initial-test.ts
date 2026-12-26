/** Ambil tes awal dari parameter ?tes= (tautan kartu Deteksi Dini); nilai tidak dikenal memakai cadangan. */
export function pickInitialTest<T extends string>(value: string | undefined, valid: readonly T[], fallback: T): T {
  return valid.find((id) => id === value) ?? fallback;
}
