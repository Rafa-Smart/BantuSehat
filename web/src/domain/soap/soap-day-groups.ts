/** Rekam SOAP dengan waktu simpan dalam format ISO (created_at). */
export interface DatedSoapRecord {
  readonly created_at: string;
}

export interface SoapDayGroup<T extends DatedSoapRecord> {
  /** Tanggal lokal `YYYY-MM-DD`, atau string kosong bila waktu tidak valid. */
  readonly dayKey: string;
  /** Rekam hari itu, diurutkan dari yang paling awal (timeline). */
  readonly items: readonly T[];
}

function localDayKey(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/**
 * Mengelompokkan rekam per hari lokal. Hari terbaru di atas; waktu tidak valid di bawah.
 * Isi setiap hari diurutkan menurut waktu simpan, sehingga bisa ditampilkan sebagai timeline.
 */
export function groupSoapByDay<T extends DatedSoapRecord>(items: readonly T[]): SoapDayGroup<T>[] {
  const byDay = new Map<string, T[]>();
  for (const item of items) {
    const key = localDayKey(item.created_at);
    byDay.set(key, [...(byDay.get(key) ?? []), item]);
  }
  const keys = [...byDay.keys()].sort((a, b) => {
    if (a === '') return 1;
    if (b === '') return -1;
    return a < b ? 1 : a > b ? -1 : 0;
  });
  return keys.map((dayKey) => ({
    dayKey,
    items: [...(byDay.get(dayKey) ?? [])].sort(
      (a, b) => Date.parse(a.created_at) - Date.parse(b.created_at),
    ),
  }));
}

/** Label tanggal Indonesia untuk satu grup, mis. "17 Desember 2026". */
export function formatSoapDayLabel(dayKey: string): string {
  if (dayKey === '') return 'Tanggal tidak diketahui';
  const [year = 0, month = 1, day = 1] = dayKey.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
