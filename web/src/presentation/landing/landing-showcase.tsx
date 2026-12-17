import Link from 'next/link';
import { workspacePrimaryAction } from '../workspace/workspace-page-header';

export function LandingDoctors() {
  return (
    <section id="dokter" className="grid items-center gap-5 rounded-2xl bg-navy-900 p-4 text-white sm:p-7 lg:grid-cols-2">
      <div className="space-y-3">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Konsultasi dokter sesuai jadwal</h2>
        <p className="max-w-lg text-sm leading-relaxed text-sky-100">
          Lihat dokter yang disetujui admin dan slot konsultasi yang tersedia di Komunitas.
        </p>
        <Link href="/komunitas" className={workspacePrimaryAction}>Cari dokter dan jadwal</Link>
      </div>
      <ol className="grid gap-2 text-sm font-semibold text-sky-100">
        <li className="rounded-xl bg-white/10 px-4 py-3">1. Pilih dokter di direktori</li>
        <li className="rounded-xl bg-white/10 px-4 py-3">2. Ajukan jadwal sesuai slot</li>
        <li className="rounded-xl bg-white/10 px-4 py-3">3. Masuk ke ruang video setelah dikonfirmasi</li>
      </ol>
    </section>
  );
}

export function LandingVision() {
  return (
    <section id="visi" className="space-y-3 border-y border-slate-200 py-5 sm:py-7">
      <h2 className="text-xl font-bold tracking-tight text-navy-900 sm:text-2xl">Panduan awal untuk kesehatan keluarga</h2>
      <p className="max-w-[70ch] text-sm leading-relaxed text-text-body">
        BantuSehat menyediakan skrining awal, catatan kesehatan, dan akses konsultasi dokter sesuai jadwal yang tersedia.
      </p>
      <Link href="/disclaimer-medis" className="inline-flex min-h-11 items-center text-sm font-semibold text-sky-800 hover:underline">
        Baca batasan medis
      </Link>
    </section>
  );
}

export function LandingClosing() {
  return (
    <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-sky-200 bg-sky-50 p-4 sm:p-6">
      <div>
        <h2 className="text-xl font-bold text-navy-900 sm:text-2xl">Mulai jaga keluarga hari ini.</h2>
        <p className="mt-1 text-sm leading-relaxed text-text-body">Buat akun untuk menyimpan catatan kesehatan Anda.</p>
      </div>
      <Link href="/daftar" className="inline-flex min-h-11 items-center rounded-xl bg-navy-900 px-4 text-sm font-bold text-white hover:bg-navy-800">
        Buat akun <span aria-hidden="true" className="ml-2">→</span>
      </Link>
    </section>
  );
}
