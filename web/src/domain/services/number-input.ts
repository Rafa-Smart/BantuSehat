/** Membaca angka ketikan pengguna: koma atau titik desimal, tanpa batas langkah. */
export function parseDecimalInput(raw: string): number | null {
  const text = raw.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(text)) return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

export type NumberCheck = { readonly value: number } | { readonly error: string };

/** Memeriksa angka wajib/opsional dengan pesan galat berbahasa awam. */
export function checkNumber(
  raw: string,
  spec: { label: string; unit: string; min: number; max: number },
): NumberCheck {
  if (!raw.trim()) return { error: `${spec.label} belum diisi.` };
  const value = parseDecimalInput(raw);
  if (value === null) return { error: `${spec.label}: tulis angka saja, misalnya 36,8.` };
  if (value < spec.min || value > spec.max) {
    return { error: `${spec.label} harus antara ${spec.min} dan ${spec.max} ${spec.unit}.` };
  }
  return { value };
}
