/** Faktor risiko profil yang dikembalikan backend saat pengguna menyertakan data profil medis. */
const MAX_FLAGS = 10;
const MAX_FLAG_CHARS = 300;

export function parseProfileRiskFlags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => String(item).trim().slice(0, MAX_FLAG_CHARS))
    .filter((item) => item.length > 0)
    .slice(0, MAX_FLAGS);
}
