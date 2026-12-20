import Image from "next/image";
import Link from "next/link";
import { landingFeatures, landingImages, imageSizes } from "./landing-features";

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

export function LandingDoctors() {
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

export function LandingVision() {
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
