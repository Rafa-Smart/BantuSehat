import Image from "next/image";
import Link from "next/link";
import { featureRoutes, imageSizes, landingFeatures, landingImages } from "./landing-features";

const SECTION = "mx-auto max-w-[1160px] px-5 py-16 sm:px-8 lg:py-20 scroll-mt-24";
const H2 = "text-balance text-3xl font-bold tracking-[-0.02em] text-navy-900 sm:text-4xl";

const STEPS = [
  ["Ceritakan keluhan", "Tulis keluhan Anda di Chat AI dan baca saran awal beserta sumbernya."],
  ["Jalani tes awal", "Jawab wawancara terpandu atau pilih tes mata, telinga, dan daya ingat di ponsel."],
  ["Catat dan pantau", "Simpan tensi, gula darah, suhu, dan tidur, lalu atur pengingat obat."],
  ["Temui dokter", "Ajukan jadwal konsultasi video. Ruang video terbuka setelah dokter menyetujui."],
] as const;

export function LandingFeatureList() {
  return (
    <section id="fitur" aria-labelledby="fitur-title" className="border-y border-sky-100 bg-white/70">
      <div className={SECTION}>
        <div className="max-w-[60ch]">
          <h2 id="fitur-title" className={H2}>Semua yang keluarga Anda perlukan untuk menjaga kesehatan</h2>
          <p className="mt-4 text-base leading-relaxed text-text-body">Sembilan fitur, satu akun. Pilih yang Anda butuhkan hari ini.</p>
        </div>
        <ul className="mt-10 grid gap-x-12 md:grid-cols-2">
          {landingFeatures.map((feature, index) => (
            <li key={feature[0]} className="border-t border-sky-100 py-6">
              <Link href={featureRoutes[index]!} className="group block">
                <h3 className="text-lg font-semibold text-navy-900 group-hover:text-sky-700">{feature[0]}</h3>
                <p className="mt-1 text-sm font-medium text-sky-700">{feature[1]}</p>
                <p className="mt-2 text-sm leading-relaxed text-text-body">{feature[2]}</p>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function LandingSteps() {
  return (
    <section id="cara-pakai" aria-labelledby="cara-title" className={SECTION}>
      <h2 id="cara-title" className={H2}>Satu hari bersama BantuSehat</h2>
      <ol className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map(([title, text], index) => (
          <li key={title} className="rounded-2xl border border-sky-100 bg-white p-6">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-sky-100 text-sm font-bold text-navy-900">{index + 1}</span>
            <h3 className="mt-4 text-base font-semibold text-navy-900">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-text-body">{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function LandingDoctors() {
  const [width, height] = imageSizes.berpikir;
  return (
    <section id="dokter" aria-labelledby="dokter-title" className="border-y border-sky-100 bg-white/70">
      <div className={`${SECTION} grid items-center gap-10 md:grid-cols-[0.8fr_1.2fr]`}>
        <Image src={landingImages.berpikir} alt="" width={width} height={height} loading="lazy" className="mx-auto h-auto w-full max-w-[280px]" />
        <div>
          <h2 id="dokter-title" className={H2}>Konsultasi dokter sesuai jadwal</h2>
          <p className="mt-4 max-w-[56ch] text-base leading-relaxed text-text-body">
            Lihat daftar dokter dan jadwal kosongnya di Komunitas, ajukan janji, lalu masuk ke ruang video saat sesi dikonfirmasi.
          </p>
          <Link href="/komunitas" className="mt-6 inline-flex min-h-11 items-center rounded-full border border-navy-900/20 bg-white px-6 text-sm font-semibold text-navy-900 transition-colors hover:border-navy-900/50">
            Lihat dokter di Komunitas
          </Link>
        </div>
      </div>
    </section>
  );
}

export function LandingTrust() {
  return (
    <section id="keamanan" aria-labelledby="aman-title" className={SECTION}>
      <h2 id="aman-title" className={H2}>Data Anda tetap milik Anda</h2>
      <div className="mt-6 grid gap-8 md:grid-cols-2">
        <p className="max-w-[56ch] text-base leading-relaxed text-text-body">
          BantuSehat mengikuti UU Pelindungan Data Pribadi. Anda bisa melihat, mengunduh, dan menghapus data kapan saja dari pengaturan akun.
        </p>
        <p className="max-w-[56ch] text-base leading-relaxed text-text-body">
          Jawaban AI adalah saran awal, bukan diagnosis. Untuk keadaan darurat, hubungi 119 atau datang ke fasilitas kesehatan terdekat.
          Baca <Link href="/privasi" className="font-semibold text-sky-700 underline underline-offset-4">kebijakan privasi</Link> dan{" "}
          <Link href="/disclaimer-medis" className="font-semibold text-sky-700 underline underline-offset-4">batasan medis</Link>.
        </p>
      </div>
    </section>
  );
}
