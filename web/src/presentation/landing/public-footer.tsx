import Link from 'next/link';
import { BrandMark } from '@/presentation/components/brand-mark';
import { PUBLIC_FOOTER_LINKS } from './public-footer-links';

export interface PublicFooterProps {
  className?: string;
}

/** Footer seragam semua halaman publik: merek + tahun di kiri, empat tautan tetap di kanan. */
export function PublicFooter({ className = '' }: PublicFooterProps) {
  return (
    <footer role="contentinfo" aria-label="Informasi BantuSehat" className={`border-t border-sky-100/80 bg-white/55 py-7 text-sm text-text-muted ${className}`}>
      <div className="mx-auto flex max-w-[1160px] flex-col gap-4 px-5 sm:px-8 md:flex-row md:items-center md:justify-between">
        <Link href="/" className="inline-flex items-center gap-2 font-semibold text-navy-900">
          <BrandMark className="h-7 w-7" />
          <span>&copy; 2026 BantuSehat</span>
        </Link>
        <nav aria-label="Tautan footer" className="flex flex-wrap gap-x-5 gap-y-1">
          {PUBLIC_FOOTER_LINKS.map(({ label, href }) => (
            <Link key={href} href={href} className={`inline-flex min-h-8 items-center hover:text-navy-900 ${href === '/sos' ? 'font-semibold text-rose-700 hover:text-rose-900' : ''}`}>{label}</Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
