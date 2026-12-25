import Image from "next/image";
import Link from "next/link";
import { LandingHeroMascot } from "./landing-hero-mascot";

export function LandingHero() {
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
          <Link className="btn ghost" href="#jelajah">
            Jelajahi fitur
          </Link>
        </div>
        <div className="bw">
          <div className="bd">
            <i className="ring"></i>
            <i className="sh"></i>
            <div className="sp">
              <LandingHeroMascot />
            </div>
            <span className="bs">Halo, aku Bino!</span>
          </div>
        </div>
      </div>
      <figure className="crew">
        <div className="hi">Kenali karakter BantuSehat</div>
        <Image
          src="/landing/doctor-crew.webp"
          fetchPriority="high"
          alt="Empat karakter dokter ilustrasi BantuSehat berdiri bersama"
          decoding="async"
          width={1300}
          height={699}
        />
      </figure>
    </section>
  );
}
