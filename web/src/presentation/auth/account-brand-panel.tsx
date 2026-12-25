import Image from 'next/image';
import Link from 'next/link';
import { BrandMark } from '../components/brand-mark';
import { UiGlyph, type GlyphName } from '../components/ui-glyph';

const HIGHLIGHTS: ReadonlyArray<{ glyph: GlyphName; title: string; detail: string }> = [
  { glyph: 'health', title: '35 skrining mandiri', detail: 'Wawancara singkat yang dipandu langkah demi langkah.' },
  { glyph: 'pin', title: 'Faskes & apotek terdekat', detail: 'Temukan bantuan sekitar Anda saat dibutuhkan.' },
  { glyph: 'shield', title: 'Data Anda terlindungi', detail: 'Hanya Anda yang mengatur siapa boleh melihatnya.' },
];

/** Panel biru di sisi kiri halaman masuk/daftar: ringkas di ponsel, lengkap mulai layar md. */
export function AccountBrandPanel() {
  return (
    <aside className="relative isolate overflow-hidden bg-navy-900 text-white">
      <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 -z-10 size-72 rounded-full bg-sky-400/15 blur-2xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 -left-20 -z-10 size-80 rounded-full bg-sky-300/10 blur-2xl" />
      <div className="flex h-full flex-col gap-8 px-4 py-4 sm:px-6 md:p-8">
        <div className="flex items-center justify-between gap-3">
          <Link href="/" aria-label="BantuSehat, kembali ke beranda" className="inline-flex min-w-0 items-center gap-3 font-bold text-white">
            <BrandMark className="size-11 shrink-0" />
            <span className="text-lg tracking-tight">BantuSehat</span>
          </Link>
          <Link href="/privasi" className="py-2 text-sm font-semibold text-sky-100 underline-offset-4 hover:underline md:hidden">
            Kebijakan Privasi
          </Link>
        </div>

        <div className="hidden space-y-6 md:block">
          <div className="space-y-3">
            <h2 className="text-balance text-2xl font-bold leading-tight tracking-tight lg:text-[1.75rem]">
              Langkah kesehatan Anda, dalam satu tempat.
            </h2>
            <p className="text-sm leading-relaxed text-sky-100/90">
              Catat keluhan, pindai hasil pemeriksaan, dan siapkan ringkasan untuk dokter.
            </p>
          </div>
          <ul className="space-y-3.5">
            {HIGHLIGHTS.map((item) => (
              <li key={item.title} className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/10 text-sky-200 ring-1 ring-white/15">
                  <UiGlyph name={item.glyph} size={18} />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold">{item.title}</span>
                  <span className="block text-xs leading-relaxed text-sky-100/80">{item.detail}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-auto hidden items-end justify-between gap-3 md:flex">
          <Link href="/privasi" className="pb-1 text-xs font-semibold text-sky-100 underline-offset-4 hover:underline">
            Kebijakan Privasi
          </Link>
          <Image src="/mascot/bino-waving.png" alt="" width={120} height={120} className="h-28 w-auto drop-shadow-[0_10px_18px_rgba(0,0,0,.25)]" />
        </div>
      </div>
    </aside>
  );
}
