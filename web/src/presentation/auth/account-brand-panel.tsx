import Link from 'next/link';
import { BrandMark } from '../components/brand-mark';
import { BinoMascot } from '../components/bino-mascot';

const POINTS: ReadonlyArray<{ title: string; detail: string }> = [
  { title: '35 skrining mandiri', detail: 'Pertanyaan singkat, dipandu langkah demi langkah.' },
  { title: 'Faskes dan apotek terdekat', detail: 'Cari bantuan di sekitar Anda saat dibutuhkan.' },
  { title: 'Data tetap milik Anda', detail: 'Anda yang menentukan siapa boleh melihatnya.' },
];

/** Panel biru di sisi kiri halaman masuk/daftar: hanya logo di ponsel, lengkap mulai layar md. */
export function AccountBrandPanel() {
  return (
    <aside className="relative overflow-hidden bg-navy-900 text-white">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-10 -top-12 size-44 rounded-full bg-white/[0.06]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -left-16 top-1/3 size-56 rounded-full bg-white/[0.05]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-20 -right-20 size-64 rounded-full bg-white/[0.05]"
      />
      <div className="relative flex h-full flex-col gap-10 px-4 py-4 sm:px-6 md:p-8">
        <div className="flex items-center justify-between gap-3">
          <Link href="/" aria-label="BantuSehat, kembali ke beranda" className="inline-flex min-w-0 items-center gap-3 font-bold text-white">
            <BrandMark className="size-10 shrink-0" />
            <span className="text-lg tracking-tight">BantuSehat</span>
          </Link>
          <Link href="/privasi" className="py-2 text-sm text-sky-100 underline-offset-4 hover:underline md:hidden">
            Kebijakan Privasi
          </Link>
        </div>

        <div className="hidden space-y-8 md:block">
          <div className="space-y-2">
            <h2 className="text-balance text-2xl font-bold leading-tight lg:text-[1.75rem]">
              Kesehatan Anda, tercatat rapi di satu tempat.
            </h2>
            <p className="text-sm leading-relaxed text-sky-100/85">
              Catat keluhan, simpan hasil pemeriksaan, dan siapkan ringkasan untuk dokter.
            </p>
          </div>
          <dl className="divide-y divide-white/15 border-y border-white/15">
            {POINTS.map((p) => (
              <div key={p.title} className="py-3">
                <dt className="text-sm font-semibold">{p.title}</dt>
                <dd className="mt-0.5 text-sm text-sky-100/75">{p.detail}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="mt-auto hidden items-end justify-between gap-3 md:flex">
          <Link href="/privasi" className="pb-1 text-sm text-sky-100 underline-offset-4 hover:underline">
            Kebijakan Privasi
          </Link>
          <BinoMascot pose="waving" className="h-28 w-auto" sizes="140px" />
        </div>
      </div>
    </aside>
  );
}
