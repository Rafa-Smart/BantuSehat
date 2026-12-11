import Image from "next/image";
import Link from "next/link";
import { LandingMotion } from "./landing-motion";
import { landingFeatures, landingImages, imageSizes } from "./landing-features";
import "./reference-landing.css";
import "./landing-story.css";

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
          Ceritakan keluhan di Chat AI Klinis RAG, atur pengingat obat, dan
          ajukan konsultasi video dengan dokter sesuai jadwal yang tersedia.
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
              <svg className="hs" viewBox="145 40 800 800" aria-hidden="true">
                <defs>
                  <radialGradient id="g1" cx=".34" cy=".26" r=".95">
                    <stop offset="0" stopColor="#fff" />
                    <stop offset=".4" stopColor="#f4f1fc" />
                    <stop offset=".76" stopColor="#d9d4ee" />
                    <stop offset="1" stopColor="#b1aad5" />
                  </radialGradient>
                  <radialGradient id="g2" cx=".5" cy=".5" r=".5">
                    <stop offset=".7" stopColor="#5a519e" stopOpacity="0" />
                    <stop offset="1" stopColor="#5a519e" stopOpacity=".4" />
                  </radialGradient>
                  <radialGradient id="g3" cx=".8" cy=".88" r=".55">
                    <stop offset="0" stopColor="#8fcdf6" stopOpacity=".8" />
                    <stop offset="1" stopColor="#8fcdf6" stopOpacity="0" />
                  </radialGradient>
                  <radialGradient id="ge" cx=".35" cy=".28" r=".85">
                    <stop offset="0" stopColor="#555566" />
                    <stop offset=".45" stopColor="#17171f" />
                    <stop offset="1" stopColor="#07070c" />
                  </radialGradient>
                  <radialGradient id="gc">
                    <stop offset="0" stopColor="#f6a3a6" />
                    <stop offset=".6" stopColor="#f6a3a6" stopOpacity=".75" />
                    <stop offset="1" stopColor="#f6a3a6" stopOpacity="0" />
                  </radialGradient>
                  <radialGradient id="gm" cx=".5" cy=".2" r=".9">
                    <stop offset="0" stopColor="#5a1424" />
                    <stop offset="1" stopColor="#9b2c3f" />
                  </radialGradient>
                  <filter id="b6">
                    <feGaussianBlur stdDeviation="7" />
                  </filter>
                  <clipPath id="cp">
                    <circle cx="545" cy="440" r="400" />
                  </clipPath>
                </defs>
                <circle cx="545" cy="440" r="400" fill="url(#g1)" />
                <circle cx="545" cy="440" r="400" fill="url(#g3)" />
                <g clipPath="url(#cp)">
                  <g className="face">
                    <ellipse
                      cx="313"
                      cy="605"
                      rx="72"
                      ry="48"
                      fill="url(#gc)"
                    />
                    <ellipse
                      cx="783"
                      cy="605"
                      rx="72"
                      ry="48"
                      fill="url(#gc)"
                    />
                    <g className="eye">
                      <ellipse
                        cx="403"
                        cy="485"
                        rx="40"
                        ry="70"
                        fill="url(#ge)"
                      />
                      <ellipse
                        cx="389"
                        cy="450"
                        rx="12"
                        ry="17"
                        fill="#fff"
                        opacity=".85"
                      />
                    </g>
                    <g className="eye">
                      <ellipse
                        cx="702"
                        cy="485"
                        rx="40"
                        ry="70"
                        fill="url(#ge)"
                      />
                      <ellipse
                        cx="688"
                        cy="450"
                        rx="12"
                        ry="17"
                        fill="#fff"
                        opacity=".85"
                      />
                    </g>
                    <path
                      d="M484 590Q559 612 634 590Q640 690 559 702Q478 690 484 590Z"
                      fill="url(#gm)"
                    />
                    <path
                      d="M505 664Q559 640 613 664Q597 696 559 698Q521 696 505 664Z"
                      fill="#f2808f"
                    />
                    <path
                      d="M484 590Q559 612 634 590"
                      fill="none"
                      stroke="#fff"
                      strokeOpacity=".55"
                      strokeWidth="6"
                      strokeLinecap="round"
                    />
                  </g>
                </g>
                <circle cx="545" cy="440" r="400" fill="url(#g2)" />
                <ellipse
                  cx="400"
                  cy="170"
                  rx="170"
                  ry="80"
                  transform="rotate(-30 400 170)"
                  fill="#fff"
                  opacity=".8"
                  filter="url(#b6)"
                />
                <ellipse
                  cx="760"
                  cy="720"
                  rx="60"
                  ry="26"
                  transform="rotate(-40 760 720)"
                  fill="#fff"
                  opacity=".35"
                  filter="url(#b6)"
                />
              </svg>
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
            <img className="trv" id="trv" alt="" />
          </div>
          <div className="bar" aria-hidden="true"><i id="bar" /></div>
        </div>
      </div>
    </section>
  );
}

function LandingDay() {
  return (
    <section className="day" id="hari">
      <div className="wrap">
        <div className="head" style={{ marginBottom: "0" }}>
          <h2>Satu hari bersama BantuSehat</h2>
          <p>Contoh cara memakai fitur yang tersedia sepanjang hari.</p>
        </div>
        <div className="path">
          <svg
            viewBox="0 0 1000 320"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M60 170 C200 60 260 60 340 170 S500 290 600 170 S800 60 940 170"
              fill="none"
              stroke="#7DB8E0"
              strokeWidth="3"
              strokeDasharray="3 12"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <div className="stop">
            <Image
              className="lt"
              data-i="peluk-hati"
              src="/landing/peluk-hati.webp"
              loading="lazy"
              decoding="async"
              alt=""
              width={348}
              height={470}
            />
            <time>06.30</time>
            <h3>Ceritakan keluhan</h3>
            <p>Tulis keluhan di Chat AI Klinis RAG dan baca panduan awalnya.</p>
          </div>
          <div className="stop">
            <Image
              className="lt"
              data-i="mencatat"
              src="/landing/mencatat.webp"
              loading="lazy"
              decoding="async"
              alt=""
              width={352}
              height={460}
            />
            <time>12.00</time>
            <h3>Jalani skrining</h3>
            <p>Jawab pertanyaan pada modul skrining yang sesuai.</p>
          </div>
          <div className="stop">
            <Image
              className="lt"
              data-i="berpikir"
              src="/landing/berpikir.webp"
              loading="lazy"
              decoding="async"
              alt=""
              width={362}
              height={460}
            />
            <time>16.30</time>
            <h3>Mulai konsultasi video</h3>
            <p>Masuk ke ruang video saat janji dokter sudah dikonfirmasi.</p>
          </div>
          <div className="stop">
            <Image
              className="lt"
              data-i="laptop"
              src="/landing/laptop.webp"
              loading="lazy"
              decoding="async"
              alt=""
              width={381}
              height={460}
            />
            <time>21.30</time>
            <h3>Buka catatan kesehatan</h3>
            <p>Tinjau riwayat SOAP, skrining, atau pengukuran.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function LandingExplorer() {
  return (
    <section className="jl" id="jelajah">
      <div className="wrap">
        <div className="head">
          <h2 style={{ color: "#fff" }}>
            Fitur Fitur Utama
            <br />
            di BantuSehat
          </h2>
          <p style={{ color: "#D6ECFA" }}>
            Pilih satu fitur untuk melihat kegunaan dan membuka halamannya.
          </p>
        </div>
        <div className="fx" id="fx">
          {landingFeatures.map((feature, index) => (
            <button
              key={feature[0]}
              type="button"
              className={`tl ${feature[9]}`}
              data-feature={index}
              style={{
                gridArea: "abcdefghi"[index],
                background: feature[7],
                color: feature[8],
              }}
              aria-label={`Buka fitur ${feature[0]}`}
            >
              <span className="n">{String(index + 1).padStart(2, "0")}</span>
              <span className="pl2" aria-hidden="true">
                +
              </span>
              <h3>{feature[0]}</h3>
              <p>{feature[1]}</p>
              <Image
                className="ti"
                src={landingImages[feature[6]]}
                alt=""
                loading="lazy"
                width={imageSizes[feature[6]][0]}
                height={imageSizes[feature[6]][1]}
              />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

function LandingDoctors() {
  return (
    <section className="sec" id="dokter">
      <div className="wrap docs">
        <div>
          <h2>Konsultasi dokter sesuai jadwal.</h2>
          <p style={{ marginTop: "16px" }}>
            Lihat dokter yang disetujui admin dan slot konsultasi yang tersedia di Komunitas.
          </p>
          <ul className="list">
            <li>
              Pilih dokter <span>di direktori</span>
            </li>
            <li>
              Ajukan jadwal <span>sesuai slot</span>
            </li>
            <li>
              Masuk ruang video <span>saat sesi dikonfirmasi</span>
            </li>
          </ul>
        </div>
        <div className="pillrow">
          <div className="pc">
            <Image
              className="lt"
              data-i="berpikir"
              src="/landing/berpikir.webp"
              loading="lazy"
              decoding="async"
              alt=""
              width={362}
              height={460}
            />
            <span>Cari dokter</span>
          </div>
          <div className="pc">
            <Image
              className="lt"
              data-i="peluk-hati"
              src="/landing/peluk-hati.webp"
              loading="lazy"
              decoding="async"
              alt=""
              width={348}
              height={470}
            />
            <span>Pilih jadwal</span>
          </div>
          <div className="pc">
            <Image
              className="lt"
              data-i="kaca-pembesar"
              src="/landing/kaca-pembesar.webp"
              loading="lazy"
              decoding="async"
              alt=""
              width={354}
              height={463}
            />
            <span>Konsultasi video</span>
          </div>
        </div>
      </div>
    </section>
  );
}

function LandingVision() {
  return (
    <section className="visi" id="visi">
      <div className="wrap">
        <p className="mani">
          Kami percaya{" "}
          <span className="cap c-a">
            <Image
              className="hd"
              data-i="h-berpikir"
              src="/landing/h-berpikir.webp"
              loading="lazy"
              decoding="async"
              alt=""
              width={260}
              height={197}
            />
          </span>{" "}
          kesehatan bukan hak istimewa, tapi hak{" "}
          <span className="cap c-b">
            <Image
              className="hd"
              data-i="h-peluk-hati"
              src="/landing/h-peluk-hati.webp"
              loading="lazy"
              decoding="async"
              alt=""
              width={260}
              height={200}
            />
          </span>{" "}
          setiap keluarga, di mana pun mereka tinggal.{" "}
          <span className="dim">
            BantuSehat menyediakan skrining awal, catatan kesehatan, dan akses
            konsultasi dokter sesuai jadwal yang tersedia.
          </span>
        </p>
        <div className="steps">
          <div className="st rv">
            <Image
              className="pkh"
              data-i="h-berpikir"
              src="/landing/h-berpikir.webp"
              loading="lazy"
              decoding="async"
              alt=""
              width={260}
              height={197}
            />
            <b>01</b>
            <h3>Chat AI Klinis RAG</h3>
            <p>Ceritakan keluhan dan lihat rujukan saat tersedia.</p>
          </div>
          <div className="st rv">
            <Image
              className="pkh"
              data-i="h-mencatat"
              src="/landing/h-mencatat.webp"
              loading="lazy"
              decoding="async"
              alt=""
              width={260}
              height={192}
            />
            <b>02</b>
            <h3>Skrining terpandu</h3>
            <p>Jawab wawancara sesuai keluhan dan baca panduan awal.</p>
          </div>
          <div className="st rv">
            <Image
              className="pkh"
              data-i="h-kaca-pembesar"
              src="/landing/h-kaca-pembesar.webp"
              loading="lazy"
              decoding="async"
              alt=""
              width={260}
              height={203}
            />
            <b>03</b>
            <h3>Tes pancaindra</h3>
            <p>Coba tugas penglihatan, persepsi warna, dan pendengaran.</p>
          </div>
          <div className="st rv">
            <Image
              className="pkh"
              data-i="h-peluk-hati"
              src="/landing/h-peluk-hati.webp"
              loading="lazy"
              decoding="async"
              alt=""
              width={260}
              height={200}
            />
            <b>04</b>
            <h3>Konsultasi terjadwal</h3>
            <p>Pilih dokter dan ajukan slot yang tersedia.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function LandingClosing() {
  return (
    <section className="final">
      <div className="wrap">
        <div style={{ paddingBottom: "96px" }}>
          <h2>Mulai jaga keluarga hari ini.</h2>
          <p>Buat akun untuk menyimpan catatan dan menggunakan fitur BantuSehat.</p>
          <Link className="btn dark" href="/daftar">
            Buat akun <span aria-hidden="true">&rarr;</span>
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
