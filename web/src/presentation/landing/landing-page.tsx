import Image from "next/image";
import Link from "next/link";
import { LandingMotion } from "./landing-motion";
import { LandingHeroArt } from "./landing-hero-art";
import { LandingDay, LandingExplorer, LandingDoctors, LandingVision } from "./landing-sections";
import { landingFeatures, landingImages, imageSizes } from "./landing-features";
import "./reference-landing.css";
import { LandingMobileMenu } from "./landing-mobile-menu";
import "./landing-story.css";
import "./landing-mobile-nav.css";
import "./landing-mobile-sections.css";

function LandingBrandMark({ small = false }: { small?: boolean }) {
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

function LandingHeader() {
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

function LandingHero() {
  return (
    <section className="hero" aria-labelledby="landing-title">
      <div className="hero-bg" aria-hidden="true">
        <i className="orb o1"></i>
        <i className="orb o2"></i>
        <canvas className="dots"></canvas>
      </div>
      <div className="top">
        <h1 id="landing-title">
          Sehat itu dimulai dari <em>rumah kita.</em>
        </h1>
        <p className="lead">
          Ceritakan keluhan Anda di Chat AI, atur pengingat obat, dan
          jadwalkan konsultasi video dengan dokter.
        </p>
        <div className="cta">
          <Link className="btn dark" href="/app">
            Buka aplikasi <span aria-hidden="true">&rarr;</span>
          </Link>
          <Link className="btn ghost" href="/unduh">
            Unduh aplikasi Android
          </Link>
          <Link className="btn ghost" href="#jelajah">
            Jelajahi fitur
          </Link>
        </div>
          <LandingHeroArt />
      </div>
      <figure className="crew">
        <div className="hi">Kenali karakter BantuSehat</div>
        <Image
          src="/landing/doctor-crew.webp"
          fetchPriority="high"
          sizes="(max-width: 1064px) 94vw, 1000px"
          alt="Empat karakter dokter ilustrasi BantuSehat berdiri bersama"
          decoding="async"
          width={1300}
          height={699}
        />
      </figure>
    </section>
  );
}

function LandingFeatures() {
  return (
    <section className="panel pt" id="fitur" aria-label="Peta fitur kesehatan BantuSehat">
      <div className="pin" id="pin">
        <div className="stick" id="stick">
          {[1, 2, 3, 4].map((number) => <div className="bgl" id={`b${number}`} key={number} />)}
          <div className="stars" id="stars" aria-hidden="true" />
          <div className="cel" id="cel" aria-hidden="true"><i className="moon" id="moon" /><i className="sun" id="sun" /></div>
          <svg className="hl h1" id="h1" viewBox="0 0 1200 200" preserveAspectRatio="none" aria-hidden="true"><path d="M0 110C200 30 420 40 620 110S1020 190 1200 80V200H0Z" /></svg>
          <svg className="hl h2" id="h2" viewBox="0 0 1200 200" preserveAspectRatio="none" aria-hidden="true"><path d="M0 130C240 60 380 150 620 120S980 40 1200 120V200H0Z" /></svg>
          <div className="hud"><span className="eb2">Peta fitur kesehatan</span><div className="clk" id="clk">01.00</div></div>
          <div className="trk" id="trk">
            <svg className="rt" id="rt" aria-hidden="true"><path id="p0" /></svg>
            <svg className="rt lit" id="rt2" aria-hidden="true"><path id="g0" /><path id="p1" /></svg>
            <div id="cards" />
            {/* src diganti imperatif oleh landing-story.js per momen; next/image tidak mendukung pengelolaan src dari luar React. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="trv" id="trv" alt="" />
          </div>
          <div className="bar" aria-hidden="true"><i id="bar" /></div>
        </div>
      </div>
    </section>
  );
}

function LandingClosing() {
  return (
    <section className="final">
      <div className="wrap">
        <div className="final-copy">
          <h2>Mulai jaga keluarga hari ini.</h2>
          <p>Buat akun untuk menyimpan catatan dan menggunakan fitur BantuSehat.</p>
          <Link className="btn dark" href="/daftar">
            Buat akun <span aria-hidden="true">&rarr;</span>
          </Link>{" "}
          <Link className="btn ghost" href="/unduh">
            Unduh APK Android
          </Link>
        </div>
        <Image
          className="lt"
          data-i="p3k"
          src="/landing/p3k.webp"
          loading="lazy"
          decoding="async"
          alt=""
          width={366}
          height={460}
        />
      </div>
    </section>
  );
}

function LandingFooter() {
  return (
    <footer role="contentinfo">
      <div className="wrap">
        <span className="footer-brand">
          <LandingBrandMark small /> &copy; 2026 BantuSehat
        </span>
        <span className="footer-links">
          <Link href="/privasi">Kebijakan privasi</Link> &nbsp;{" "}
          <Link href="/disclaimer-medis">Batasan medis</Link> &nbsp;{" "}
          <Link href="/panduan">Bantuan</Link> &nbsp;{" "}
          <Link href="/sos">Darurat 119</Link>
        </span>
      </div>
    </footer>
  );
}

export function LandingPage() {
  return (
    <div className="bantusehat-landing">
      <LandingHeader />
      <Link className="skip-link" href="#landing-title">
        Lewati ke konten
      </Link>
      <main>
        <LandingHero />
        <LandingFeatures />
        <span id="cara-pakai" className="anchor-alias" aria-hidden="true" />
        <LandingDay />
        <LandingExplorer />
        <LandingDoctors />
        <span id="keamanan" className="anchor-alias" aria-hidden="true" />
        <LandingVision />
      </main>
      <LandingClosing />
      <LandingFooter />
      <LandingMotion />
    </div>
  );
}
