import Image from "next/image";
import Link from "next/link";

function LandingBrandMark({ small = false }: { small?: boolean }) {
  return (
    <span
      className={`brand-logo${small ? " brand-logo--small" : ""}`}
      aria-hidden="true"
    >
      <Image
        src="/brand-mark-new.png"
        alt=""
        width={58}
        height={47}
        sizes="58px"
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
          <Link href="#fitur">Fitur</Link>
        </li>
        <li>
          <Link href="#hari">Sehari bersama BantuSehat</Link>
        </li>
        <li>
          <Link href="#jelajah">Jelajah</Link>
        </li>
        <li>
          <Link href="#dokter">Dokter</Link>
        </li>
      </ul>
      <div className="acts">
        <Link className="btn txt" href="/masuk">
          Masuk
        </Link>
        <Link className="btn lite" href="/daftar">
          Daftar
        </Link>
        <Link className="btn dark" href="/app">
          Buka aplikasi <span aria-hidden="true">&rarr;</span>
        </Link>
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
        <span>
          <Link href="/privasi">Kebijakan privasi</Link> &nbsp;{" "}
          <Link href="/disclaimer-medis">Batasan medis</Link> &nbsp;{" "}
          <Link href="/panduan">Bantuan</Link> &nbsp;{" "}
          <Link href="/sos">Darurat 119</Link>
        </span>
      </div>
    </footer>
  );
}
