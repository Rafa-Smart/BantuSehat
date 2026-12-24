/**
 * Token gaya kartu modul (Deteksi Dini & Wawancara AI) agar keduanya memakai
 * bahasa visual yang sama: kartu putih membulat, ikon berlatar warna, judul,
 * deskripsi, lalu baris meta + ajakan di bagian bawah.
 *
 * Seluruh kartu dapat diklik lewat `moduleCardStretchedAction` (pseudo-elemen
 * menutupi kartu), sementara tombol info tetap di atasnya (`moduleCardInfoSlot`).
 */
export const moduleCardSurface =
  'group relative flex h-full min-w-0 flex-col rounded-3xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(8,40,56,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-[0_12px_28px_-14px_rgba(8,40,56,0.35)] focus-within:border-sky-400 motion-reduce:transition-none motion-reduce:hover:translate-y-0';

export const moduleCardHeader = 'flex items-start gap-3.5';

/** Isi kartu tumbuh mengisi ruang agar footer semua kartu sejajar di bawah. */
export const moduleCardBody = 'flex-1';

export const moduleCardIcon = 'grid size-12 shrink-0 place-items-center rounded-2xl';

export const moduleCardTitle =
  'text-[15px] font-bold leading-snug text-navy-900 transition-colors group-hover:text-sky-800';

export const moduleCardDescription = 'mt-1.5 text-xs leading-relaxed text-text-muted';

export const moduleCardFooter =
  'mt-5 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-slate-100 pt-4';

export const moduleCardChip =
  'inline-flex max-w-full items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold leading-tight';

export const moduleCardCta =
  'inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-3 py-1.5 text-xs font-bold text-sky-800 transition-colors group-hover:bg-navy-800 group-hover:text-white';

/** Menutupi seluruh kartu agar area klik luas; ring fokus digambar di kartu. */
export const moduleCardStretchedAction =
  'after:absolute after:inset-0 after:rounded-3xl after:content-[""] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-sky-600';

export const moduleCardInfoSlot = 'relative z-10 -mt-1 -mr-1 shrink-0';
