import Image from "next/image";
import Link from "next/link";
import { PUBLIC_FOOTER_LINKS } from "./public-footer-links";
import { LandingMobileMenu } from "./landing-mobile-menu";
import "./reference-landing.css";
import "./landing-mobile-nav.css";
import "./landing-story.css";
import "./landing-chrome.css";

export function LandingBrandMark({ small = false }: { small?: boolean }) {
  return (
    <span
      className={`brand-logo${small ? " brand-logo--small" : ""}`}
      aria-hidden="true"
    >
      <Image
        src="/brand-mark-centered.png"
        alt=""
        width={72}
        height={72}
        sizes="72px"
      />
    </span>
  );
}

export function LandingHeader() {
  return (
    <header className="nav" role="banner">
      <Link className="logo" href="/">
        <LandingBrandMark />
        BantuSehat
      </Link>
      <ul>
        <li>
          <Link href="/#fitur">Fitur</Link>
        </li>
        <li>
          <Link href="/#hari">Sehari bersama BantuSehat</Link>
        </li>
        <li>
          <Link href="/#jelajah">Jelajah</Link>
        </li>
        <li>
          <Link href="/#dokter">Dokter</Link>
        </li>
      </ul>
      <div className="acts">
        <Link className="btn lite dl" href="/unduh">
          Unduh APK
        </Link>
        <Link className="btn txt" href="/masuk">
          Masuk
        </Link>
        <Link className="btn lite" href="/daftar">
          Daftar
        </Link>
        <Link className="btn dark" href="/app">
          Buka aplikasi <span aria-hidden="true">&rarr;</span>
        </Link>
        <LandingMobileMenu />
      </div>
    </header>
  );
}

export function LandingFooter() {
  return (
    <footer role="contentinfo">
      <div className="wrap">
        <span className="footer-brand">
          <LandingBrandMark small /> &copy; 2026 BantuSehat
        </span>
        <span className="footer-links">
          {PUBLIC_FOOTER_LINKS.map(({ label, href }) => (
            <Link key={href} href={href}>
              {label}
            </Link>
          ))}
        </span>
      </div>
    </footer>
  );
}

