import type { ScreeningModule, ScreeningQuestion } from '@/domain/entities/screening';
import { EvidenceSection, EvidenceSourceList } from '../../components/evidence-sections';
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
    <div className="space-y-3 text-sm leading-relaxed text-text-body">
      {whyAsked && (
        <EvidenceSection title="Mengapa pertanyaan ini muncul" tone="highlight">
          <p>{whyAsked}</p>
        </EvidenceSection>
      )}
      {evidence ? (
        <>
          <p className="inline-flex flex-wrap items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-sky-800 ring-1 ring-sky-200">
            {evidence.basis} · Ringkasan versi {evidence.version}
          </p>
          {!sameVersion && (
            <p role="note" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-950">
              {moduleVersion
                ? `Versi yang digunakan adalah ${moduleVersion}. Ringkasan di bawah merujuk versi ${evidence.version}.`
                : 'Versi sesi tidak tersedia. Ringkasan di bawah merujuk versi katalog yang ditinjau.'}
            </p>
          )}
          <EvidenceSection title="Data yang ditanyakan">
            <p>{evidence.inputs}</p>
          </EvidenceSection>
          <EvidenceSection title="Mengapa data ini dipakai">
            <p>{evidence.rationale}</p>
          </EvidenceSection>
          <EvidenceSection title="Batas interpretasi">
            <p>{evidence.limit}</p>
          </EvidenceSection>
          <EvidenceSection title="Sumber dan ringkasan" id="evidence-source-heading">
            <EvidenceSourceList sources={evidence.sources} />
          </EvidenceSection>
        </>
      ) : (
        <p>Ringkasan rujukan untuk modul ini belum tersedia. Bukti dari modul lain tidak otomatis berlaku di sini.</p>
      )}
      <p className="px-1 pt-2 text-xs leading-relaxed text-text-muted">
        Rujukan menjelaskan pemilihan pertanyaan. Rujukan ini tidak memvalidasi versi BantuSehat atau akurasi skornya sebagai diagnosis.
      </p>
    </div>
  );
}

function InterviewEvidenceOverview() {
  return (
    <div className="space-y-3 text-sm leading-relaxed text-text-body">
      <p className="rounded-2xl border border-sky-200 bg-sky-50 p-4">
        Wawancara menggunakan pertanyaan dari katalog yang telah disusun per topik kesehatan.
        Jawaban dapat menentukan pertanyaan berikutnya, dan tanda bahaya dipertimbangkan terpisah dari skor ketika aturan modul mengaturnya.
      </p>
      <EvidenceSection title="Apa yang bisa dicek">
        <p>
          Buka tombol info pada kartu modul untuk melihat data yang ditanyakan, alasan pemilihannya, dan tautan ke panduan atau penelitian asli.
          Tombol info selama wawancara juga menampilkan alasan pertanyaan yang sedang terlihat.
        </p>
      </EvidenceSection>
      <EvidenceSection title="Cara membaca buktinya">
        <p>
          Pedoman klinis menjelaskan gejala, faktor risiko, dan tanda bahaya yang perlu diperhatikan.
          Penelitian instrumen menguji kuesioner tertentu pada populasi tertentu.
          Bukti tersebut tidak otomatis berlaku pada terjemahan, pilihan jawaban, bobot, atau aturan tambahan BantuSehat.
        </p>
      </EvidenceSection>
    </div>
  );
}
