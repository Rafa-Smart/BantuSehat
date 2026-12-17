import Link from 'next/link';
import { BrandMark } from '../components/brand-mark';

export function LandingHeader() {
  return (
    <header role="banner" className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex w-full max-w-[100rem] flex-wrap items-center justify-between gap-2 px-[clamp(1rem,2vw,2rem)] py-2.5">
        <Link href="/" className="inline-flex items-center gap-2 text-base font-bold text-navy-900">
          <BrandMark className="size-9" /> BantuSehat
        </Link>
        <nav aria-label="Isi halaman" className="order-last flex w-full flex-wrap items-center gap-x-5 gap-y-1 text-sm font-semibold text-text-body lg:order-none lg:w-auto">
          <Link href="#fitur" className="py-2 hover:text-sky-800">Fitur</Link>
          <Link href="#hari" className="py-2 hover:text-sky-800">Sehari bersama BantuSehat</Link>
          <Link href="#jelajah" className="py-2 hover:text-sky-800">Jelajah</Link>
          <Link href="#dokter" className="py-2 hover:text-sky-800">Dokter</Link>
        </nav>
        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          <Link href="/masuk" className="rounded-xl px-3 py-2.5 text-navy-900 hover:bg-sky-50">Masuk</Link>
          <Link href="/daftar" className="rounded-xl bg-navy-900 px-3 py-2.5 text-white hover:bg-navy-800">Daftar</Link>
        </div>
      </div>
    </header>
  );
}

export function LandingFooter() {
  return (
    <footer role="contentinfo" className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex w-full max-w-[100rem] flex-wrap items-center justify-between gap-4 px-[clamp(1rem,2vw,2rem)] py-5">
        <span className="inline-flex items-center gap-2 text-sm font-semibold text-navy-900">
          <BrandMark className="size-7" /> &copy; 2026 BantuSehat
        </span>
        <nav aria-label="Informasi BantuSehat" className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-text-body">
          <Link href="/privasi" className="hover:underline">Kebijakan privasi</Link>
          <Link href="/disclaimer-medis" className="hover:underline">Batasan medis</Link>
          <Link href="/panduan" className="hover:underline">Bantuan</Link>
          <Link href="/sos" className="font-semibold text-rose-700 hover:underline">Darurat 119</Link>
        </nav>
      </div>
    </footer>
  );
}
