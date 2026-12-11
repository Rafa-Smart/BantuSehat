/** Saring posting lokal: caption + nama penulis, tanpa peka huruf. */
export function matchesCommunitySearch(caption: string, authorName: string, search: string): boolean {
  const query = search.trim().toLocaleLowerCase('id-ID');
  return !query || `${caption} ${authorName}`.toLocaleLowerCase('id-ID').includes(query);
}

/** Gabungkan halaman pesan lama di depan, buang yang sudah ada. */
export function mergeOlderDmMessages<T extends { id: string }>(older: T[], current: T[]): T[] {
  return [...older.filter((item) => !current.some((existing) => existing.id === item.id)), ...current];
}

/** Halaman DM penuh (50) → kemungkinan masih ada pesan lama. */
export const DM_PAGE_SIZE = 50;
export function hasMoreDmMessages(pageLength: number): boolean {
  return pageLength === DM_PAGE_SIZE;
}

/** Gabungkan hasil polling dengan pesan yang sudah tampil: unik per id, urut naik. */
export function mergeRefreshedDmMessages<T extends { id: string; created_at: string }>(current: T[], rows: T[]): T[] {
  const merged = new Map([...current, ...rows].map((message) => [message.id, message]));
  return [...merged.values()].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
}
