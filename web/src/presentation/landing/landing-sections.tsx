import Link from 'next/link';
import { landingFeatures } from './landing-features';

const dayExamples = [
  { title: 'Ceritakan keluhan', time: '06.30', href: '/app/chat', detail: 'Tulis keluhan di Chat AI Klinis RAG dan baca panduan awal beserta rujukan jika tersedia.' },
  { title: 'Catat dosis obat', time: '07.15', href: '/app/pengingat', detail: 'Buka pengingat lalu tandai dosis yang sudah dilakukan atau dilewati.' },
  { title: 'Jalani skrining', time: '12.00', href: '/app/skrining', detail: 'Jawab pertanyaan pada modul yang sesuai lalu baca langkah berikutnya.' },
  { title: 'Konsultasi video', time: '16.30', href: '/app/konsultasi', detail: 'Masuk ke ruang video saat janji dokter sudah dikonfirmasi.' },
  { title: 'Buka catatan kesehatan', time: '21.30', href: '/app/catatan', detail: 'Tinjau riwayat SOAP, skrining, atau pengukuran yang telah tersimpan.' },
];

export function LandingExplorer() {
  return (
    <section id="fitur" aria-labelledby="landing-feature-title" className="space-y-5">
      <div id="jelajah" className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 pb-4">
        <h2 id="landing-feature-title" className="text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl">Fitur BantuSehat</h2>
        <p className="text-sm text-text-muted">Buka kartu untuk melihat langkah dan menuju fitur.</p>
      </div>
      <div className="grid items-start gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {landingFeatures.map(({ title, summary, description, steps, href }) => (
          <details key={title} name="bantusehat-features" className="group rounded-2xl border border-slate-200 bg-white open:border-sky-300">
            <summary className="flex cursor-pointer list-none items-start justify-between gap-3 rounded-2xl p-4 text-left hover:bg-sky-50 sm:p-5 [&::-webkit-details-marker]:hidden">
              <span>
                <span className="block font-bold text-navy-900">{title}</span>
                <span className="mt-1 block text-sm text-text-muted">{summary}</span>
              </span>
              <span aria-hidden="true" className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-lg text-sky-800">
                <span className="group-open:hidden">+</span><span className="hidden group-open:inline">−</span>
              </span>
            </summary>
            <div className="space-y-3 border-t border-slate-100 p-4 text-sm leading-relaxed text-text-body sm:p-5">
              <p>{description}</p>
              <ul className="list-disc space-y-1 pl-5">
                {steps.map((item) => <li key={item}>{item}</li>)}
              </ul>
              <Link href={href} className="inline-flex min-h-11 items-center font-bold text-sky-800 hover:underline">
                Coba sekarang <span aria-hidden="true" className="ml-2">→</span>
              </Link>
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}

export function LandingDay() {
  return (
    <section id="hari" className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
      <h2 className="text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl">Satu hari bersama BantuSehat</h2>
      <ol className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {dayExamples.map((example) => (
          <li key={example.time} className="border-t border-sky-200 pt-3">
            <time className="text-xs font-semibold tabular-nums text-sky-800">{example.time}</time>
            <h3 className="mt-1 font-bold text-navy-900">
              <Link href={example.href} className="hover:underline">{example.title}</Link>
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-text-body">{example.detail}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
