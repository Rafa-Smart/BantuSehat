import { LandingHeader } from './landing-chrome';

/** Navbar seragam semua halaman publik: persis header landing, menempel di atas saat di-scroll. */
export function PublicNavbar() {
  return (
    <div className="bantusehat-landing landing-chrome landing-chrome--top">
      <LandingHeader />
    </div>
  );
}
