import Image from "next/image";
import Link from "next/link";
import { PublicFooter } from "./public-footer";
import { PublicNavbar } from "./public-navbar";
import { LandingFeatureList, LandingSteps, LandingDoctors, LandingTrust } from "./landing-blocks";

const CTA_PRIMARY =
  "inline-flex min-h-11 items-center justify-center rounded-full bg-navy-900 px-6 text-sm font-semibold text-white transition-colors hover:bg-navy-800";
const CTA_SECONDARY =
  "inline-flex min-h-11 items-center justify-center rounded-full border border-navy-900/20 bg-white px-6 text-sm font-semibold text-navy-900 transition-colors hover:border-navy-900/50";

function LandingHero() {
  return (
    <section aria-labelledby="landing-title" className="mx-auto grid max-w-[1160px] items-center gap-10 px-5 pb-16 pt-14 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 lg:pb-24 lg:pt-20">
      <div>
        <h1 id="landing-title" className="text-balance text-4xl font-bold leading-[1.1] tracking-[-0.03em] text-navy-900 sm:text-5xl lg:text-[3.4rem]">
          Catat kesehatan keluarga, tanya AI, dan temui dokter dari satu aplikasi.
        </h1>
        <p className="mt-5 max-w-[52ch] text-base leading-relaxed text-text-body sm:text-lg">
          Ceritakan keluhan di Chat AI, atur pengingat obat, lakukan tes awal di ponsel, lalu jadwalkan konsultasi video
          dengan dokter. Hasilnya saran awal, bukan diagnosis.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/app" className={CTA_PRIMARY}>Buka aplikasi</Link>
          <Link href="/unduh" className={CTA_SECONDARY}>Unduh untuk Android</Link>
        </div>
      </div>
      <Image
        src="/landing/doctor-crew.webp"
        alt="Empat karakter dokter ilustrasi BantuSehat berdiri bersama"
        width={1300}
        height={699}
        priority
        sizes="(max-width: 1024px) 94vw, 540px"
        className="h-auto w-full"
      />
    </section>
  );
}

function LandingClosing() {
  return (
    <section aria-labelledby="closing-title" className="px-5 pb-16 sm:px-8 lg:pb-24">
      <div className="mx-auto flex max-w-[1160px] flex-col items-start justify-between gap-6 rounded-[28px] bg-navy-900 px-7 py-10 sm:px-12 sm:py-12 md:flex-row md:items-center">
        <div className="max-w-[46ch]">
          <h2 id="closing-title" className="text-2xl font-bold tracking-[-0.02em] text-white sm:text-3xl">Mulai dari satu catatan hari ini.</h2>
          <p className="mt-3 text-sm leading-relaxed text-sky-100/85 sm:text-base">
            Buat akun untuk menyimpan catatan, pengingat, dan riwayat pemeriksaan keluarga Anda.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/daftar" className="inline-flex min-h-11 items-center justify-center rounded-full bg-white px-6 text-sm font-semibold text-navy-900 transition-colors hover:bg-sky-50">Buat akun</Link>
          <Link href="/unduh" className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/35 px-6 text-sm font-semibold text-white transition-colors hover:border-white">Unduh APK</Link>
        </div>
      </div>
    </section>
  );
}

export function LandingPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas-bg text-text-main">
      <Link href="#landing-title" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2">
        Lewati ke konten
      </Link>
      <PublicNavbar />
      <main className="flex-1">
        <LandingHero />
        <LandingFeatureList />
        <LandingSteps />
        <LandingDoctors />
        <LandingTrust />
        <LandingClosing />
      </main>
      <PublicFooter />
    </div>
  );
}
