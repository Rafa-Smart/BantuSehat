import Link from 'next/link';
import { BrandMark } from '@/presentation/components/brand-mark';

export interface PublicFooterProps {
  className?: string;
}

export function PublicFooter({ className = '' }: PublicFooterProps) {
  return (
    <footer role="contentinfo" aria-label="Informasi BantuSehat" className={`border-t border-white/70 bg-white/55 py-14 ${className}`}>
      <div className="mx-auto grid max-w-[1440px] gap-12 px-5 sm:px-8 md:grid-cols-[1.2fr_1fr] xl:px-14">
        <div>
          <Link href="/" className="inline-flex items-center gap-3 text-lg font-bold tracking-[-0.04em] text-navy-900"><BrandMark className="h-9 w-9" />BantuSehat</Link>
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-text-body">Ruang untuk memahami kondisi Anda dan menyiapkan langkah berikutnya.</p>
          <p className="mt-6 text-xs text-text-muted">© BantuSehat. Panduan awal tidak menggantikan pemeriksaan medis.</p>
        </div>
        <div className="grid grid-cols-2 gap-8 text-sm sm:grid-cols-3">
          <div className="flex flex-col gap-3"><span className="text-xs font-bold uppercase tracking-[0.16em] text-sky-700">Jelajahi</span><Link href="/#fitur" className="text-text-body hover:text-navy-900">Fitur</Link><Link href="/#cara-pakai" className="text-text-body hover:text-navy-900">Cara kerja</Link><Link href="/panduan" className="text-text-body hover:text-navy-900">Panduan</Link><Link href="/unduh" className="text-text-body hover:text-navy-900">Unduh Android</Link></div>
          <div className="flex flex-col gap-3"><span className="text-xs font-bold uppercase tracking-[0.16em] text-sky-700">Informasi</span><Link href="/privasi" className="text-text-body hover:text-navy-900">Privasi</Link><Link href="/disclaimer-medis" className="text-text-body hover:text-navy-900">Batasan medis</Link></div>
          <div className="flex flex-col gap-3"><span className="text-xs font-bold uppercase tracking-[0.16em] text-sky-700">Bantuan</span><Link href="/sos" className="font-semibold text-rose-700 hover:text-rose-900">Darurat 119</Link><Link href="/masuk" className="text-text-body hover:text-navy-900">Masuk</Link></div>
        </div>
      </div>
    </footer>
  );
}
