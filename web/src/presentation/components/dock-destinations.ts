import type { NavDestination } from './floating-nav-dock';

/** Tujuan yang tampil langsung di pill bila destinasi > 5; sisanya masuk menu "+" (seperti dock Flutter). */
export const DEFAULT_PRIMARY_LABELS: readonly string[] = ['Beranda', 'Chat AI', 'Pengingat', 'Catatan'];

/** Tujuan yang tampil langsung di menu "+"; sisanya masuk sheet "Lainnya" (seperti Flutter). */
export const DEFAULT_MENU_LABELS: readonly string[] = ['Deteksi Dini', 'Wawancara', 'Pindai', 'Komunitas'];

/** Halaman di luar daftar destinasi yang tetap harus terjangkau dari dock di HP. */
export const SHEET_EXTRA_LINKS: ReadonlyArray<{ label: string; href: string }> = [
  { label: 'Panduan penggunaan', href: '/panduan' },
  { label: 'Darurat 119', href: '/sos' },
];

/** Warna lingkaran ikon di menu "+" per label; label lain memakai sky. */
const ACCENTS: Readonly<Record<string, string>> = {
  'Deteksi Dini': '#F43F5E',
  Wawancara: '#22A06B',
  Pindai: '#2F7CF6',
  Konsultasi: '#0D9488',
  Komunitas: '#F59E0B',
  Chats: '#0EA5E9',
  Radar: '#E11D48',
  Pengaturan: '#104D64',
};
const DEFAULT_ACCENT = '#0EA5E9';
const MAX_PRIMARY = 5;
const FALLBACK_PRIMARY = 4;

export interface IndexedDestination {
  dest: NavDestination;
  /** Indeks pada daftar destinasi asli (dipakai untuk onIndexChanged). */
  index: number;
}

export interface SplitDestinations {
  primary: IndexedDestination[];
  more: IndexedDestination[];
}

export function accentFor(label: string): string {
  return ACCENTS[label] ?? DEFAULT_ACCENT;
}

/** Memisah destinasi jadi pill utama dan menu "+". Maksimal 5 destinasi tampil langsung. */
export function splitDestinations(
  destinations: readonly NavDestination[],
  primaryLabels: readonly string[] = DEFAULT_PRIMARY_LABELS,
): SplitDestinations {
  const indexed = destinations.map((dest, index) => ({ dest, index }));
  if (indexed.length <= MAX_PRIMARY) return { primary: indexed, more: [] };

  const labelled = indexed.filter((item) => primaryLabels.includes(item.dest.label));
  const primary = labelled.length > 0 && labelled.length <= MAX_PRIMARY ? labelled : indexed.slice(0, FALLBACK_PRIMARY);
  const primaryIndexes = new Set(primary.map((item) => item.index));
  return { primary, more: indexed.filter((item) => !primaryIndexes.has(item.index)) };
}

export interface MenuSplit {
  menu: IndexedDestination[];
  sheet: IndexedDestination[];
}

/** Memisah isi menu "+" menjadi baris langsung dan sheet "Lainnya". Bila tidak ada label cocok, semua tampil di menu. */
export function splitMenu(
  more: readonly IndexedDestination[],
  menuLabels: readonly string[] = DEFAULT_MENU_LABELS,
): MenuSplit {
  const menu = more.filter((item) => menuLabels.includes(item.dest.label));
  if (menu.length === 0) return { menu: [...more], sheet: [] };
  return { menu, sheet: more.filter((item) => !menuLabels.includes(item.dest.label)) };
}
