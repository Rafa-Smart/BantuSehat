import Image from 'next/image';
import Link from 'next/link';
import { workspaceHeaderAction, workspacePrimaryAction } from '../workspace/workspace-page-header';

export function LandingHero() {
  return (
    <section aria-labelledby="landing-title" className="grid overflow-hidden rounded-2xl bg-navy-900 text-white lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex flex-col justify-center gap-5 p-5 sm:p-9 lg:p-12">
        <h1 id="landing-title" className="max-w-[16ch] text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl xl:text-6xl">
          Sehat itu dimulai dari rumah kita.
        </h1>
        <p className="max-w-[46ch] text-sm leading-relaxed text-sky-100 sm:text-base">
          Ceritakan keluhan di Chat AI, atur pengingat obat, dan ajukan konsultasi video dengan dokter sesuai jadwal yang tersedia.
        </p>
        <div className="flex flex-wrap gap-2">
          <Link className={workspacePrimaryAction} href="/app">Buka aplikasi <span aria-hidden="true">→</span></Link>
          <Link className={workspaceHeaderAction} href="#jelajah">Jelajahi fitur</Link>
        </div>
      </div>

      <div className="flex min-w-0 flex-col items-center justify-end gap-2 bg-sky-100 px-4 pt-4 sm:px-7">
        <Link href="/perkenalan" className="self-end rounded-xl px-3 py-2 text-sm font-semibold text-navy-900 hover:bg-white/70">
          Kenali karakter BantuSehat <span aria-hidden="true">↗</span>
        </Link>
        <Image
          src="/landing/doctor-crew.webp"
          fetchPriority="high"
          alt="Empat karakter dokter ilustrasi BantuSehat berdiri bersama"
          width={1300}
          height={699}
          sizes="(min-width: 1024px) 50vw, 100vw"
          className="max-h-[25rem] w-full object-contain object-bottom"
        />
      </div>
    </section>
  );
}
