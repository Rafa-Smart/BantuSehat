import Link from 'next/link';
import { UiGlyph } from '../components/ui-glyph';

export function SosNavHero() {
  return (
    <>
        <div className="flex flex-wrap gap-3 items-center justify-between pb-2 border-b border-sky-200">
          <Link
            href="/app"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-text-body hover:text-text-main bg-surface-pure hover:bg-sky-100 px-3 py-1.5 rounded-xl border border-sky-200 transition"
          >
            <span>←</span>
            <span>Kembali ke Beranda</span>
          </Link>

          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-rose-700">
              MODE GAWAT DARURAT
            </span>
          </div>
        </div>

        {/* 1. Header Hero */}
        <div className="text-center space-y-2 pt-2">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-3xl bg-rose-600/20 border-2 border-rose-500 text-3xl shadow-[0_16px_40px_rgba(160,27,53,0.18)] select-none">
            <UiGlyph name="emergency" size={32} />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-text-main tracking-tight">
            Layanan Darurat 119 &amp; ICE
          </h1>
          <p className="text-xs sm:text-sm text-text-body max-w-md mx-auto leading-relaxed">
            Akses langsung ambulans Kemenkes 119, koordinat penjemputan GPS, dan data medis darurat pasien.
          </p>
        </div>
    </>
  );
}
