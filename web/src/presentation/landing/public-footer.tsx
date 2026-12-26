import { LandingFooter } from './landing-chrome';

export interface PublicFooterProps {
  className?: string;
}

/** Footer seragam semua halaman publik: persis footer landing (merek + tahun, empat tautan tetap). */
export function PublicFooter({ className = '' }: PublicFooterProps) {
  return (
    <div className={`bantusehat-landing landing-chrome landing-chrome--footer ${className}`}>
      <LandingFooter />
    </div>
  );
}
