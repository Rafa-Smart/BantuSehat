import type { ScreeningModule, ScreeningQuestion } from '@/domain/entities/screening';
import { interviewEvidence } from './interview-evidence-catalog';

export interface InterviewEvidenceContext {
  module?: ScreeningModule;
  question?: ScreeningQuestion;
  moduleVersion?: string | null;
}

export function InterviewEvidenceContent({ module, question, moduleVersion }: InterviewEvidenceContext) {
  if (!module) return <InterviewEvidenceOverview />;

  const evidence = Object.hasOwn(interviewEvidence, module.id) ? interviewEvidence[module.id] : undefined;
  const whyAsked = question?.whyAsked?.trim();
  const sameVersion = moduleVersion === evidence?.version;

  return (
    <div className="space-y-5 text-sm leading-relaxed text-text-body">
      {whyAsked && (
        <section className="rounded-xl border border-sky-200 bg-sky-50 p-3.5">
          <h3 className="font-bold text-navy-900">Mengapa pertanyaan ini muncul</h3>
          <p className="mt-1">{whyAsked}</p>
        </section>
      )}
      {evidence ? (
        <>
          <p className="font-semibold text-sky-800">
            {evidence.basis} · Ringkasan versi {evidence.version}
          </p>
          {!sameVersion && (
            <p role="note" className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-amber-950">
              {moduleVersion
                ? `Versi yang digunakan adalah ${moduleVersion}. Ringkasan di bawah merujuk versi ${evidence.version}.`
                : 'Versi sesi tidak tersedia. Ringkasan di bawah merujuk versi katalog yang ditinjau.'}
            </p>
          )}
          <section className="space-y-1">
            <h3 className="font-bold text-navy-900">Data yang ditanyakan</h3>
            <p>{evidence.inputs}</p>
          </section>
          <section className="space-y-1">
            <h3 className="font-bold text-navy-900">Mengapa data ini dipakai</h3>
            <p>{evidence.rationale}</p>
          </section>
          <section className="space-y-1">
            <h3 className="font-bold text-navy-900">Batas interpretasi</h3>
            <p>{evidence.limit}</p>
          </section>
          <section aria-labelledby="evidence-source-heading">
            <h3 id="evidence-source-heading" className="font-bold text-navy-900">Sumber dan ringkasan</h3>
            <ul className="mt-2 divide-y divide-slate-200 rounded-xl border border-slate-200">
              {evidence.sources.map((source) => (
                <li key={source.href} className="space-y-1 p-3.5">
                  <p className="text-xs font-semibold text-text-muted">{source.type}</p>
                  <a
                    href={source.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block font-semibold text-sky-800 underline decoration-sky-300 underline-offset-4 hover:text-navy-900"
                  >
                    {source.title} <span aria-label="dibuka di tab baru">↗</span>
                  </a>
                  <p>{source.summary}</p>
                </li>
              ))}
            </ul>
          </section>
        </>
      ) : (
        <p>Ringkasan rujukan untuk modul ini belum tersedia. Bukti dari modul lain tidak otomatis berlaku di sini.</p>
      )}
      <p className="border-t border-slate-200 pt-3 text-xs text-text-muted">
        Rujukan menjelaskan pemilihan pertanyaan. Rujukan ini tidak memvalidasi versi BantuSehat atau akurasi skornya sebagai diagnosis.
      </p>
    </div>
  );
}

function InterviewEvidenceOverview() {
  return (
    <div className="space-y-4 text-sm leading-relaxed text-text-body">
      <p>
        Wawancara menggunakan pertanyaan dari katalog yang telah disusun per topik kesehatan.
        Jawaban dapat menentukan pertanyaan berikutnya, dan tanda bahaya dipertimbangkan terpisah dari skor ketika aturan modul mengaturnya.
      </p>
      <section className="space-y-1">
        <h3 className="font-bold text-navy-900">Apa yang bisa dicek</h3>
        <p>
          Buka tombol info pada kartu modul untuk melihat data yang ditanyakan, alasan pemilihannya, dan tautan ke panduan atau penelitian asli.
          Tombol info selama wawancara juga menampilkan alasan pertanyaan yang sedang terlihat.
        </p>
      </section>
      <section className="space-y-1">
        <h3 className="font-bold text-navy-900">Cara membaca buktinya</h3>
        <p>
          Pedoman klinis menjelaskan gejala, faktor risiko, dan tanda bahaya yang perlu diperhatikan.
          Penelitian instrumen menguji kuesioner tertentu pada populasi tertentu.
          Bukti tersebut tidak otomatis berlaku pada terjemahan, pilihan jawaban, bobot, atau aturan tambahan BantuSehat.
        </p>
      </section>
    </div>
  );
}
