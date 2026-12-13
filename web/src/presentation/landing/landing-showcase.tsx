import Image from "next/image";
import Link from "next/link";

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

export function LandingClosing() {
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
