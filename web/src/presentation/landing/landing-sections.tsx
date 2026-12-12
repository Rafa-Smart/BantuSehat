import Image from "next/image";
import { landingFeatures, landingImages, imageSizes } from "./landing-features";

export function LandingFeatures() {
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

export function LandingDay() {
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

export function LandingExplorer() {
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
